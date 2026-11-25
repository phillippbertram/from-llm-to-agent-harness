import { instructions as base } from '../shared/instructions.ts';
import { orders, policies } from '../shared/shop.ts';
import { newRun, openCalls, run, type Model } from './harness.ts';
import { scenarios, scriptedModel } from './scripted-model.ts';
import { load, save } from './store.ts';
import { tools } from './tools.ts';

const args = process.argv.slice(2);
const option = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const resumeId = option('--resume');

// Offline, a script plays the model: no API key, no cost, the same run every time.
// A scenario is one such script, so naming one means offline too.
const offline = args.includes('--offline') || args.includes('--scenario');
const scenario = option('--scenario') ?? 'demo';
const names = Object.keys(scenarios);
if (offline && !names.includes(scenario)) {
  console.error(`Unknown scenario "${scenario}". Use one of: ${names.join(', ')}.`);
  process.exit(1);
}
const model: Model = offline
  ? scriptedModel(scenarios[scenario])
  : (await import('./openai-model.ts')).openaiModel;

const index = orders.map((order) => `- ${order.id}, placed on ${order.placedOn}`).join('\n');
const context = `Shop policies:\n${policies.join('\n')}\n\nOrders of the customer, Ada:\n${index}`;
const instructions = `${base}\n\n${context}`;
const question = 'Has my order A-1077 shipped yet? If not, please cancel it.';

let state = resumeId ? await load(resumeId) : newRun(question);

if (state.status === 'paused') {
  // The first open call is the one that paused the run. Anything but --approve counts as no.
  const call = openCalls(state)[0];
  state.approvals[call.id] = args.includes('--approve');
  console.log(`${state.approvals[call.id] ? 'approved' : 'rejected'}: ${call.name}`);
}

state = await run(state, { instructions, model, tools, save, log: console.log });

if (state.status === 'paused') {
  console.log(`\nPaused: ${state.end} Saved as harness/runs/${state.id}.json`);
  console.log(`Continue with --resume ${state.id} --approve (or --reject).`);
} else {
  console.log(`\n${state.status}: ${state.end}`);
}
