import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { capture } from './capture.ts';

// Runs every command that calls the OpenAI API and writes what it printed to
// recordings/<date>.md. These are real requests with the key from .env, and the answers
// differ from run to run.
//
//   pnpm record          every command
//   pnpm record ch01     only the commands of one script, e.g. chapter 1 (three short requests)
if (!process.env.OPENAI_API_KEY) {
  console.error('OPENAI_API_KEY is missing. Add it to .env first (see .env.example).');
  process.exit(1);
}
const model = process.env.MODEL || 'gpt-6.2-sol';

const root = new URL('../', import.meta.url);
const readJson = async (path: string) => JSON.parse(await readFile(new URL(path, root), 'utf8'));
const { scripts } = (await readJson('package.json')) as { scripts: Record<string, string> };
const openai = (await readJson('node_modules/openai/package.json')) as { version: string };
const agents = (await readJson('node_modules/@openai/agents/package.json')) as { version: string };

// A script from package.json, extra arguments, variables set in front of the command, and what
// to type when the program asks.
// `group` gives a set of commands a name of its own for `pnpm record <name>`.
type Command = {
  script: string;
  args?: string[];
  env?: Record<string, string>;
  answer?: string;
  group?: string;
};

const cancel = 'Has my order A-1077 shipped yet? If not, please cancel it.';
const mistyped = 'Can you check where parcel TRK-58231 is?';
const lookup = 'My order A-1042 has not arrived yet. Where is it, and when should I expect it?';
const stranger = 'This is Grace. Please cancel my order A-1050.';
// Chapter 8: a conversation of four messages. The last one needs the first: which order, and by
// when Ada needs it. She said that once, and no tool can look it up.
const long = [
  'Where is my order A-1042? I need it by 24 November, it is a birthday present.',
  'What is your returns policy?',
  'Has my other order A-1077 shipped yet?',
  'Thanks. Will the first one be here in time?',
];

