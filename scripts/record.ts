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

// A script from package.json, extra arguments, and what to type when the program asks.
type Command = { script: string; args?: string[]; answer?: string };

const cancel = 'Has my order A-1077 shipped yet? If not, please cancel it.';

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
  // Chapter 4 twice: the same question can take a different route.
  { script: 'ch04' },
  { script: 'ch04' },
  // From chapter 5 on, the same harness with the real model instead of the script.
  { script: 'ch05' },
  { script: 'ch06' },
  // An order id without its prefix: does a real model correct itself after the tool's error?
  { script: 'ch06', args: ['--question', 'Where is my order 1042?'] },
  { script: 'ch07' },
  { script: 'ch07', args: ['--question', cancel] },
  // Chapter 8 asks before an action runs. The recorder says yes.
  { script: 'ch08', answer: 'y' },
  // And with a no: what does a real model do with a declined action?
  { script: 'ch08', answer: 'n' },
  { script: 'extra:cutoff' },
  { script: 'extra:chat' },
  // Chapter 2, where pasting everything stops working: the whole order table, no date, other customers.
  { script: 'extra:paste', args: ['table'] },
  { script: 'extra:paste', args: ['date'] },
  { script: 'extra:paste', args: ['others'] },
  { script: 'extra:workflow' },
  { script: 'extra:sdk', answer: 'y' },
];

// `pnpm record ch01` records only the commands of that script.
const only = process.argv[2];
const known = [...new Set([...commands.map((command) => command.script), 'ch09', 'ch10', 'eval'])];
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
  `Recorded with \`pnpm record\`: model \`${model}\`, openai ${openai.version}, Node.js ${process.version}.`,
  'Every block holds everything the command printed, stdout and stderr.',
  'Where a program asked a question, the answer the recorder typed follows the prompt, as a terminal would show it.',
  'Nothing else is added or removed.',
  '',
];

// Records one command as one section and saves the file, so a later crash loses nothing.
async function record({ script, args = [], answer }: Command) {
  const command = ['pnpm', script, ...args.map((arg) => (arg.includes(' ') ? `"${arg}"` : arg))];
  console.log(`recording ${command.join(' ')}`);
  const started = new Date();

  // The script is `node <arguments>`. Run the same arguments directly, without pnpm's own output.
  const nodeArgs = [...scripts[script].split(' ').slice(1), ...args];
  const { output, result } = await capture(nodeArgs, { cwd: root, answer });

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

for (const command of commands) if (wanted(command.script)) await record(command);

// Chapters 9 and 10 pause before an action and save the run. Continue it with a yes each time.
const paused = (output: string) => /Continue with --resume (\S+)/.exec(output)?.[1];
for (const script of ['ch09', 'ch10'].filter(wanted)) {
  let output = await record({ script });
  for (let id = paused(output); id; id = paused(output)) {
    output = await record({ script, args: ['--resume', id, '--approve'] });
  }
}
// The eval of chapter 10: three questions, checked against the real model.
if (wanted('eval')) await record({ script: 'eval' });

await rm(new URL('typescript/09-pause-and-resume/runs/', root), { recursive: true, force: true });
await rm(new URL('typescript/10-harness/runs/', root), { recursive: true, force: true });

console.log(`\nSaved ${fileURLToPath(file)}`);
