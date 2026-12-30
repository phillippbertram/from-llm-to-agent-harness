import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { capture } from './capture.ts';

// Replays every offline run and compares what it prints with the expected text in
// transcripts/<folder>/<name>.txt. The terminal blocks in the articles are these files.
// Offline runs exist from chapter 9 on, where a script can play the model, and for the
// harness built by hand in extras/.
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

const paused: Run[] = [
  { name: 'pause', args: pause('demo') },
  { name: 'waiting', args: ['--offline', '--resume', 'demo'], before: [pause('demo')] },
  {
    name: 'approve',
    args: ['--offline', '--resume', 'demo', '--approve'],
    before: [pause('demo')],
  },
  { name: 'reject', args: ['--offline', '--resume', 'demo', '--reject'], before: [pause('demo')] },
];
const evaluation: Run = { name: 'eval', args: ['--offline'], file: 'eval.ts' };

// The chapters built on the SDK. Broken arguments are left to the tests: the SDK stops such a
// call before a tool starts, so the program has nothing to print for it.
const sdk: Run[] = [
  scenario('lookup'),
  scenario('wrong-id'),
  scenario('unknown-tool'),
  scenario('endless'),
  scenario('cancel-shipped'),
  ...paused,
  evaluation,
];

// Chapter 12 adds a second customer and a server that only shows the orders of one. A stranger's
// order with the check and without it, a scan text with an instruction in it, and a paused run
// that someone other than the customer tries to approve.
const unchecked = ['--scenario', 'stranger-order', '--no-permissions', '--id', 'demo'];
const poisoned = ['--scenario', 'poisoned-scan', '--poisoned-scan', '--id', 'demo'];
const security: Run[] = [
  ...sdk,
  scenario('stranger-order'),
  { name: 'stranger-order-unchecked', args: unchecked },
  { name: 'poisoned-scan', args: poisoned },
  {
    name: 'poisoned-scan-reject',
    args: ['--scenario', 'poisoned-scan', '--poisoned-scan', '--resume', 'demo', '--reject'],
    before: [poisoned],
  },
  {
    name: 'resume-as-grace',
    args: ['--offline', '--resume', 'demo', '--approve', '--as', 'grace'],
    before: [pause('demo')],
  },
];

// The harness built by hand, with its own scripted model and its three limits.
const byHand: Run[] = [
  scenario('lookup'),
  scenario('bad-arguments'),
  scenario('wrong-id'),
  scenario('endless'),
  scenario('expensive'),
  scenario('cancel-shipped'),
  ...paused,
  evaluation,
];

// The chat around the agents (chat/): one conversation per chapter that has something new to
// show. Messages on the command line are sent in order, --new forgets the saved conversation.
const cancel = 'Please cancel A-1077';
const again = ['Where is my order A-1042?', '1042', 'Where is my order A-1042?'];
const chat: Run[] = [
  { name: 'follow-up', args: ['09', '--offline', '--new', 'Where is my order A-1042?', '1042'] },
  { name: 'approve', args: ['09', '--offline', '--new', cancel, '--approve'] },
  { name: 'later', args: ['09', '--offline', '--new', cancel, '--later'] },
  {
    name: 'come-back',
    args: ['09', '--offline', '--approve', 'Where is my order A-1042?'],
    before: [['09', '--offline', '--new', cancel, '--later']],
  },
  // Only the answer to the open question, no further message: the chat answers and ends.
  {
    name: 'answer-only',
    args: ['09', '--offline', '--approve'],
    before: [['09', '--offline', '--new', cancel, '--later']],
  },
  // Chapter 8: a conversation sent shorter. The last turn only, or a summary of the older ones.
  { name: 'trim', args: ['09', '--offline', '--new', '--keep', '1', ...again] },
  { name: 'compact', args: ['09', '--offline', '--new', '--compact', '1', ...again] },
  { name: 'mcp', args: ['10', '--offline', '--new', 'Where is my order A-1042?'] },
  { name: 'skill', args: ['11', '--offline', '--new', cancel, '--reject'] },
  { name: 'grace', args: ['12', '--offline', '--new', '--as', 'grace', cancel, '--approve'] },
  { name: 'chat-window', args: ['13', '--offline', '--new', cancel, '--approve'] },
];

const folders: Record<string, Run[]> = {
  'typescript/09-traces-and-tests': sdk,
  'typescript/10-mcp': sdk,
  'typescript/11-skills': sdk,
  'typescript/12-security': security,
  // Chapter 13 puts an endpoint in front of the agent. Its index.ts is the one of chapter 12.
  'typescript/13-chat-window': security,
  chat,
  'extras/harness-by-hand': byHand,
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

for (const [folder, runs] of Object.entries(folders)) {
  const chapter = folder.split('/').at(-1);
  const index = `${folder}/index.ts`;
  // Paused runs of a chapter, or the saved conversations of the chat.
  const savedRuns = new URL(`${folder}/${folder === 'chat' ? 'sessions' : 'runs'}/`, root);
  for (const run of runs) {
    rmSync(savedRuns, { recursive: true, force: true });
    for (const args of run.before ?? []) await capture([index, ...args], { cwd: root });
    const program = run.file ? `${folder}/${run.file}` : index;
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
