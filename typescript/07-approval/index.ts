import { createInterface } from 'node:readline/promises';
import { Agent, run, type NonStreamRunOptions } from '@openai/agents';
import { instructions } from './instructions.ts';
import { model } from './setup.ts';
import { carrier, tools } from './tools.ts';

const args = process.argv.slice(2);
const option = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);

// A budget: every turn is a call to the model and costs time and money.
const maxTurns = Number(option('--max-turns') ?? 8);
carrier.down = args.includes('--carrier-down');

const question =
  args.find((arg) => !arg.startsWith('--') && arg !== option('--max-turns')) ??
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

let result = await run(agent, question, options);

// Reading runs right away. An action waits: the run comes back with an interruption, the tool
// call that needs a decision. We ask, record the answer in the state of the run and continue it.
// In this demo the person at the keyboard is the customer. Anything but "y" counts as no.
while (result.interruptions.length > 0) {
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  for (const call of result.interruptions) {
    const reply = await terminal.question(`\nRun ${call.name}(${call.arguments})? [y/N] `);
    if (reply.trim().toLowerCase() === 'y') result.state.approve(call);
    // A no is not a failure: the model reads it as the result of the call.
    else result.state.reject(call, { message: 'The customer did not approve this action.' });
  }
  terminal.close();
  result = await run(agent, result.state, options);
}

console.log(`\n${result.finalOutput}`);

const { requests, inputTokens, outputTokens } = result.state.usage;
console.log(`\n${requests} requests, ${inputTokens} input tokens, ${outputTokens} output tokens`);
