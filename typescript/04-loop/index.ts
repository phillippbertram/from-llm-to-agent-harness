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

// The cap on turns. `MAX_TURNS=2 pnpm ch04` lowers it, to see a run reach it.
const MAX_TURNS = Number(process.env.MAX_TURNS) || 8;
const input: ResponseInputItem[] = [{ role: 'user', content: question }];

// The round trip from chapter 3, repeated until the model answers instead of asking for a tool.
for (let turn = 1; ; turn++) {
  if (turn > MAX_TURNS) throw new Error(`No answer after ${MAX_TURNS} turns.`);

  const response = await client.responses.create({
    model,
    instructions,
    input,
    tools: definitions,
  });
  // The model's output becomes part of the next input, so the context grows with every turn.
  input.push(...(response.output as ResponseInputItem[]));
  console.log(`turn ${turn} (${response.usage?.input_tokens} input tokens)`);

  const calls = response.output.filter((item) => item.type === 'function_call');
  if (calls.length === 0) {
    console.log(`\n${response.output_text}`);
    break;
  }

  for (const call of calls) {
    const tool = tools.find((t) => t.name === call.name);
    const result = tool
      ? tool.run(JSON.parse(call.arguments))
      : { error: `Unknown tool: ${call.name}` };
    console.log(`  → ${call.name}(${call.arguments})`);
    console.log(`  ← ${JSON.stringify(result)}`);
    input.push({
      type: 'function_call_output',
      call_id: call.call_id,
      output: JSON.stringify(result),
    });
  }
}
