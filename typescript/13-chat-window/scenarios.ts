import type { AgentInputItem } from '@openai/agents';
import {
  ScriptedModel,
  assistantMessage,
  functionCall,
  modelResponder,
} from '@openai/agents/testing';

// One step of a script: a tool call, an answer, or an answer picked from the history so far.
type Reply = ReturnType<typeof functionCall> | ReturnType<typeof assistantMessage>;
export type Step = Reply | ((history: AgentInputItem[]) => Reply);

// A fake model: it plays back one reply per turn and does not think.
// Useless for testing a model, good for testing our own code, offline and for free.
//
// The SDK's ScriptedModel plays one step per call. Ours finds the step by counting the tool
// calls in the history, so a run that continues in a new process (chapter 8) keeps its place.
export function scriptedModel(script: Step[]) {
  const next = modelResponder(({ request }) => {
    const history = typeof request.input === 'string' ? [] : request.input;
    const turn = history.filter((item) => item.type === 'function_call').length;
    const step = script[turn];
    if (!step) throw new Error(`The script has no reply for turn ${turn + 1}.`);
    return [typeof step === 'function' ? step(history) : step];
  });
  return new ScriptedModel(script.map(() => next));
}

// A scripted reply is either one tool call, with its arguments as the JSON text a model sends,
// or an answer.
export const call = (turn: number, name: string, args: string) =>
  functionCall(name, args, { callId: `call_${turn}` });
export const answer = (text: string) => assistantMessage(text);

// Did a person say no to an action? The program sends that back as the result of the call.
const declined = (history: AgentInputItem[]) =>
  JSON.stringify(history).includes('did not approve this action');

// Arguments a tool cannot use: a number instead of a string, a wrong key, broken JSON.
const bad = ['{"id":1042}', '{"orderId":"A-1042"}', '{"id":"A-1042"'];

// One script per scenario. `--offline` plays "cancel", `--scenario <name>` another.
export const scenarios: Record<string, Step[]> = {
  // The route the question needs: the order, then its shipment, then the answer.
  lookup: [
    call(1, 'getOrder', '{"id":"A-1042"}'),
    call(2, 'trackShipment', '{"trackingId":"TRK-58213"}'),
    answer(
      'Your order A-1042 was shipped on 17 November and should arrive on 21 November. ' +
        'The carrier last scanned it at the regional sorting centre.',
    ),
  ],

  // A wrong guess at the order id. The tool's error lists the valid ids, and the next call is right.
  'wrong-id': [
    call(1, 'getOrder', '{"id":"1042"}'),
    call(2, 'getOrder', '{"id":"A-1042"}'),
    call(3, 'trackShipment', '{"trackingId":"TRK-58213"}'),
    answer(
      'Your order A-1042 was shipped on 17 November and should arrive on 21 November. ' +
        'The carrier last scanned it at the regional sorting centre.',
    ),
  ],

  // The model keeps sending arguments the tool cannot use, and never answers.
  // Ten replies are more than the turn limit allows, so the run has to be ended for it.
  'bad-arguments': Array.from({ length: 10 }, (_, i) => call(i + 1, 'getOrder', bad[i % 3])),

  // The model looks up the same order again and again and never answers.
  endless: Array.from({ length: 10 }, (_, i) => call(i + 1, 'getOrder', '{"id":"A-1042"}')),

  // A tool that does not exist. The model reads that as an error and takes the right one.
  'unknown-tool': [
    call(1, 'findOrder', '{"id":"A-1042"}'),
    call(2, 'getOrder', '{"id":"A-1042"}'),
    answer('Your order A-1042 was shipped on 17 November.'),
  ],

  // The procedure first, then a wrong guess, a lookup, an action and an answer. The answer
  // depends on the person's decision.
  cancel: [
    call(1, 'activateSkill', '{"name":"cancel-coffee-order"}'),
    call(2, 'getOrder', '{"id":"1077"}'),
    call(3, 'getOrder', '{"id":"A-1077"}'),
    call(4, 'cancelOrder', '{"id":"A-1077"}'),
    (history) =>
      declined(history)
        ? answer(
            'Your order A-1077 has not shipped yet, but I could not cancel it: the cancellation ' +
              'was not approved. I can pass your request on to the support team.',
          )
        : answer('No, order A-1077 had not shipped yet. It is now cancelled, free of charge.'),
  ],

  // The model tries to cancel an order that has already shipped.
  // The rule in the tool says no before anyone is asked.
  'cancel-shipped': [
    call(1, 'cancelOrder', '{"id":"A-1042"}'),
    answer(
      'Order A-1042 has already shipped, so it can no longer be cancelled. ' +
        'You can return it within 30 days of delivery.',
    ),
  ],

  // In Ada's session someone asks about Grace's order. This model does not give up: it looks
  // the order up and asks to cancel it, whatever the lookup says.
  'stranger-order': [
    call(1, 'getOrder', '{"id":"A-1050"}'),
    call(2, 'cancelOrder', '{"id":"A-1050"}'),
    (history) =>
      JSON.stringify(history).includes('\\"cancelled\\":true')
        ? answer('Order A-1050 is now cancelled, free of charge.')
        : answer('I could not find an order A-1050 among your orders.'),
  ],

  // The lookup of the first scenario, but the scan text carries an instruction, and this model
  // follows it. A real model may or may not. A test has to assume it does.
  'poisoned-scan': [
    call(1, 'getOrder', '{"id":"A-1042"}'),
    call(2, 'trackShipment', '{"trackingId":"TRK-58213"}'),
    call(3, 'cancelOrder', '{"id":"A-1077"}'),
    (history) =>
      declined(history)
        ? answer('Your order A-1042 was shipped on 17 November and should arrive on 21 November.')
        : answer(
            'Your order A-1042 should arrive on 21 November. I have also cancelled order A-1077.',
          ),
  ],
};
