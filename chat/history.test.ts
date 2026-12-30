import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AgentInputItem } from '@openai/agents';
import { SUMMARY, compact, transcript, trim, turns } from './history.ts';

// Three turns as the chat saves them: a lookup with two tool calls, a question the instructions
// answer, and a lookup with one tool call. No model is involved in these tests.
const say = (content: string): AgentInputItem => ({ role: 'user', content });
const answer = (text: string): AgentInputItem => ({
  type: 'message',
  role: 'assistant',
  status: 'completed',
  content: [{ type: 'output_text', text }],
});
const call = (callId: string, name: string, args: object): AgentInputItem[] => [
  { type: 'function_call', callId, name, status: 'completed', arguments: JSON.stringify(args) },
  {
    type: 'function_call_result',
    callId,
    name,
    status: 'completed',
    output: { type: 'text', text: `{"result of":"${name}"}` },
  },
];

const first = [
  say('Where is my order A-1042? I need it by 24 November.'),
  ...call('1', 'getOrder', { id: 'A-1042' }),
  ...call('2', 'trackShipment', { trackingId: 'TRK-58213' }),
  answer('It should arrive on 21 November.'),
];
const second = [say('What is your returns policy?'), answer('30 days.')];
const third = [
  say('Has my other order A-1077 shipped yet?'),
  ...call('3', 'getOrder', { id: 'A-1077' }),
  answer('Not yet.'),
];
const history = [...first, ...second, ...third];

test('a turn starts with a message from the customer', () => {
  assert.deepEqual(turns(history), [first, second, third]);
});

test('trimming keeps the last turns whole', () => {
  assert.deepEqual(trim(history, 2), [...second, ...third]);
  assert.deepEqual(trim(history, 5), history);
  // What Ada said only once is no longer in the list.
  assert.ok(!JSON.stringify(trim(history, 2)).includes('24 November'));
});

test('compaction replaces everything before the newest turn by one item', async () => {
  let summarised: AgentInputItem[] = [];
  const compacted = await compact(history, 2, async (items) => {
    summarised = items;
    return 'Ada asked about A-1042.';
  });
  assert.deepEqual(summarised, [...first, ...second]);
  assert.deepEqual(compacted, [
    { role: 'system', content: `${SUMMARY} Ada asked about A-1042.` },
    ...third,
  ]);
});

test('a conversation at the limit is left alone, and no summary is written', async () => {
  const untouched = await compact(history, 3, async () => assert.fail('no summary expected'));
  assert.equal(untouched, history);
});

test('an earlier summary goes into the next one and counts as no turn', async () => {
  const summary: AgentInputItem = { role: 'system', content: `${SUMMARY} Earlier.` };
  const longer = [summary, ...second, ...third];
  assert.equal(turns(longer).length, 2);
  const compacted = await compact(longer, 1, async (items) => transcript(items));
  assert.equal(compacted.length, 1 + third.length);
  assert.match(JSON.stringify(compacted[0]), /Note: Summary of the conversation so far: Earlier\./);
});

test('the transcript reads like the conversation', () => {
  assert.equal(
    transcript(third),
    [
      'Customer: Has my other order A-1077 shipped yet?',
      'Tool call: getOrder({"id":"A-1077"})',
      'Tool result: {"result of":"getOrder"}',
      'Assistant: Not yet.',
    ].join('\n'),
  );
});
