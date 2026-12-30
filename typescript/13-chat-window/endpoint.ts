import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { text } from 'node:stream/consumers';
import { run, RunState, type AgentInputItem } from '@openai/agents';
import { createAiSdkUiMessageStream } from '@openai/agents-extensions/ai-sdk-ui';
import { createUIMessageStreamResponse, type UIMessage, type UIMessageChunk } from 'ai';
import { chatModel } from '../../chat/offline.ts';
import { createAgent, runOptions } from './agent.ts';
import { scenarios } from './scenarios.ts';
import { signIn } from './session.ts';
import { model } from './setup.ts';
import { load, remove, save } from './store.ts';
import { openShop } from './tools.ts';

// The agent of chapter 12 behind one HTTP endpoint. Nothing about the agent changes. What is
// new is the way its answer travels: as a stream of events instead of one printed text.
//
//   pnpm ch13            the endpoint, with the real model (needs a key)
//   pnpm ch13 --offline  a script plays the model
//   pnpm ch13:tui        a chat in the terminal that talks to the endpoint
//   pnpm ch13:web        a chat window in the browser that talks to the endpoint
const args = process.argv.slice(2);
const offline = args.includes('--offline');
const port = Number(process.env.PORT ?? 8787);

// One customer per server. In a real shop every request carries a login, and the endpoint
// reads the customer from it before the assistant sees a word.
const session = signIn(args);
const shop = await openShop({
  customerId: session.customerId,
  carrierDown: args.includes('--carrier-down'),
});
const agent = createAgent(offline ? chatModel(scenarios) : model, shop);
const options = runOptions(session);

// The same two hooks as before. This is the console of the server: the chat window never
// sees these lines, it gets the events of the stream.
agent.on('agent_tool_start', (_context, tool, { toolCall }) => {
  const args = toolCall.type === 'function_call' ? toolCall.arguments : '';
  console.log(`  → ${tool.name}(${args})`);
});
agent.on('agent_tool_end', (_context, tool) => console.log(`  ← ${tool.name}`));

// The conversations, by the id the chat window picks. The endpoint keeps the list of chapter 5
// itself and takes only the newest message from the request. A window cannot rewrite what was
// said or what a tool returned. In a real shop this map is a table in a database.
const conversations = new Map<string, AgentInputItem[]>();

// What a chat window of the AI SDK sends: its id and the messages it shows.
type ChatRequest = { id: string; messages: UIMessage[] };

// The text of the newest message, if the customer wrote it.
function newMessage(messages: UIMessage[]) {
  const last = messages.at(-1);
  if (last?.role !== 'user') return undefined;
  return last.parts.flatMap((part) => (part.type === 'text' ? [part.text] : [])).join('\n');
}

// The customer's answers to open questions: tool call id and yes or no. The window sends
// them as parts of the assistant's last message.
function decisions(messages: UIMessage[]) {
  const answers = new Map<string, boolean>();
  for (const part of messages.at(-1)?.parts ?? []) {
    if (part.type === 'dynamic-tool' && part.state === 'approval-responded') {
      answers.set(part.toolCallId, part.approval.approved);
    }
  }
  return answers;
}

async function chat(request: Request): Promise<Response> {
  const { id, messages }: ChatRequest = await request.json();
  const history = conversations.get(id) ?? [];

  // A run of this conversation that waits for a decision (chapter 8). It belongs to the
  // customer who started it.
  const paused = await load(id, session.customerId);
  let input: AgentInputItem[] | RunState<typeof session, typeof agent>;
  // The calls that were decided, to show them again at the start of the new stream.
  const decided: UIMessageChunk[] = [];
  if (paused) {
    const state = await RunState.fromString<typeof session, typeof agent>(agent, paused.state);
    const answers = decisions(messages);
    // The question comes first. A new message does not make it go away.
    if (!answers.size) return new Response('An action is waiting for a decision.', { status: 409 });
    for (const call of state.getInterruptions()) {
      const callId = 'callId' in call.rawItem ? call.rawItem.callId : undefined;
      const approved = callId ? answers.get(callId) : undefined;
      console.log(`${approved ? 'approved' : 'rejected'}: ${call.name}`);
      if (approved) state.approve(call);
      // No answer is a no, and a no is not a failure: the model reads it as the result.
      else state.reject(call, { message: 'The customer did not approve this action.' });
      if (callId) {
        const input = JSON.parse(call.arguments ?? '{}');
        const toolName = call.name ?? 'tool';
        decided.push({
          type: 'tool-input-available',
          toolCallId: callId,
          toolName,
          input,
          dynamic: true,
        });
      }
    }
    // The decision is on its way, so this file must not start the run a second time.
    await remove(id);
    input = state;
  } else {
    const message = newMessage(messages);
    if (!message)
      return new Response('The last message has to come from the user.', { status: 400 });
    console.log(`\n${session.name}: ${message}`);
    input = [...history, { role: 'user', content: message }];
  }

  // The loop is the same. `stream: true` makes it report what happens while it happens.
  const result = await run(agent, input, { ...options, stream: true });

  // When the run is over: keep its history, or save it if it stopped at an action.
  const saved = result.completed
    .then(async () => {
      if (result.interruptions.length) {
        await save(id, { customerId: session.customerId, state: result.state.toString() });
        console.log(`paused: ${result.interruptions[0].name} is waiting for approval`);
      } else {
        conversations.set(id, result.history);
      }
      return true;
    })
    .catch((error) => {
      console.error(error);
      return false;
    });

  // The adapter turns the SDK's events into the stream format chat interfaces of the AI SDK
  // read: text deltas, tool calls, tool results, approval requests.
  const stream = createAiSdkUiMessageStream(result);

  // The way back from a decision is ours. The continued run reports the result of a call that
  // the window saw in an earlier stream, so we name the call again right after the start.
  const replay = new TransformStream<UIMessageChunk, UIMessageChunk>({
    async transform(chunk, controller) {
      // The window can answer as soon as it sees the question, even before the stream ends.
      if (chunk.type === 'tool-approval-request' || chunk.type === 'finish') {
        if (!(await saved)) {
          controller.enqueue({ type: 'error', errorText: 'Could not save this run.' });
          controller.terminate();
          return;
        }
      }
      controller.enqueue(chunk);
      if (chunk.type === 'start') decided.forEach((call) => controller.enqueue(call));
    },
  });
  return createUIMessageStreamResponse({ stream: stream.pipeThrough(replay) });
}

// Node's server speaks its own request and response. The endpoint above is written against
// the web standard, as a route in Next.js, Hono or a worker would be.
createServer(async (req, res) => {
  if (req.method !== 'POST' || req.url !== '/chat') {
    res.writeHead(404).end();
    return;
  }
  try {
    const response = await chat(
      new Request(`http://localhost${req.url}`, { method: 'POST', body: await text(req) }),
    );
    res.writeHead(response.status, Object.fromEntries(response.headers));
    if (response.body) Readable.fromWeb(response.body as any).pipe(res);
    else res.end();
  } catch (error) {
    console.error(error);
    res.writeHead(500).end();
  }
}).listen(port, () => {
  console.log(`Chat endpoint for ${session.name}: POST http://localhost:${port}/chat`);
  if (offline) console.log('Offline: a script plays the model.');
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, async () => {
    await shop.close();
    process.exit();
  });
}
