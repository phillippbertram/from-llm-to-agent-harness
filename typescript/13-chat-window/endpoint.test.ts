import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, rm } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { load } from './store.ts';

// The endpoint as a chat window meets it: a real server process, a script as the model, and
// requests in the format a window of the AI SDK sends. No API key, no cost.
const port = 20000 + Math.floor(Math.random() * 20000);
const url = `http://localhost:${port}/chat`;
const server = spawn(
  process.execPath,
  [fileURLToPath(new URL('./endpoint.ts', import.meta.url)), '--offline'],
  { env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] },
);
const runs = new URL('./runs/', import.meta.url);

before(async () => {
  await rm(runs, { recursive: true, force: true });
  // The server prints its address once it listens.
  await new Promise((resolve) => server.stdout.once('data', resolve));
});
after(async () => {
  server.kill();
  await rm(runs, { recursive: true, force: true });
});

type Chunk = { type: string; [key: string]: any };

// Sends one request and returns the events of the stream, one per `data:` line.
async function send(id: string, message: object): Promise<Chunk[] | number> {
  const response = await fetch(url, {
    method: 'POST',
    body: JSON.stringify({ id, messages: [message] }),
  });
  if (!response.ok) return response.status;
  return (await response.text())
    .split('\n')
    .filter((line) => line.startsWith('data: {'))
    .map((line) => JSON.parse(line.slice(6)));
}
const user = (text: string) => ({ id: 'u', role: 'user', parts: [{ type: 'text', text }] });
const decision = (toolCallId: string, approvalId: string, approved: boolean) => ({
  id: 'a',
  role: 'assistant',
  parts: [
    {
      type: 'dynamic-tool',
      toolName: 'cancelOrder',
      toolCallId,
      state: 'approval-responded',
      input: { id: 'A-1077' },
      approval: { id: approvalId, approved },
    },
  ],
});
const text = (chunks: Chunk[]) =>
  chunks.flatMap((chunk) => (chunk.type === 'text-delta' ? [chunk.delta] : [])).join('');
const calls = (chunks: Chunk[]) =>
  chunks.flatMap((chunk) => (chunk.type === 'tool-input-available' ? [chunk.toolName] : []));

test('a question comes back as a stream of tool calls, results and text', async () => {
  const chunks = (await send('lookup', user('Where is my order A-1042?'))) as Chunk[];
  assert.equal(chunks[0].type, 'start');
  assert.deepEqual(calls(chunks), ['getOrder', 'trackShipment']);
  assert.equal(chunks.filter((chunk) => chunk.type === 'tool-output-available').length, 2);
  assert.match(text(chunks), /21 November/);
  assert.equal(chunks.at(-1)?.type, 'finish');
});

test('the endpoint keeps the conversation: a second message gets the first as history', async () => {
  await send('history', user('Where is my order A-1042?'));
  const chunks = (await send('history', user('1042'))) as Chunk[];
  // The ids of the second run carry the position of its message in the kept history.
  assert.ok(
    chunks.find((chunk) => chunk.type === 'tool-input-available')?.toolCallId !== 'call_1_0',
  );
});

test('an action stops the stream with a question, and a yes continues the run', async () => {
  const asked = (await send('yes', user('Please cancel A-1077'))) as Chunk[];
  const request = asked.find((chunk) => chunk.type === 'tool-approval-request');
  assert.ok(request, 'the stream ends with an approval request');
  assert.equal(text(asked), '');

  // No delay or retry. By the time the window can answer, the run must be on disk.
  assert.ok(await load('yes', 'ada'));

  // A new message does not make the question go away.
  assert.equal(await send('yes', user('Never mind.')), 409);

  const done = (await send(
    'yes',
    decision(request.toolCallId, request.approvalId, true),
  )) as Chunk[];
  // The decided call is named again, then its result and the answer follow.
  assert.deepEqual(calls(done), ['cancelOrder']);
  assert.deepEqual(done.find((chunk) => chunk.type === 'tool-output-available')?.output, {
    cancelled: true,
    id: 'A-1077',
  });
  assert.match(text(done), /now cancelled/);
});

test('a no goes back to the model as the result of the call', async () => {
  const asked = (await send('no', user('Please cancel A-1077'))) as Chunk[];
  const request = asked.find((chunk) => chunk.type === 'tool-approval-request')!;
  const done = (await send(
    'no',
    decision(request.toolCallId, request.approvalId, false),
  )) as Chunk[];
  assert.match(text(done), /was not approved/);
});

test('a failed save sends an error instead of offering a decision we cannot resume', async () => {
  // A directory in place of the run file makes the write fail even on a fast disk.
  await mkdir(new URL('blocked.json/', runs), { recursive: true });
  const chunks = (await send('blocked', user('Please cancel A-1077'))) as Chunk[];
  assert.ok(chunks.some((chunk) => chunk.type === 'tool-input-available'));
  assert.ok(!chunks.some((chunk) => chunk.type === 'tool-approval-request'));
  assert.equal(chunks.at(-1)?.type, 'error');
});
