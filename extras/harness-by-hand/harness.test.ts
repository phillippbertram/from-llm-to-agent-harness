import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newRun, run, type Harness, type RunState } from './harness.ts';
import { answer, call, scenarios, scriptedModel, type Step } from './script.ts';
import { tools } from './tools.ts';

// Offline tests: a scripted model drives the real harness. No API key, no cost.
const harness = (script: Step[]): Harness => ({
  instructions: '',
  model: scriptedModel(script),
  tools,
  save: async () => {},
  log: () => {},
});
const results = (state: RunState) =>
  state.history.flatMap((item) => (item.type === 'result' ? [JSON.parse(item.output)] : []));

test('scenario lookup: two lookups, then the answer', async () => {
  const state = await run(newRun('?'), harness(scenarios.lookup));
  assert.equal(state.status, 'done');
  assert.equal(state.turns, 3);
  assert.equal(results(state)[0].trackingId, 'TRK-58213');
  assert.equal(results(state)[1].expectedDelivery, '2026-11-21');
});

test('scenario wrong-id: a tool error goes back to the model, which corrects itself', async () => {
  const state = await run(newRun('?'), harness(scenarios['wrong-id']));
  assert.equal(state.status, 'done');
  assert.match(results(state)[0].error, /Unknown order "1042". Use one of: A-0981, A-1042, A-1077/);
  assert.equal(results(state)[1].id, 'A-1042');
});

test('invalid arguments are rejected before the tool runs', async () => {
  const script = [call(1, 'getOrder', '{"id":42}'), answer('Sorry.')];
  const state = await run(newRun('?'), harness(script));
  assert.match(results(state)[0].error, /"id" must be a non-empty string/);
});

test('scenario bad-arguments: the run gives up after three failed tool calls in a row', async () => {
  const state = await run(newRun('?'), harness(scenarios['bad-arguments']));
  assert.equal(state.status, 'failed');
  assert.equal(state.end, 'Gave up after 3 failed tool calls.');
  assert.equal(state.turns, 3);
  assert.equal(results(state).filter((result) => result.error).length, 3);
});

test('scenario endless: the run stops at the turn limit', async () => {
  const state = await run(newRun('?'), harness(scenarios.endless));
  assert.equal(state.status, 'failed');
  assert.equal(state.end, 'No answer after 8 turns.');
  assert.equal(state.turns, 8);
});

test('scenario expensive: the run stops when the token budget is used up', async () => {
  const state = await run(newRun('?'), harness(scenarios.expensive));
  assert.equal(state.status, 'failed');
  assert.equal(state.end, 'Token budget of 20,000 used up after 3 turns.');
  assert.equal(state.tokens, 22_000);
});

test('scenario cancel: a pause before the action, and the end after a yes', async () => {
  const h = harness(scenarios.cancel);
  let state = await run(newRun('?'), h);
  assert.equal(state.status, 'paused');
  assert.equal(state.end, 'cancelOrder is waiting for approval.');
  assert.equal(state.turns, 3);
  assert.equal(results(state).length, 2);

  state.approvals.call_3 = true;
  state = await run(state, h);
  assert.equal(state.status, 'done');
  assert.equal(state.turns, 4);
  assert.deepEqual(results(state)[2], { cancelled: true, id: 'A-1077' });
  assert.match(state.end ?? '', /now cancelled/);
});

test('a no goes back to the model as a result and does not count as a failure', async () => {
  const h = harness(scenarios.cancel);
  let state = await run(newRun('?'), h);
  state.approvals.call_3 = false;
  state = await run(state, h);
  assert.equal(state.status, 'done');
  assert.equal(results(state)[2].declined, true);
  assert.equal(state.errorsInARow, 0);
  assert.match(state.end ?? '', /not approved/);
});

test('a paused run continues from its saved JSON in a fresh harness', async () => {
  const paused = await run(newRun('?'), harness(scenarios.cancel));
  // What a second process does: read the file, record the decision, run again.
  const loaded: RunState = JSON.parse(JSON.stringify(paused));
  loaded.approvals.call_3 = true;
  const state = await run(loaded, harness(scenarios.cancel));
  assert.equal(state.status, 'done');
  assert.equal(state.id, paused.id);
});

test('scenario cancel-shipped: the rule in the tool refuses before anyone is asked', async () => {
  const state = await run(newRun('?'), harness(scenarios['cancel-shipped']));
  assert.equal(state.status, 'done');
  assert.match(results(state)[0].error, /has the status "shipped" and cannot be cancelled/);
});

test('every scenario has a test', () => {
  assert.deepEqual(Object.keys(scenarios), [
    'lookup',
    'wrong-id',
    'bad-arguments',
    'endless',
    'expensive',
    'cancel',
    'cancel-shipped',
  ]);
});
