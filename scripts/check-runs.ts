import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { capture } from './capture.ts';

// Replays every offline run of every chapter and compares what it prints with the expected
// text in transcripts/<chapter>/<name>.txt. The terminal blocks in the articles are these files.
//
//   pnpm check:runs           fails when a program prints something else
//   pnpm check:runs --write   records the transcripts again after an intended change
//
// All of this works without an API key: a script plays the model.
const root = new URL('../', import.meta.url);

// `before` commands run first and are not recorded, e.g. the run that a resume continues.
// `file` is the program to run, `index.ts` unless a run names another one.
type Run = { name: string; args: string[]; answer?: string; before?: string[][]; file?: string };

const scenario = (name: string): Run => ({ name, args: ['--scenario', name] });
const pause = (id: string) => ['--offline', '--id', id];

const lookups = [scenario('lookup'), scenario('bad-arguments')];
const errors = [...lookups, scenario('wrong-id')];
const limits = [...errors, scenario('endless'), scenario('expensive')];
const saved: Run[] = [
  ...limits,
  scenario('cancel-shipped'),
  { name: 'pause', args: pause('demo') },
  { name: 'waiting', args: ['--offline', '--resume', 'demo'], before: [pause('demo')] },
  {
    name: 'approve',
    args: ['--offline', '--resume', 'demo', '--approve'],
    before: [pause('demo')],
  },
  { name: 'reject', args: ['--offline', '--resume', 'demo', '--reject'], before: [pause('demo')] },
];

const chapters: Record<string, Run[]> = {
  '05-scripted-model': lookups,
  '06-tool-errors': errors,
  '07-limits': limits,
  '08-approval': [
    ...limits,
    scenario('cancel-shipped'),
    { name: 'cancel-yes', args: ['--offline'], answer: 'y' },
    { name: 'cancel-no', args: ['--offline'], answer: 'n' },
  ],
  '09-pause-and-resume': saved,
  '10-harness': [...saved, { name: 'eval', args: ['--offline'], file: 'eval.ts' }],
};

// What a reader sees in the terminal. A crash prints a stack trace with local paths, so only
// its first line is kept, and for errors that come from Node.js itself only their name.
function transcript(stdout: string, stderr: string, result: string) {
  if (result === 'exit code 0') return stdout;
  const error = /^(\w*Error)(?:: (.*))?$/m.exec(stderr);
  const reason = !error ? result : error[1] === 'Error' ? `Error: ${error[2]}` : error[1];
  return `${stdout}\n[the program crashed: ${reason}]\n`;
}

const write = process.argv.includes('--write');
let failed = 0;
let count = 0;

for (const [chapter, runs] of Object.entries(chapters)) {
  const index = `typescript/${chapter}/index.ts`;
  const savedRuns = new URL(`typescript/${chapter}/runs/`, root);
  for (const run of runs) {
    rmSync(savedRuns, { recursive: true, force: true });
    for (const args of run.before ?? []) await capture([index, ...args], { cwd: root });
    const program = run.file ? `typescript/${chapter}/${run.file}` : index;
    const { stdout, stderr, result } = await capture([program, ...run.args], {
      cwd: root,
      answer: run.answer,
    });
    const actual = transcript(stdout, stderr, result);
    const file = new URL(`transcripts/${chapter}/${run.name}.txt`, root);
    count++;

    if (write) {
      mkdirSync(new URL('.', file), { recursive: true });
      writeFileSync(file, actual);
    } else if (!existsSync(file) || readFileSync(file, 'utf8') !== actual) {
      failed++;
      console.error(`✗ ${chapter}/${run.name}: node ${program} ${run.args.join(' ')}`);
      console.error(actual.replace(/^/gm, '    '));
    }
  }
  rmSync(savedRuns, { recursive: true, force: true });
}

if (write) console.log(`Recorded ${count} transcripts.`);
else if (failed === 0) console.log(`All ${count} offline runs match their transcripts.`);
else {
  console.error(`${failed} of ${count} offline runs differ from their transcripts (shown above).`);
  console.error('Accept an intended change with `pnpm check:runs --write`.');
  process.exit(1);
}
