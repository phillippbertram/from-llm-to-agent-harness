import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newRun, run, type Harness, type Reply, type RunState } from './harness.ts';
import { answer, call, scenarios, scriptedModel } from './scripted-model.ts';
import { tools } from './tools.ts';

// Offline tests: a scripted model drives the real harness, no API key needed.
const harness = (script: Reply[]): Harness => ({
  instructions: '',
  model: scriptedModel(script),
  tools,
  save: async () => {},
  log: () => {},
});
const results = (state: RunState) =>
  state.history.flatMap((item) => (item.type === 'result' ? [JSON.parse(item.output)] : []));

test('a tool error goes back to the model, which can correct itself', async () => {
  const script = [
    call(1, 'getOrder', '{"id":"1077"}'),
    call(2, 'getOrder', '{"id":"A-1077"}'),
    answer('Not yet.'),
  ];
  const state = await run(newRun('Has A-1077 shipped?'), harness(script));
  assert.equal(state.status, 'done');
  assert.match(results(state)[0].error, /Unknown order "1077". Use one of: A-0981, A-1042, A-1077/);
  assert.equal(results(state)[1].status, 'processing');
});

test('invalid arguments are rejected before the tool runs', async () => {
  const script = [call(1, 'getOrder', '{"id":42}'), answer('Sorry.')];
  const state = await run(newRun('?'), harness(script));
  assert.match(results(state)[0].error, /"id" must be a non-empty string/);
});

test('an action pauses the run until a person decides', async () => {
  const script = [call(1, 'cancelOrder', '{"id":"A-1077"}'), answer('Not cancelled.')];
  const h = harness(script);
  let state = await run(newRun('Cancel A-1077'), h);
  assert.equal(state.status, 'paused');
  assert.equal(results(state).length, 0);

  state.approvals.call_1 = false;
  state = await run(state, h);
  assert.equal(state.status, 'done');
  assert.match(results(state)[0].error, /did not approve/);
});

test('an action the policy forbids is refused before anyone is asked', async () => {
  const script = [call(1, 'cancelOrder', '{"id":"A-1042"}'), answer('Too late.')];
  const state = await run(newRun('Cancel A-1042'), harness(script));
  assert.equal(state.status, 'done');
  assert.match(results(state)[0].error, /has the status "shipped" and cannot be cancelled/);
});

test('scenario demo: a wrong guess, a lookup, a pause, and the end after a yes', async (t) => {
  // The demo tool prints the cancellation. Keep that out of the test output.
  t.mock.method(console, 'log', () => {});
  const h = harness(scenarios.demo);
  let state = await run(newRun('?'), h);
  assert.equal(state.status, 'paused');
  assert.equal(state.end, 'cancelOrder is waiting for approval.');
  assert.equal(state.turns, 3);

  state.approvals.call_3 = true;
  state = await run(state, h);
  assert.equal(state.status, 'done');
  assert.equal(state.turns, 4);
  assert.match(results(state)[0].error, /Unknown order "1077"/);
  assert.equal(results(state)[1].id, 'A-1077');
  assert.deepEqual(results(state)[2], { cancelled: true });
});

test('scenario endless: the run stops at the turn limit', async () => {
  const state = await run(newRun('?'), harness(scenarios.endless));
  assert.equal(state.status, 'failed');
  assert.equal(state.end, 'No answer after 8 turns.');
  assert.equal(state.turns, 8);
});

test('scenario bad-arguments: the run gives up after three failed tool calls in a row', async () => {
  const state = await run(newRun('?'), harness(scenarios['bad-arguments']));
  assert.equal(state.status, 'failed');
  assert.equal(state.end, 'Gave up after 3 failed tool calls.');
  assert.equal(state.turns, 3);
  assert.equal(results(state).filter((result) => result.error).length, 3);
});

test('every scenario has a test', () => {
  assert.deepEqual(Object.keys(scenarios), ['demo', 'endless', 'bad-arguments']);
});
