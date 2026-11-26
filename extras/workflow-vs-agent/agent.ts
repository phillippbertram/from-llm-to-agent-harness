import type { FunctionTool, ResponseInputItem } from 'openai/resources/responses/responses';
import { client, model } from '../../typescript/04-loop/setup.ts';
import { instructions } from '../../typescript/04-loop/instructions.ts';
import { tools } from '../../typescript/04-loop/tools.ts';

const definitions = tools.map((tool): FunctionTool => ({
  type: 'function',
  name: tool.name,
  description: tool.description,
  parameters: tool.parameters,
  strict: true,
}));
const MAX_TURNS = 8;

// The loop from chapter 4 as a function: the model decides which tools to call and when it is done.
export async function runAgent(question: string) {
  const input: ResponseInputItem[] = [{ role: 'user', content: question }];

  for (let turn = 1; turn <= MAX_TURNS; turn++) {
    const response = await client.responses.create({
      model,
      instructions,
      input,
      tools: definitions,
    });
    input.push(...(response.output as ResponseInputItem[]));

    const calls = response.output.filter((item) => item.type === 'function_call');
    if (calls.length === 0) return { answer: response.output_text, modelCalls: turn };

    for (const call of calls) {
      console.log(`turn ${turn} · model chose ${call.name}(${call.arguments})`);
      const tool = tools.find((t) => t.name === call.name);
      const result = tool
        ? tool.run(JSON.parse(call.arguments))
        : { error: `Unknown tool: ${call.name}` };
      input.push({
        type: 'function_call_output',
        call_id: call.call_id,
        output: JSON.stringify(result),
      });
    }
  }

  throw new Error(`No answer after ${MAX_TURNS} turns.`);
}
