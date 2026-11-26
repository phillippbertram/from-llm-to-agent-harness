import type { Model, Reply } from './harness.ts';

// A fake model: it ignores what it is sent and plays back one reply per turn.
// Useless for testing a model, good for testing the harness, offline and for free.
export function scriptedModel(script: Reply[]): Model {
  return async (_instructions, history) => {
    const turn = history.filter((item) => item.type === 'reply').length;
    const reply = script[turn];
    if (!reply) throw new Error(`The script has no reply for turn ${turn + 1}.`);
    return reply;
  };
}

// A scripted reply is either one tool call, with its arguments as the JSON text a model sends,
// or an answer.
export const call = (turn: number, name: string, args: string): Reply => ({
  text: '',
  calls: [{ id: `call_${turn}`, name, arguments: args }],
});
export const answer = (text: string): Reply => ({ text, calls: [] });

// Arguments a tool cannot use: a number instead of a string, a wrong key, broken JSON.
const bad = ['{"id":1042}', '{"orderId":"A-1042"}', '{"id":"A-1042"'];

// One script per scenario. `--offline` plays "lookup", `--scenario <name>` another.
export const scenarios: Record<string, Reply[]> = {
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
};
