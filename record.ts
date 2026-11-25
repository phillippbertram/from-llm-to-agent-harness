import { spawn } from 'node:child_process';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// Runs every step that calls the OpenAI API and writes what it printed to runs/<date>.md.
// These are real requests with the key from .env, and the answers differ from run to run.
if (!process.env.OPENAI_API_KEY) {
  console.error('OPENAI_API_KEY is missing. Add it to .env first (see .env.example).');
  process.exit(1);
}
const { model } = await import('./shared/setup.ts');

const root = new URL('.', import.meta.url);
const readJson = async (path: string) => JSON.parse(await readFile(new URL(path, root), 'utf8'));
const { scripts } = (await readJson('package.json')) as { scripts: Record<string, string> };
const openai = (await readJson('node_modules/openai/package.json')) as { version: string };

// A script from package.json, extra arguments, and what to type when the step asks a question.
type Command = { script: string; args?: string[]; answer?: string };

const steps: Command[] = [
  { script: 'step:00' },
  { script: 'step:01' },
  { script: 'step:02' },
  { script: 'step:03' },
  { script: 'step:04' },
  { script: 'step:05' },
  { script: 'step:06' },
  // Step 07 and the review of step 08 ask before an action runs. The recorder says yes.
  { script: 'step:07', answer: 'y' },
  { script: 'step:08' },
  { script: 'step:08:review', answer: 'y' },
];

// A step that hangs is stopped after five minutes, so the steps after it still run.
const TIMEOUT = 5 * 60 * 1000;
// Both prompts end like this: "? [y/N] " in step 07, "? [y/n, Enter = later] " in the review.
const PROMPT = /\? \[y\/[^\]]*\] $/;

// Runs `node <args>` to its end and returns everything it printed, stdout and stderr together.
function capture(args: string[], answer?: string) {
  return new Promise<{ output: string; result: string }>((resolve) => {
    const child = spawn(process.execPath, args, { cwd: root, timeout: TIMEOUT });
    let output = '';
    let answered = 0;

    // A process that cannot start reports it here. 'close' still follows.
    child.on('error', (error) => {
      output += `${error.message}\n`;
    });
    // 'close' comes last: the process has ended and both streams have been read to the end.
    child.on('close', (code, signal) => {
      resolve({ output, result: signal ? `stopped by ${signal}` : `exit code ${code}` });
    });

    const collect = (chunk: string) => {
      output += chunk;
      // The output ends with a prompt, so the step is waiting. Type the answer once,
      // and note it in the output, where a terminal would show what was typed.
      if (answer !== undefined && PROMPT.test(output.slice(answered))) {
        child.stdin.write(`${answer}\n`);
        output += `${answer}\n`;
        answered = output.length;
      }
    };
    child.stdout.setEncoding('utf8').on('data', collect);
    child.stderr.setEncoding('utf8').on('data', collect);

    // A step that asks keeps its stdin open until it exits: readline stops when its input ends.
    // Every other step gets an empty stdin right away.
    if (answer === undefined) child.stdin.end();
    // An answer written to a step that has already exited must not stop the recorder.
    child.stdin.on('error', () => {});
  });
}

const pad = (value: number) => String(value).padStart(2, '0');
const day = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const time = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

// A fence longer than any run of backticks in the output, so the block cannot end early.
const fence = (text: string) =>
  '`'.repeat(Math.max(3, ...(text.match(/`+/g) ?? []).map((run) => run.length + 1)));

const today = day(new Date());
const file = new URL(`runs/${today}.md`, root);
await mkdir(new URL('runs/', root), { recursive: true });
const sections = [
  `# Recorded runs, ${today}`,
  '',
  `Recorded with \`pnpm record\`: model \`${model}\`, openai ${openai.version}, Node.js ${process.version}.`,
  'Every block holds everything the command printed, stdout and stderr.',
  'Where a step asked a question, the answer the recorder typed follows the prompt, as a terminal would show it.',
  'Nothing else is added or removed.',
  '',
];

// Records one command as one section and saves the file, so a later crash loses nothing.
async function record({ script, args = [], answer }: Command) {
  const command = ['pnpm', script, ...args].join(' ');
  console.log(`recording ${command}`);
  const started = new Date();

  // The script is `node <arguments>`. Run the same arguments directly, without pnpm's own output.
  const nodeArgs = [...scripts[script].split(' ').slice(1), ...args];
  // A failed step is recorded like any other, and the next one still runs.
  const { output, result } = await capture(nodeArgs, answer).catch((error) => ({
    output: `${error instanceof Error ? error.message : error}\n`,
    result: 'could not start',
  }));

  const ticks = fence(output);
  sections.push(
    `## ${command}`,
    '',
    `- Command: \`${command}\``,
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

// Step 08 adds to a queue file. Start with an empty queue, so old runs do not show up here.
await rm(new URL('08-background-run/pending.json', root), { force: true });

for (const step of steps) await record(step);

// The harness pauses before an action and saves the run. Continue it with a yes each time.
const paused = (output: string) => /Continue with --resume (\S+)/.exec(output)?.[1];
let output = await record({ script: 'harness' });
for (let id = paused(output); id; id = paused(output)) {
  output = await record({ script: 'harness', args: ['--resume', id, '--approve'] });
}

console.log(`\nSaved ${fileURLToPath(file)}`);
