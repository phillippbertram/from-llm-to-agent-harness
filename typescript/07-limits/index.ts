import { instructions } from './instructions.ts';
import { newRun, run, type Model } from './harness.ts';
import { scenarios, scriptedModel } from './script.ts';
import { tools } from './tools.ts';

const args = process.argv.slice(2);
const option = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);

// Offline, a script plays the model: no API key, no cost, the same run every time.
// A scenario is one such script, so naming one means offline too.
const offline = args.includes('--offline') || args.includes('--scenario');
const names = Object.keys(scenarios);
const scenario = option('--scenario') ?? 'lookup';
if (offline && !names.includes(scenario)) {
  console.error(`Unknown scenario "${scenario}". Use one of: ${names.join(', ')}.`);
  process.exit(1);
}
const model: Model = offline
  ? scriptedModel(scenarios[scenario])
  : (await import('./provider.ts')).openaiModel;

const question =
  option('--question') ??
  'My order A-1042 has not arrived yet. Where is it, and when should I expect it?';

const state = await run(newRun(question), { instructions, model, tools, log: console.log });
console.log(`\n${state.status}: ${state.end}`);