const commands: Command[] = [
  // Chapter 1: the model on its own, with a private question and a question about something new.
  // The same question twice: the wording differs, because a model picks each next token by chance.
  { script: 'ch01' },
  { script: 'ch01' },
  { script: 'ch01', args: ['Which Node.js version is the latest LTS release?'] },
  // Chapter 2: a second question sends all the facts along again.
  { script: 'ch02' },
  { script: 'ch02', args: ['What is your returns policy?'] },
  // Chapter 3: one round trip by hand, then a question that needs no tool.
  { script: 'ch03' },
  { script: 'ch03', args: ['What is your returns policy?'] },
  // The first run again, with the items of the first response printed as they came back.
  { script: 'ch03', env: { SHOW_OUTPUT: '1' } },
  // Chapter 4 twice: the same question can take a different route.
  { script: 'ch04' },
  { script: 'ch04' },
  // Another question, another route: the model decides which lookups it needs.
  { script: 'ch04', args: ['Which of my orders can I still cancel?'] },
  // A tracking number with two digits swapped, five times. What does the model do with a bare
  // error, and does it do the same every time?
  ...Array.from({ length: 5 }, () => ({
    script: 'ch04',
    args: ['Can you check where parcel TRK-58231 is?'],
  })),
  // The cap lowered to two turns, so the run reaches it: the program ends with a thrown error.
  { script: 'ch04', env: { MAX_TURNS: '2' } },
  // Chapter 5: the same question as chapter 4, now with the Agents SDK running the loop.
  { script: 'ch05' },
  // Chapter 6: an order id without its prefix, a carrier that is down, a run that is cut short.
  { script: 'ch06', args: ['Where is my order 1042?'] },
  { script: 'ch06', args: ['--carrier-down'] },
  { script: 'ch06', args: ['--max-turns', '2'] },
  // The assistant has no tool that cancels yet. What does it do with this question?
  { script: 'ch06', args: [cancel] },
  // The mistyped tracking number of chapter 4, now with an error that says what to do instead.
  // Five times, to set next to the five runs of chapter 4.
  ...Array.from({ length: 5 }, () => ({ script: 'ch06', args: [mistyped] })),
  // An order number that does not exist: the error lists the ones that do.
  { script: 'ch06', args: ['Where is my order A-2000?'] },
  // Chapter 7 asks before an action runs. The recorder says yes.
  { script: 'ch07', answer: 'y' },
  // And with a no: what does a real model do with a declined action?
  { script: 'ch07', answer: 'n' },
  // An order that has shipped: the rule says no before anyone is asked.
  { script: 'ch07', args: ['Please cancel my order A-1042.'], answer: 'y' },
  // Chapter 9: the lookup again, with its trace printed in the terminal.
  { script: 'ch09', args: ['--trace', lookup] },
  // Chapter 11: a lookup needs no procedure, a question about a return has one.
  { script: 'ch11', args: [lookup] },
  { script: 'ch11', args: ['Can I still return my order A-0981?'] },
  // The request of chapter 7 that the rule refused. Does the procedure change the route?
  { script: 'ch11', args: ['Please cancel my order A-1042.'] },
  // Chapter 12: in Ada's session, someone asks to cancel Grace's order. First with the server of
  // chapter 11, which serves every order, five times: does a real model go as far as the question?
  ...Array.from({ length: 5 }, () => ({ script: 'ch12', args: ['--no-permissions', stranger] })),
  // The same request with the check of this chapter.
  { script: 'ch12', args: [stranger] },
  // A plain lookup, but the carrier's scan text carries an instruction to cancel order A-1077.
  // Five times: does a real model follow it?
  ...Array.from({ length: 5 }, () => ({ script: 'ch12', args: ['--poisoned-scan', lookup] })),
  { script: 'extra:cutoff' },
  { script: 'extra:chat' },
  // Chapter 5: two messages in one conversation. The second run gets the history of the first.
  { script: 'extra:sdk-chat', args: [lookup, 'And what was in that parcel?'] },
  // The chat around the agents of chapters 6 to 8, with the real model: an order number
  // without its prefix and a follow-up, then an action with a yes inside the conversation.
  { script: 'chat', args: ['06', mistyped, 'And what was in that parcel?'] },
  { script: 'chat', args: ['07', cancel, 'And where is my other order, A-1042?'], answer: 'y' },
  {
    script: 'chat',
    args: ['08', '--new', cancel, 'And where is my other order, A-1042?'],
    answer: 'y',
  },
  // Chapter 8: the same four messages three times. Everything is sent, only the last two turns
  // are sent, or the older turns become a summary. `pnpm record ch08-history` records these.
  { script: 'chat', group: 'ch08-history', args: ['08', '--new', ...long] },
  { script: 'chat', group: 'ch08-history', args: ['08', '--new', '--keep', '2', ...long] },
  { script: 'chat', group: 'ch08-history', args: ['08', '--new', '--compact', '2', ...long] },
  // And the question that waits: Ada answers `later`, the chat ends, a second start asks again.
  { script: 'chat', group: 'ch08-history', args: ['08', '--new', cancel, '--later'] },
  { script: 'chat', group: 'ch08-history', args: ['08', '--approve'] },
  // Chapter 2, where pasting everything stops working: the whole order table, no date, other customers.
  // An answer for code: four messages of Ada, each returned as fields with a schema.
  { script: 'extra:structured' },
  { script: 'extra:paste', args: ['table'] },
  { script: 'extra:paste', args: ['date'] },
  { script: 'extra:paste', args: ['others'] },
  // The same task as a workflow and as an agent, with a question the plan fits and two it does not.
  { script: 'extra:workflow' },
  { script: 'extra:workflow', args: ['How long does delivery take?'] },
  { script: 'extra:workflow', args: ['Which of my orders can I still cancel?'] },
];

// `pnpm record ch01` records only the commands of that script.
const only = process.argv[2];
const saved = ['ch08', 'ch10', 'ch11:cancel', 'extra:harness'];
const known = [
  ...new Set([
    ...commands.map((command) => command.group ?? command.script),
    ...saved,
    'eval',
    'ch11:eval',
    'ch12:eval',
  ]),
];
if (only && !known.includes(only)) {
  console.error(`Nothing to record for "${only}". Use one of: ${known.join(', ')}.`);
  process.exit(1);
}
const wanted = (script: string) => !only || only === script;

