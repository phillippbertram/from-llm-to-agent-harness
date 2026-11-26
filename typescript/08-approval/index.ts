import { createInterface } from 'node:readline/promises';
import { instructions } from './instructions.ts';
import { newRun, run, type Model, type ToolCall } from './harness.ts';
import { scenarios, scriptedModel } from './script.ts';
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

// In this demo the person at the keyboard is the customer: she sees the exact call and confirms it.
// Anything but "y" counts as no.
async function approve(call: ToolCall) {
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  const reply = await terminal.question(`\nRun ${call.name}(${call.arguments})? [y/N] `);
  terminal.close();
  return reply.trim().toLowerCase() === 'y';
}

const harness = { instructions, model, tools, approve, log: console.log };
const state = await run(newRun(question), harness);
console.log(`\n${state.status}: ${state.end}`);
