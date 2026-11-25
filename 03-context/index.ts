import { client, model, question } from '../shared/setup.ts';
import { instructions } from '../shared/instructions.ts';
import { orders, policies, shipments } from '../shared/shop.ts';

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
