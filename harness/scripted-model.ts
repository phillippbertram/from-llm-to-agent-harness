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

// One script per scenario. `pnpm harness:offline` plays "demo", `--scenario <name>` another one.
export const scenarios: Record<string, Reply[]> = {
  // A wrong guess, a lookup, an action, an answer. A script cannot react to the approval,
  // so the answer is worded to be true after a yes and after a no.
  demo: [
    call(1, 'getOrder', '{"id":"1077"}'),
    call(2, 'getOrder', '{"id":"A-1077"}'),
    call(3, 'cancelOrder', '{"id":"A-1077"}'),
    answer('No. Order A-1077 had not shipped yet, so it could still be cancelled free of charge.'),
  ],

  // The model looks up the same order again and again and never answers.
  // Ten replies are more than the turn limit allows, so the harness has to end the run.
  endless: Array.from({ length: 10 }, (_, i) => call(i + 1, 'getOrder', '{"id":"A-1077"}')),

  // Three tool calls in a row fail: a number instead of a string, a wrong key, broken JSON.
  'bad-arguments': [
    call(1, 'getOrder', '{"id":1077}'),
    call(2, 'getOrder', '{"orderId":"A-1077"}'),
    call(3, 'getOrder', '{"id":"A-1077"'),
  ],
};
