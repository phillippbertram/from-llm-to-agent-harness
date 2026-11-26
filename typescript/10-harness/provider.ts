import type { FunctionTool, ResponseInputItem } from 'openai/resources/responses/responses';
import { client, model } from './setup.ts';
import type { Item, Model } from './harness.ts';

// The real model: translates the harness history into the Responses API format, and back.
export const openaiModel: Model = async (instructions, history, tools) => {
  const response = await client.responses.create({
    model,
    instructions,
    input: history.flatMap(toInput),
    tools: tools.map((tool): FunctionTool => ({
      type: 'function',
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters,
      strict: true,
    })),
  });
  const calls = response.output.flatMap((item) =>
    item.type === 'function_call'
      ? [{ id: item.call_id, name: item.name, arguments: item.arguments }]
      : [],
  );
  return { text: response.output_text, calls, tokens: response.usage?.total_tokens };
};

function toInput(item: Item): ResponseInputItem[] {
  if (item.type === 'user') return [{ role: 'user', content: item.text }];
  if (item.type === 'result') {
    return [{ type: 'function_call_output', call_id: item.callId, output: item.output }];
  }
  const calls = item.calls.map((call): ResponseInputItem => ({
    type: 'function_call',
    call_id: call.id,
    name: call.name,
    arguments: call.arguments,
  }));
  return item.text ? [{ role: 'assistant', content: item.text }, ...calls] : calls;
}
