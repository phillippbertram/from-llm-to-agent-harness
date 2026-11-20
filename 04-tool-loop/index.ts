import type { ResponseInputItem } from 'openai/resources/responses/responses';
import { client, model, question } from '../shared/setup.ts';
import { instructions } from '../shared/instructions.ts';
import { projects } from '../shared/portfolio.ts';
import { runTool, tools } from './tools.ts';

// Only an index goes into the context. Details come through a tool.
const index = projects.map((p) => `- ${p.id}: ${p.title}`).join('\n');
const system = `${instructions}\n\nProjects:\n${index}`;
const MAX_TURNS = 5;

const input: ResponseInputItem[] = [{ role: 'user', content: question }];

for (let turn = 1; ; turn++) {
  if (turn > MAX_TURNS) throw new Error(`No answer after ${MAX_TURNS} turns.`);

  const response = await client.responses.create({ model, instructions: system, input, tools });
  // The model's output becomes part of the next input, so the context grows each turn.
  input.push(...(response.output as ResponseInputItem[]));

  const calls = response.output.filter((item) => item.type === 'function_call');
  if (calls.length === 0) {
    console.log(`\n${response.output_text}`);
    break;
  }

  for (const call of calls) {
    console.log(`turn ${turn} → ${call.name}(${call.arguments})`);
    const result = runTool(call.name, JSON.parse(call.arguments));
    input.push({
      type: 'function_call_output',
      call_id: call.call_id,
      output: JSON.stringify(result),
    });
  }
}
