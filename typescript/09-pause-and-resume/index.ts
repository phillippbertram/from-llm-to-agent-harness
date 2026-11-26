import { instructions } from './instructions.ts';
import { newRun, openCalls, run, type Model } from './harness.ts';
import { scenarios, scriptedModel } from './script.ts';
import { load, save } from './store.ts';
import { tools } from './tools.ts';

const args = process.argv.slice(2);
const option = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);

// Offline, a script plays the model: no API key, no cost, the same run every time.
// A scenario is one such script, so naming one means offline too.
const offline = args.includes('--offline') || args.includes('--scenario');
const names = Object.keys(scenarios);
const scenario = option('--scenario') ?? 'cancel';
if (offline && !names.includes(scenario)) {
  console.error(`Unknown scenario "${scenario}". Use one of: ${names.join(', ')}.`);
  process.exit(1);
}
const model: Model = offline
  ? scriptedModel(scenarios[scenario])
  : (await import('./provider.ts')).openaiModel;

const question =
  option('--question') ?? 'Has my order A-1077 shipped yet? If not, please cancel it.';

// A run starts fresh, or continues from its file: --resume <id> --approve (or --reject).
const resumeId = option('--resume');
let state = resumeId ? await load(resumeId) : newRun(question, option('--id'));

if (resumeId && state.status !== 'paused') {
  console.log(`Run ${state.id} is already ${state.status}: ${state.end}`);
  process.exit();
}
if (state.status === 'paused') {
  // The first open call is the one that paused the run.
  const call = openCalls(state)[0];
  if (!args.includes('--approve') && !args.includes('--reject')) {
    console.log(`Waiting for a decision: ${call.name}(${call.arguments})`);
    console.log(`Continue with --resume ${state.id} --approve (or --reject).`);
    process.exit();
  }
  state.approvals[call.id] = args.includes('--approve');
  console.log(`${state.approvals[call.id] ? 'approved' : 'rejected'}: ${call.name}`);
}

state = await run(state, { instructions, model, tools, save, log: console.log });

if (state.status === 'paused') {
  console.log(`\nPaused: ${state.end} Saved as runs/${state.id}.json`);
  console.log(`Continue with --resume ${state.id} --approve (or --reject).`);
} else {
  console.log(`\n${state.status}: ${state.end}`);
}
