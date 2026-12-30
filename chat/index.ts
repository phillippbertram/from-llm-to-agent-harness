import { createInterface } from 'node:readline/promises';
import { run, RunState, type AgentInputItem, type RunResult } from '@openai/agents';
import { chapters } from './chapters.ts';
import { compact, summarizer, trim } from './history.ts';
import { chatModel, scriptSummary } from './offline.ts';
import { sessionFile } from './session.ts';

// One chat for every chapter from 5 on: `pnpm chat 07` talks to the agent of chapter 7.
// The loop around the agent stays the same. What the agent can do grows with the chapter.
//
//   pnpm chat 05                      ask at the keyboard, an empty line ends the chat
//   pnpm chat 07 "Cancel A-1077"      messages on the command line are sent in order
//   pnpm chat 09 --offline            a script plays the model (chapter 9 and later)
//   pnpm chat 12 --as grace           signed in as another customer (chapter 12)
//   pnpm chat 08 --new                forget the saved conversation (chapter 8 and later)
//   pnpm chat 08 --keep 2             send only the last two turns (chapter 8 and later)
//   pnpm chat 08 --compact 2          summarise what is older, once there are more than two turns
const args = process.argv.slice(2);
const option = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const values = ['--max-turns', '--as', '--keep', '--compact'].map(option);
const [number = '', ...scripted] = args.filter(
  (arg) => !arg.startsWith('--') && !values.includes(arg),
);

const open = chapters[number.padStart(2, '0')];
if (!open) {
  console.error(
    `Usage: pnpm chat <chapter>. Chapters: ${Object.keys(chapters).sort().join(', ')}.`,
  );
  process.exit(1);
}
const chapter = number.padStart(2, '0');

// Offline needs an agent that takes a model from outside. That starts with chapter 9.
const offline = args.includes('--offline');
if (offline && chapter < '09') {
  console.error('--offline needs the agent of chapter 9 or later.');
  process.exit(1);
}

// A long conversation can be sent shorter: the last turns only, or a summary of the older ones.
const keep = Number(option('--keep') ?? 0);
const compactAfter = Number(option('--compact') ?? 0);
if ((keep || compactAfter) && chapter < '08') {
  console.error('--keep and --compact need the chat of chapter 8 or later.');
  process.exit(1);
}

const { title, agent, options, customerId, close } = await open({
  offline: offline ? chatModel : undefined,
  carrierDown: args.includes('--carrier-down'),
  maxTurns: Number(option('--max-turns') ?? 8),
  args,
});

// A result from an MCP server arrives wrapped as { type: 'text', text }. We print the text.
function plain(result: string) {
  try {
    const value = JSON.parse(result);
    return value?.type === 'text' ? value.text : result;
  } catch {
    return result;
  }
}

// The same two hooks as in every chapter: each tool call and its result.
agent.on('agent_tool_start', (_context, tool, { toolCall }) => {
  const args = toolCall.type === 'function_call' ? toolCall.arguments : '';
  console.log(`  → ${tool.name}(${args})`);
});
agent.on('agent_tool_end', (_context, _tool, result) => console.log(`  ← ${plain(result)}`));

// Messages given on the command line are sent one after the other, so a conversation can be
// repeated. Without any, the program asks at the keyboard until an empty line.
const terminal = createInterface({ input: process.stdin, output: process.stdout });
// A decision flag answers an open question without a keyboard, so such a start does not go on
// to ask for messages either: `pnpm chat 08 --approve` answers, prints and ends.
const answered = ['--approve', '--reject', '--later'].some((flag) => args.includes(flag));
const typed = scripted.length === 0 && !answered;
// Lines are read one by one, also when they arrive all at once through a pipe. When the input
// ends (Ctrl+D), an open question counts as an empty line.
const lines = terminal[Symbol.asyncIterator]();
async function ask(question: string) {
  process.stdout.write(question);
  return (await lines.next()).value ?? '';
}
async function nextMessage() {
  if (typed) return (await ask('You: ')).trim();
  const message = scripted.shift() ?? '';
  if (message) console.log(`You: ${message}`);
  return message;
}

