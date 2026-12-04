import { createInterface } from 'node:readline/promises';
import { Agent, run, type AgentInputItem } from '@openai/agents';
import { instructions } from '../../typescript/05-sdk/instructions.ts';
import { model } from '../../typescript/05-sdk/setup.ts';
import { tools } from '../../typescript/05-sdk/tools.ts';

// The agent of chapter 5, unchanged.
const agent = new Agent({ name: 'Shop assistant', instructions, model, tools });
agent.on('agent_tool_start', (_context, tool, { toolCall }) => {
  const args = toolCall.type === 'function_call' ? toolCall.arguments : '';
  console.log(`  → ${tool.name}(${args})`);
});
agent.on('agent_tool_end', (_context, _tool, result) => console.log(`  ← ${result}`));

// Messages given on the command line are sent one after the other, so a conversation can be
// repeated. Without any, the program asks at the keyboard until an empty line.
const scripted = process.argv.slice(2);
const terminal = createInterface({ input: process.stdin, output: process.stdout });
async function nextMessage() {
  if (process.argv.length === 2) return (await terminal.question('You: ')).trim();
  const message = scripted.shift() ?? '';
  if (message) console.log(`You: ${message}`);
  return message;
}

// One run is one message from the customer. What connects the runs is this list: everything
// said so far, with the tool calls and their results.
let history: AgentInputItem[] = [];

for (let message = await nextMessage(); message; message = await nextMessage()) {
  // The new message goes to the end of the history, and the whole list is the input of the run.
  const result = await run(agent, [...history, { role: 'user', content: message }], {
    maxTurns: 8,
  });
  // The run hands the list back, longer by its own calls, results and answer.
  history = result.history;

  const { requests, inputTokens } = result.state.usage;
  console.log(`\nAssistant: ${result.finalOutput}`);
  console.log(`(${requests} requests, ${inputTokens} input tokens, ${history.length} items)\n`);
}
terminal.close();
