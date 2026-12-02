import { Agent, run, RunState, type NonStreamRunOptions } from '@openai/agents';
import { instructions } from './instructions.ts';
import { model } from './setup.ts';
import { load, remove, save } from './store.ts';
import { carrier, tools } from './tools.ts';

const args = process.argv.slice(2);
const option = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);

// A budget: every turn is a call to the model and costs time and money.
const maxTurns = Number(option('--max-turns') ?? 8);
carrier.down = args.includes('--carrier-down');

const values = [option('--max-turns'), option('--id'), option('--resume')];
const question =
  args.find((arg) => !arg.startsWith('--') && !values.includes(arg)) ??
  'Has my order A-1077 shipped yet? If not, please cancel it.';

// An agent is what chapter 4 sent with every request: instructions, a model and tools.
const agent = new Agent({ name: 'Shop assistant', instructions, model, tools });

// The SDK runs the loop without printing anything. Two hooks show what chapter 4 printed:
// every tool call and its result.
agent.on('agent_tool_start', (_context, tool, { toolCall }) => {
  const args = toolCall.type === 'function_call' ? toolCall.arguments : '';
  console.log(`  → ${tool.name}(${args})`);
});
agent.on('agent_tool_end', (_context, _tool, result) => console.log(`  ← ${result}`));

const options: NonStreamRunOptions<unknown> = {
  maxTurns,
  // A tool the model made up comes back as an error it can read, not as an exception.
  toolNotFoundBehavior: 'return_error_to_model',
  // Without this handler a run that uses up its turns throws a MaxTurnsExceededError.
  // With it the run ends with a reason for us and an answer the shop can show.
  errorHandlers: {
    maxTurns: () => {
      console.log(`\nstopped: no answer after ${maxTurns} turns`);
      return { finalOutput: 'Sorry, I could not finish this. Please contact our support team.' };
    },
  },
};

// A run starts fresh, or continues from its file: --resume <id> --approve (or --reject).
const resumeId = option('--resume');
let result;
if (resumeId) {
  // A new process: the saved text becomes a run again. The agent has to be the same one.
  const state = await RunState.fromString(agent, await load(resumeId));
  const [call] = state.getInterruptions();
  if (!args.includes('--approve') && !args.includes('--reject')) {
    console.log(`Waiting for a decision: ${call.name}(${call.arguments})`);
    console.log(`Continue with --resume ${resumeId} --approve (or --reject).`);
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
  await save(id, result.state.toString());
  console.log(`\nPaused: ${call.name}(${call.arguments}) is waiting for approval.`);
  console.log(`Saved as runs/${id}.json. Continue with --resume ${id} --approve (or --reject).`);
  process.exit();
}

console.log(`\n${result.finalOutput}`);

const { requests, inputTokens, outputTokens } = result.state.usage;
console.log(`\n${requests} requests, ${inputTokens} input tokens, ${outputTokens} output tokens`);
