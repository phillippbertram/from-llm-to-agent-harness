import { Agent, run } from '@openai/agents';
import { instructions } from './instructions.ts';
import { model } from './setup.ts';
import { tools } from './tools.ts';

const question =
  process.argv[2] ??
  'My order A-1042 has not arrived yet. Where is it, and when should I expect it?';

// An agent is what chapter 4 sent with every request: instructions, a model and tools.
const agent = new Agent({ name: 'Shop assistant', instructions, model, tools });

// The SDK runs the loop without printing anything. Two hooks show what chapter 4 printed:
// every tool call and its result.
agent.on('agent_tool_start', (_context, tool, { toolCall }) => {
  const args = toolCall.type === 'function_call' ? toolCall.arguments : '';
  console.log(`  → ${tool.name}(${args})`);
});
agent.on('agent_tool_end', (_context, _tool, result) => console.log(`  ← ${result}`));

// The loop of chapter 4: call the model, run the tools it asks for, send the results back,
// until it answers or the turns are used up.
const result = await run(agent, question, { maxTurns: 8 });

console.log(`\n${result.finalOutput}`);

const { requests, inputTokens, outputTokens } = result.state.usage;
console.log(`\n${requests} requests, ${inputTokens} input tokens, ${outputTokens} output tokens`);
