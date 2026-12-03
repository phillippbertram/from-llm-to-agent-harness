import type { FunctionTool, ResponseInputItem } from 'openai/resources/responses/responses';
import { client, model } from './setup.ts';
import { instructions } from './instructions.ts';
import { tools } from './tools.ts';

const question =
  process.argv[2] ??
  'My order A-1042 has not arrived yet. Where is it, and when should I expect it?';

// What the model is told about each tool. The function itself stays with us.
const definitions = tools.map((tool): FunctionTool => ({
  type: 'function',
  name: tool.name,
  description: tool.description,
  parameters: tool.parameters,
  strict: true,
}));

const input: ResponseInputItem[] = [{ role: 'user', content: question }];

// Request 1: the model answers, or it asks for a tool.
const first = await client.responses.create({ model, instructions, input, tools: definitions });
console.log(`request 1 (${first.usage?.input_tokens} input tokens)`);
// SHOW_OUTPUT=1 prints the items that came back, word for word.
if (process.env.SHOW_OUTPUT) console.log(JSON.stringify(first.output, null, 2));
const calls = first.output.filter((item) => item.type === 'function_call');
if (calls.length === 0) {
  console.log(first.output_text);
  process.exit();
}

// The model only asked. Running the tool is up to our code.
input.push(...(first.output as ResponseInputItem[]));
for (const call of calls) {
  const tool = tools.find((t) => t.name === call.name);
  const result = tool
    ? tool.run(JSON.parse(call.arguments))
    : { error: `Unknown tool: ${call.name}` };
  console.log(`→ ${call.name}(${call.arguments})`);
  console.log(`← ${JSON.stringify(result)}`);
  input.push({
    type: 'function_call_output',
    call_id: call.call_id,
    output: JSON.stringify(result),
  });
}

// Request 2: the same conversation, now with the result in it.
const second = await client.responses.create({ model, instructions, input, tools: definitions });
console.log(`request 2 (${second.usage?.input_tokens} input tokens)`);
const open = second.output.filter((item) => item.type === 'function_call');
if (open.length === 0) {
  console.log(`\n${second.output_text}`);
} else {
  // This program makes exactly two requests, so nobody runs these.
  for (const call of open) {
    console.log(`\nThe model asks for another tool: ${call.name}(${call.arguments})`);
  }
}