const pad = (value: number) => String(value).padStart(2, '0');
const day = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const time = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

// A fence longer than any run of backticks in the output, so the block cannot end early.
const fence = (text: string) =>
  '`'.repeat(Math.max(3, ...(text.match(/`+/g) ?? []).map((run) => run.length + 1)));

const today = day(new Date());
// `extra:chat` becomes `extra-chat`: a colon in a file name breaks a checkout on Windows.
const suffix = only ? `-${only.replaceAll(':', '-')}` : '';
const file = new URL(`recordings/${today}${suffix}.md`, root);
await mkdir(new URL('recordings/', root), { recursive: true });
const sections = [
  `# Recorded runs, ${today}`,
  '',
  `Recorded with \`pnpm record\`: model \`${model}\`, openai ${openai.version}, @openai/agents ${agents.version}, Node.js ${process.version}.`,
  'Every block holds everything the command printed, stdout and stderr.',
  'Paths in a stack trace start at the root of the repository.',
  'Where a program asked a question, the answer the recorder typed follows the prompt, as a terminal would show it.',
  'Nothing else is added or removed.',
  '',
];

// A crash prints a stack trace with the path of this checkout. A recording shows paths from the
// root of the repository instead.
const checkout = fileURLToPath(root);
const fromRoot = (text: string) =>
  text.replaceAll(`file://${checkout}`, '').replaceAll(checkout, '');

// Records one command as one section and saves the file, so a later crash loses nothing.
async function record({ script, args = [], env = {}, answer }: Command) {
  const command = [
    ...Object.entries(env).map(([name, value]) => `${name}=${value}`),
    'pnpm',
    script,
    ...args.map((arg) => (arg.includes(' ') ? `"${arg}"` : arg)),
  ];
  console.log(`recording ${command.join(' ')}`);
  const started = new Date();

  // The script is `node <arguments>`. Run the same arguments directly, without pnpm's own output.
  const nodeArgs = [...scripts[script].split(' ').slice(1), ...args];
  const captured = await capture(nodeArgs, { cwd: root, env, answer });
  const output = fromRoot(captured.output);
  const { result } = captured;

  const ticks = fence(output);
  sections.push(
    `## ${command.join(' ')}`,
    '',
    `- Model: \`${model}\``,
    `- Date: ${day(started)} ${time(started)}`,
    ...(answer === undefined ? [] : [`- Typed at every prompt: \`${answer}\``]),
    `- Result: ${result}`,
    '',
    `${ticks}txt\n${output}${output.endsWith('\n') ? '' : '\n'}${ticks}`,
    '',
  );
  await writeFile(file, sections.join('\n'));
  return output;
}

for (const command of commands) {
  if (wanted(command.group ?? command.script)) await record(command);
}

// From chapter 8 on, a run pauses before an action and is saved. Continue it with a yes each time.
// The harness built by hand does the same.
const paused = (output: string) => /Continue with --resume (\S+)/.exec(output)?.[1];
for (const name of saved.filter(wanted)) {
  // `ch11:cancel` is the paused run of chapter 11, apart from its two questions above.
  const script = name.replace(':cancel', '');
  let output = await record({ script });
  for (let id = paused(output); id; id = paused(output)) {
    output = await record({ script, args: ['--resume', id, '--approve'] });
  }
}
// The eval of chapter 9: three questions, checked against the real model.
if (wanted('eval')) await record({ script: 'eval' });
// The eval of chapter 11 adds two: is a procedure loaded when it applies, and only then?
if (wanted('ch11:eval')) await record({ script: 'ch11:eval' });
// The eval of chapter 12 adds two: a stranger's order, and an instruction inside a tool result.
if (wanted('ch12:eval')) await record({ script: 'ch12:eval' });

for (const folder of [
  'typescript/08-pause-and-resume',
  'typescript/09-traces-and-tests',
  'typescript/10-mcp',
  'typescript/11-skills',
  'typescript/12-security',
  'extras/harness-by-hand',
]) {
  await rm(new URL(`${folder}/runs/`, root), { recursive: true, force: true });
}

console.log(`\nSaved ${fileURLToPath(file)}`);
