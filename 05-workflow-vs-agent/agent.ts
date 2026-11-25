import type { ResponseInputItem } from 'openai/resources/responses/responses';
import { client, model } from '../shared/setup.ts';
import { instructions } from '../shared/instructions.ts';
import { orders, policies } from '../shared/shop.ts';
import { runTool, tools } from '../04-tool-loop/tools.ts';

const index = orders.map((order) => `- ${order.id}, placed on ${order.placedOn}`).join('\n');
const context = `Shop policies:\n${policies.join('\n')}\n\nOrders of the customer, Ada:\n${index}`;
const system = `${instructions}\n\n${context}`;
const MAX_TURNS = 5;

// An agent: the model decides which tools to call, how often, and when it is done.
export async function runAgent(question: string) {
  const input: ResponseInputItem[] = [{ role: 'user', content: question }];

  for (let turn = 1; turn <= MAX_TURNS; turn++) {
    const response = await client.responses.create({ model, instructions: system, input, tools });
    input.push(...(response.output as ResponseInputItem[]));

    const calls = response.output.filter((item) => item.type === 'function_call');
    if (calls.length === 0) return { answer: response.output_text, modelCalls: turn };

    for (const call of calls) {
      console.log(`turn ${turn} · model chose ${call.name}(${call.arguments})`);
      const result = runTool(call.name, JSON.parse(call.arguments));
      input.push({
        type: 'function_call_output',
        call_id: call.call_id,
        output: JSON.stringify(result),
      });
    }
  }

  throw new Error(`No answer after ${MAX_TURNS} turns.`);
}
