import { client, model } from './setup.ts';
import { instructions } from './instructions.ts';
import { orders, policies, shipments } from './shop.ts';

const question =
  process.argv[2] ??
  'My order A-1042 has not arrived yet. Where is it, and when should I expect it?';

// Everything the model may use goes into the request, as plain text.
const facts = `
Shop policies:
${policies.join('\n')}

Orders of the customer, Ada:
${orders.map((order) => JSON.stringify(order)).join('\n')}

Shipments:
${shipments.map((shipment) => JSON.stringify(shipment)).join('\n')}
`.trim();

const response = await client.responses.create({
  model,
  instructions: `${instructions}\n\nAnswer only from these facts.\n\n${facts}`,
  input: question,
});

console.log(response.output_text);

// All of the facts travel with every question, and the model counts them as input tokens.
const { input_tokens, output_tokens, output_tokens_details } = response.usage ?? {};
const reasoning = `${output_tokens_details?.reasoning_tokens ?? 0} of them reasoning`;
console.log(`\n(${input_tokens} input tokens, ${output_tokens} output tokens, ${reasoning})`);
