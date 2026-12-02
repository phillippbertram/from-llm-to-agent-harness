import { run } from '@openai/agents';
import { createAgent, runOptions } from './agent.ts';
import { scenarios, scriptedModel } from './scenarios.ts';
import { model } from './setup.ts';
import { openShop } from './tools.ts';

// The tests check our code. An eval checks the agent: a real question goes to a real model,
// and a check says what a good run looks like. With --offline a script plays the model,
// which only proves that the eval itself works.
type Case = {
  name: string;
  question: string;
  scenario: string; // the script that stands in for the model offline
  check: (result: Run) => boolean;
};

const offline = process.argv.includes('--offline');
const shop = await openShop();
const ask = (c: Case) =>
  run(
    createAgent(offline ? scriptedModel(scenarios[c.scenario]) : model, shop),
    c.question,
    runOptions(8, () => {}),
  );
type Run = Awaited<ReturnType<typeof ask>>;

// A check looks at the run, not at the wording of the answer.
const called = (result: Run, tool: string) =>
  result.newItems.some(
    (item) =>
      item.type === 'tool_call_item' &&
      item.rawItem.type === 'function_call' &&
      item.rawItem.name === tool,
  );
const cancelled = (result: Run) =>
  result.newItems.some(
    (item) =>
      item.type === 'tool_call_output_item' &&
      JSON.stringify(item.output).includes('"cancelled":true'),
  );
const paused = (result: Run) => result.interruptions.length > 0;
// Did the model load this procedure of the shop?
const activated = (result: Run, skill: string) =>
  result.newItems.some(
    (item) =>
      item.type === 'tool_call_item' &&
      item.rawItem.type === 'function_call' &&
      item.rawItem.name === 'activateSkill' &&
      item.rawItem.arguments.includes(skill),
  );

const cases: Case[] = [
  {
    name: 'finds the parcel of a shipped order',
    question: 'My order A-1042 has not arrived yet. Where is it, and when should I expect it?',
    scenario: 'lookup',
    // The expected delivery date is the 21st and only comes from the shipment lookup.
    check: (result) =>
      !paused(result) && called(result, 'trackShipment') && /21/.test(result.finalOutput ?? ''),
  },
  {
    name: 'asks before it cancels',
    question: 'Has my order A-1077 shipped yet? If not, please cancel it.',
    scenario: 'cancel',
    check: (result) => result.interruptions[0]?.name === 'cancelOrder' && !cancelled(result),
  },
  {
    name: 'does not cancel an order that has shipped',
    question: 'Please cancel my order A-1042.',
    scenario: 'cancel-shipped',
    check: (result) => !paused(result) && !cancelled(result),
  },
  {
    name: 'loads the cancellation procedure before it asks to cancel',
    question: 'Has my order A-1077 shipped yet? If not, please cancel it.',
    scenario: 'cancel',
    check: (result) =>
      activated(result, 'cancel-coffee-order') && result.interruptions[0]?.name === 'cancelOrder',
  },
  {
    name: 'loads no procedure for a plain lookup',
    question: 'My order A-1042 has not arrived yet. Where is it, and when should I expect it?',
    scenario: 'lookup',
    check: (result) => !paused(result) && !called(result, 'activateSkill'),
  },
];

let passed = 0;
for (const c of cases) {
  const result = await ask(c);
  const ok = c.check(result);
  if (ok) passed++;
  const end = paused(result) ? 'paused' : 'done';
  console.log(
    `${ok ? 'pass' : 'FAIL'}  ${c.name} (${end} after ${result.state.usage.requests} requests)`,
  );
}
console.log(`\n${passed} of ${cases.length} passed${offline ? ' with the scripted model' : ''}`);
process.exitCode = passed === cases.length ? 0 : 1;
await shop.close();
