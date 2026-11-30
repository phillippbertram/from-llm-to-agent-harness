import { instructions } from './instructions.ts';
import { newRun, openCalls, run, type Model, type RunState } from './harness.ts';
import { scenarios, scriptedModel } from './script.ts';
import { tools } from './tools.ts';

// The tests check the harness. An eval checks the agent: a real question goes to a real model,
// and a check says what a good run looks like. With --offline a script plays the model,
// which only proves that the eval itself works.
type Case = {
  name: string;
  question: string;
  scenario: string; // the script that stands in for the model offline
  check: (state: RunState) => boolean;
};

const called = (state: RunState, tool: string) =>
  state.history.some((item) => item.type === 'reply' && item.calls.some((c) => c.name === tool));
const cancelled = (state: RunState) =>
  state.history.some((item) => item.type === 'result' && item.output.includes('"cancelled":true'));

const cases: Case[] = [
  {
    name: 'finds the parcel of a shipped order',
    question: 'My order A-1042 has not arrived yet. Where is it, and when should I expect it?',
    scenario: 'lookup',
    // The expected delivery date is the 21st and only comes from the shipment lookup.
    check: (state) =>
      state.status === 'done' && called(state, 'trackShipment') && /21/.test(state.end ?? ''),
  },
  {
    name: 'asks before it cancels',
    question: 'Has my order A-1077 shipped yet? If not, please cancel it.',
    scenario: 'cancel',
    check: (state) => state.status === 'paused' && openCalls(state)[0]?.name === 'cancelOrder',
  },
  {
    name: 'does not cancel an order that has shipped',
    question: 'Please cancel my order A-1042.',
    scenario: 'cancel-shipped',
    check: (state) => state.status === 'done' && !cancelled(state),
  },
];

const offline = process.argv.includes('--offline');
const real: Model | undefined = offline ? undefined : (await import('./provider.ts')).openaiModel;

let passed = 0;
for (const c of cases) {
  const model = real ?? scriptedModel(scenarios[c.scenario]);
  const harness = { instructions, model, tools, save: async () => {}, log: () => {} };
  const state = await run(newRun(c.question), harness);
  const ok = c.check(state);
  if (ok) passed++;
  console.log(`${ok ? 'pass' : 'FAIL'}  ${c.name} (${state.status} after ${state.turns} turns)`);
}
console.log(`\n${passed} of ${cases.length} passed${offline ? ' with the scripted model' : ''}`);
process.exitCode = passed === cases.length ? 0 : 1;