// From chapter 8 on the conversation lives in a file. Quit, start again, carry on.
const session = chapter >= '08' ? sessionFile(chapter, customerId, offline) : undefined;
if (args.includes('--new')) await session?.clear();
const saved = await session?.load();

// One run is one message from the customer. What connects the runs is this list: everything
// said so far, with the tool calls and their results.
let history: AgentInputItem[] = saved?.history ?? [];

// With --keep the file holds everything and a run gets the last turns only. `unsent` is how
// many items at the start of the history the current run did not get.
const sent = () => (keep ? trim(history, keep) : history);
let unsent = saved?.unsent ?? history.length - sent().length;
// With --compact the older turns are gone for good: a summary takes their place in the file.
const summarize = offline ? scriptSummary : summarizer(agent.model);
async function shorten() {
  const before = history.length;
  history = await compact(history, compactAfter, summarize);
  if (history.length === before) return;
  const [summary] = history;
  const words = 'content' in summary ? summary.content : '';
  console.log(`  (${before - history.length + 1} items became one. ${words})`);
}

async function leave(note?: string): Promise<never> {
  if (note) console.log(note);
  terminal.close();
  await close();
  process.exit();
}

// An action waits for a yes (chapter 7). In a chat the question goes to the person who is
// already there. --approve, --reject and --later answer it without a keyboard.
type Run = RunResult<any, typeof agent>;
async function decide(state: Run['state']): Promise<Run> {
  for (const call of state.getInterruptions()) {
    const flag = ['--approve', '--reject', '--later'].find((flag) => args.includes(flag));
    const choices = session ? 'y/N/later' : 'y/N';
    const answer =
      flag?.slice(2) ?? (await ask(`Run ${call.name}(${call.arguments})? [${choices}] `)).trim();
    if (flag) console.log(`Run ${call.name}(${call.arguments})? ${answer}`);

    // Chapter 8: the run is already in the file, so the process may end. Nothing waits and
    // nothing costs anything until the customer comes back.
    if (session && /^l/i.test(answer)) {
      await leave(`\nSaved in ${session.name}. \`pnpm chat ${chapter}\` asks again.`);
    }
    if (/^(y|approve)/i.test(answer)) state.approve(call);
    // A no is not a failure: the model reads it as the result of the call.
    else state.reject(call, { message: 'The customer did not approve this action.' });
  }
  return settle(await run(agent, state, options));
}

// A run either ends with an answer or stops at an action. A stopped run is saved first, then
// the question is asked. Whoever closes the window at that point loses nothing.
async function settle(result: Run): Promise<Run> {
  if (!result.interruptions.length) return result;
  await session?.save({ history, paused: result.state.toString(), ...(unsent && { unsent }) });
  return decide(result.state);
}

function report(result: Run) {
  // The run hands the list back, longer by its own calls, results and answer. What it did not
  // get stays in front.
  history = [...history.slice(0, unsent), ...result.history];
  const { requests, inputTokens } = result.state.usage;
  console.log(`\nAssistant: ${result.finalOutput}`);
  console.log(
    `(${requests} ${requests === 1 ? 'request' : 'requests'}, ${inputTokens} input tokens, ` +
      `${history.length} items)\n`,
  );
  return session?.save({ history });
}

console.log(`Chapter ${chapter}: ${title}${offline ? ' (offline, a script plays the model)' : ''}`);
if (history.length) console.log(`Continuing ${session!.name}, ${history.length} items so far.`);
console.log();

// A question left open the last time comes first. The saved text becomes a run again.
if (saved?.paused) {
  await report(await decide(await RunState.fromString(agent, saved.paused)));
}

for (let message = await nextMessage(); message; message = await nextMessage()) {
  // The new message goes to the end of the list, and the list is the input of the run: all of
  // the history, or what --keep and --compact leave of it.
  if (compactAfter) await shorten();
  unsent = history.length - sent().length;
  const input: AgentInputItem[] = [...sent(), { role: 'user', content: message }];
  if (keep || compactAfter) {
    console.log(`  (sent ${input.length} of ${history.length + 1} items)`);
  }
  await report(await settle(await run(agent, input, options)));
}

await leave(session && history.length ? `Saved in ${session.name}.` : undefined);
