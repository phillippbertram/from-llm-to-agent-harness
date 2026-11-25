import { createInterface } from 'node:readline/promises';
import type { ResponseInputItem } from 'openai/resources/responses/responses';
import { client, model } from '../shared/setup.ts';
import { instructions } from '../shared/instructions.ts';
import { orders, policies } from '../shared/shop.ts';
import { definitions, tools } from './tools.ts';

const question = process.argv[2] ?? 'Please cancel my order A-1077.';

const index = orders.map((order) => `- ${order.id}, placed on ${order.placedOn}`).join('\n');
const context = `Shop policies:\n${policies.join('\n')}\n\nOrders of the customer, Ada:\n${index}`;
const system = `${instructions}\n\n${context}`;
const MAX_TURNS = 5;
const terminal = createInterface({ input: process.stdin, output: process.stdout });

// The person at the keyboard decides. Anything but "y" counts as no.
async function approve(call: string) {
  const answer = await terminal.question(`\nRun ${call}? [y/N] `);
  return answer.trim().toLowerCase() === 'y';
}

const input: ResponseInputItem[] = [{ role: 'user', content: question }];

for (let turn = 1; ; turn++) {
  if (turn > MAX_TURNS) throw new Error(`No answer after ${MAX_TURNS} turns.`);

  const response = await client.responses.create({
    model,
    instructions: system,
    input,
    tools: definitions,
  });
  input.push(...(response.output as ResponseInputItem[]));

  const calls = response.output.filter((item) => item.type === 'function_call');
  if (calls.length === 0) {
    console.log(`\n${response.output_text}`);
    break;
  }

  for (const call of calls) {
    const tool = tools[call.name];
    if (!tool) throw new Error(`Unknown tool: ${call.name}`);

    // Reading runs right away. An action waits until a person has seen the exact arguments.
    const approved = !tool.action || (await approve(`${call.name}(${call.arguments})`));
    const result = approved
      ? tool.run(JSON.parse(call.arguments))
      : { declined: true, note: 'The user did not approve this. Ask what to change.' };

    input.push({
      type: 'function_call_output',
      call_id: call.call_id,
      output: JSON.stringify(result),
    });
  }
}

terminal.close();
