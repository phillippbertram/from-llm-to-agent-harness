import type { Item, Model, Reply } from './harness.ts';

// One step of a script: a fixed reply, or a reply picked from the history so far.
export type Step = Reply | ((history: Item[]) => Reply);

// A fake model: it plays back one reply per turn and does not think. A step can look at the
// history, so the script can react to a yes or a no from a person.
// Useless for testing a model, good for testing the harness, offline and for free.
export function scriptedModel(script: Step[]): Model {
  return async (_instructions, history) => {
    const turn = history.filter((item) => item.type === 'reply').length;
    const step = script[turn];
    if (!step) throw new Error(`The script has no reply for turn ${turn + 1}.`);
    return typeof step === 'function' ? step(history) : step;
  };
}

// A scripted reply is either one tool call, with its arguments as the JSON text a model sends,
// or an answer.
export const call = (turn: number, name: string, args: string, tokens?: number): Reply => ({
  text: '',
  calls: [{ id: `call_${turn}`, name, arguments: args }],
  tokens,
});
export const answer = (text: string): Reply => ({ text, calls: [] });

// Did a person say no to an action? The harness sends that back as a result with "declined".
const declined = (history: Item[]) =>
  history.some((item) => item.type === 'result' && item.output.includes('"declined":true'));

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
        'It can no longer be cancelled, but you can return it within 30 days of delivery.',
    ),
  ],

  // A wrong guess at the order id. The tool's error lists the valid ids, and the next call is right.
  'wrong-id': [
    call(1, 'getOrder', '{"id":"1042"}'),
    call(2, 'getOrder', '{"id":"A-1042"}'),
    call(3, 'trackShipment', '{"trackingId":"TRK-58213"}'),
    answer(
      'Your order A-1042 was shipped on 17 November and should arrive on 21 November. ' +
        'It can no longer be cancelled, but you can return it within 30 days of delivery.',
    ),
  ],

  // The model keeps sending arguments the tool cannot use, and never answers.
  'bad-arguments': Array.from({ length: 10 }, (_, i) => call(i + 1, 'getOrder', bad[i % 3])),

  // The model looks up the same order again and again and never answers.
  // Ten replies are more than the turn limit allows, so the harness has to end the run.
  endless: Array.from({ length: 10 }, (_, i) => call(i + 1, 'getOrder', '{"id":"A-1042"}')),

  // Every call reads the whole history again, so each turn costs more than the one before.
  // A script has no real costs: these token counts are made up to show the budget at work.
  expensive: [
    call(1, 'getOrder', '{"id":"A-0981"}', 4_000),
    call(2, 'getOrder', '{"id":"A-1042"}', 7_000),
    call(3, 'getOrder', '{"id":"A-1077"}', 11_000),
    call(4, 'trackShipment', '{"trackingId":"TRK-58213"}', 16_000),
    answer('You have three orders: one delivered, one on its way and one still being prepared.'),
  ],

  // A wrong guess, a lookup, an action, an answer. The answer depends on the person's decision.
  cancel: [
    call(1, 'getOrder', '{"id":"1077"}'),
    call(2, 'getOrder', '{"id":"A-1077"}'),
    call(3, 'cancelOrder', '{"id":"A-1077"}'),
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
};
