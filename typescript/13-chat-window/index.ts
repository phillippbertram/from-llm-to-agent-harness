import { run, RunState } from '@openai/agents';
import { createAgent, runOptions } from './agent.ts';
import { scenarios, scriptedModel } from './scenarios.ts';
import { signIn, type Session } from './session.ts';
import { model } from './setup.ts';
import { load, remove, save } from './store.ts';
import { openShop } from './tools.ts';
import { traceToConsole } from './trace.ts';

const args = process.argv.slice(2);
const option = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);

// Print the trace of the run here instead of sending it anywhere.
if (args.includes('--trace')) traceToConsole();

// Offline, a script plays the model: no API key, no cost, the same run every time.
// A scenario is one such script, so naming one means offline too.
const offline = args.includes('--offline') || args.includes('--scenario');
const names = Object.keys(scenarios);
const scenario = option('--scenario') ?? 'cancel';
if (offline && !names.includes(scenario)) {
  console.error(`Unknown scenario "${scenario}". Use one of: ${names.join(', ')}.`);
  process.exit(1);
}

const values = ['--max-turns', '--id', '--resume', '--scenario', '--as'].map(option);
const question =
  args.find((arg) => !arg.startsWith('--') && !values.includes(arg)) ??
  'Has my order A-1077 shipped yet? If not, please cancel it.';

// Who is asking. The login answers that before the assistant reads a word (see session.ts).
const session = signIn(args);

// The shop's tools live in a server of their own. Start it for this customer and connect
// before the first run. The other two switches show what this chapter guards against.
const shop = await openShop({
  customerId: session.customerId,
  carrierDown: args.includes('--carrier-down'),
  noPermissions: args.includes('--no-permissions'),
  poisonedScan: args.includes('--poisoned-scan'),
});
const agent = createAgent(offline ? scriptedModel(scenarios[scenario]) : model, shop);

// A result from the server arrives wrapped as { type: 'text', text }. We print the text.
function plain(result: string) {
  try {
    const value = JSON.parse(result);
    return value?.type === 'text' ? value.text : result;
  } catch {
    return result;
  }
}

// The SDK runs the loop without printing anything. Two hooks show what chapter 4 printed:
// every tool call and its result.
agent.on('agent_tool_start', (_context, tool, { toolCall }) => {
  const args = toolCall.type === 'function_call' ? toolCall.arguments : '';
  console.log(`  → ${tool.name}(${args})`);
});
agent.on('agent_tool_end', (_context, _tool, result) => console.log(`  ← ${plain(result)}`));

const options = runOptions(session, Number(option('--max-turns') ?? 8));

// A run starts fresh, or continues from its file: --resume <id> --approve (or --reject).
const resumeId = option('--resume');
let result;
if (resumeId) {
  // Only the customer who started the run can decide about it. A yes from anyone else is no yes.
  const saved = await load(resumeId, session.customerId);
  if (!saved) {
    console.log(`No paused run with the id ${resumeId}.`);
    await shop.close();
    process.exit();
  }
  // A new process: the saved text becomes a run again. The agent has to be the same one.
  const state = await RunState.fromString<Session, typeof agent>(agent, saved.state);
  const [call] = state.getInterruptions();
  if (!args.includes('--approve') && !args.includes('--reject')) {
    console.log(`Waiting for a decision: ${call.name}(${call.arguments})`);
    console.log(`Continue with --resume ${resumeId} --approve (or --reject).`);
    await shop.close();
    process.exit();
  }
  if (args.includes('--approve')) state.approve(call);
  // A no is not a failure: the model reads it as the result of the call.
  else state.reject(call, { message: 'The customer did not approve this action.' });
  console.log(`${args.includes('--approve') ? 'approved' : 'rejected'}: ${call.name}`);
  // The decision is on its way, so this file must not start the run a second time.
  await remove(resumeId);
  result = await run(agent, state, options);
} else {
  result = await run(agent, question, options);
}

// Reading runs right away. An action waits: the run comes back with an interruption, the tool
// call that needs a decision. Instead of asking at a prompt, we save the run and let the
// process end. Nothing waits and nothing costs anything until the customer has decided.
const [call] = result.interruptions;
if (call) {
  const id = resumeId ?? option('--id') ?? crypto.randomUUID().slice(0, 8);
  await save(id, { customerId: session.customerId, state: result.state.toString() });
  console.log(`\nPaused: ${call.name}(${call.arguments}) is waiting for approval.`);
  console.log(`Saved as runs/${id}.json. Continue with --resume ${id} --approve (or --reject).`);
  await shop.close();
  process.exit();
}

console.log(`\n${result.finalOutput}`);

const { requests, inputTokens, outputTokens } = result.state.usage;
console.log(`\n${requests} requests, ${inputTokens} input tokens, ${outputTokens} output tokens`);

await shop.close();
