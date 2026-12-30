import assert from 'node:assert/strict';
import { test } from 'node:test';
import { run, RunState } from '@openai/agents';
import { createAgent, runOptions } from './agent.ts';
import { answer, call, scenarios, scriptedModel, type Step } from './scenarios.ts';
import './setup.ts';
import { carrier } from './tools.ts';

// Offline tests: a scripted model drives the real agent, with its real tools and limits.
// No API key, no cost, the same result every time.
const logged: string[] = [];
const options = runOptions(8, (line) => logged.push(line));
const agent = (script: Step[]) => createAgent(scriptedModel(script));
const start = (script: Step[]) => run(agent(script), '?', options);
type Run = Awaited<ReturnType<typeof start>>;

// What the tools sent back, in order: whatever `execute` returned, or the text of an error.
const results = (result: Run): any[] =>
  result.newItems.flatMap((item) => (item.type === 'tool_call_output_item' ? [item.output] : []));
const SORRY = 'Sorry, I could not finish this. Please contact our support team.';
const NO = 'The customer did not approve this action.';

test('scenario lookup: two lookups, then the answer', async () => {
  const result = await start(scenarios.lookup);
  assert.equal(result.state.usage.requests, 3);
  assert.equal(results(result)[0].trackingId, 'TRK-58213');
  assert.equal(results(result)[1].expectedDelivery, '2026-11-21');
  assert.match(result.finalOutput ?? '', /21 November/);
});

test('scenario wrong-id: a tool error goes back to the model, which corrects itself', async () => {
  const result = await start(scenarios['wrong-id']);
  assert.match(
    results(result)[0].error,
    /Unknown order "1042". Use one of: A-0981, A-1042, A-1077/,
  );
  assert.equal(results(result)[1].id, 'A-1042');
});

test('scenario bad-arguments: no broken call reaches a tool, and the turn limit ends the run', async () => {
  const result = await start(scenarios['bad-arguments']);
  // A wrong type and a wrong key fail the schema. Broken JSON fails before that.
  assert.equal(
    results(result)[0],
    'The arguments do not match the schema of this tool. Check their names and types.',
  );
  assert.equal(
    results(result)[1],
    'The arguments do not match the schema of this tool. Check their names and types.',
  );
  assert.equal(
    results(result)[2],
    'An error occurred while parsing tool arguments. Please try again with valid JSON.',
  );
  assert.equal(result.finalOutput, SORRY);
});

test('scenario endless: the run stops at the turn limit, with a reason and an answer', async () => {
  logged.length = 0;
  const result = await start(scenarios.endless);
  assert.equal(result.state.usage.requests, 8);
  assert.equal(result.finalOutput, SORRY);
  assert.deepEqual(logged, ['\nstopped: no answer after 8 turns']);
});

test('scenario unknown-tool: a tool that does not exist comes back as an error', async () => {
  const result = await start(scenarios['unknown-tool']);
  assert.equal(results(result)[0], "Tool 'findOrder' not found.");
  assert.equal(results(result)[1].id, 'A-1042');
});

test('a tool that fails tells the model what to do, and keeps the raw error to itself', async (t) => {
  carrier.down = true;
  t.after(() => (carrier.down = false));
  t.mock.method(console, 'error', () => {});
  const result = await start([
    call(1, 'trackShipment', '{"trackingId":"TRK-58213"}'),
    answer('I cannot reach the carrier right now.'),
  ]);
  assert.match(results(result)[0], /does not answer right now/);
  assert.doesNotMatch(JSON.stringify(result.history), /ECONNREFUSED/);
});

test('scenario cancel: a pause before the action, and the end after a yes', async () => {
  const shop = agent(scenarios.cancel);
  let result = await run(shop, '?', options);
  assert.equal(result.interruptions[0].name, 'cancelOrder');
  assert.equal(result.interruptions[0].arguments, '{"id":"A-1077"}');
  assert.equal(results(result).length, 2);

  result.state.approve(result.interruptions[0]);
  result = await run(shop, result.state, options);
  assert.equal(result.interruptions.length, 0);
  assert.deepEqual(results(result)[2], { cancelled: true, id: 'A-1077' });
  assert.match(result.finalOutput ?? '', /now cancelled/);
});

test('a no goes back to the model as the result of the call', async () => {
  const shop = agent(scenarios.cancel);
  let result = await run(shop, '?', options);
  result.state.reject(result.interruptions[0], { message: NO });
  result = await run(shop, result.state, options);
  assert.equal(results(result)[2], NO);
  assert.match(result.finalOutput ?? '', /not approved/);
});

test('a paused run continues from its saved text with a fresh agent', async () => {
  const paused = await start(scenarios.cancel);
  // What a second process does: read the text, record the decision, run again.
  const shop = agent(scenarios.cancel);
  const state = await RunState.fromString(shop, paused.state.toString());
  state.approve(state.getInterruptions()[0]);
  const result = await run(shop, state, options);
  assert.deepEqual(results(result)[2], { cancelled: true, id: 'A-1077' });
  assert.match(result.finalOutput ?? '', /now cancelled/);
});

test('scenario cancel-shipped: the rule in the tool refuses before anyone is asked', async () => {
  const result = await start(scenarios['cancel-shipped']);
  assert.equal(result.interruptions.length, 0);
  assert.match(results(result)[0].error, /has the status "shipped" and cannot be cancelled/);
});

test('every scenario has a test', () => {
  assert.deepEqual(Object.keys(scenarios), [
    'lookup',
    'wrong-id',
    'bad-arguments',
    'endless',
    'unknown-tool',
    'cancel',
    'cancel-shipped',
  ]);
});
