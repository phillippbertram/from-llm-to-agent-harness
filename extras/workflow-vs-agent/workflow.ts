import type { ResponseFormatTextJSONSchemaConfig } from 'openai/resources/responses/responses';
import { client, model } from '../../typescript/04-loop/setup.ts';
import { instructions } from '../../typescript/04-loop/instructions.ts';
import { findOrder, findShipment } from '../../typescript/04-loop/shop.ts';

// Step 1 has to return data our code can use, not prose, so the answer follows a schema.
const reference: ResponseFormatTextJSONSchemaConfig = {
  type: 'json_schema',
  name: 'order_reference',
  strict: true,
  schema: {
    type: 'object',
    properties: { orderId: { type: ['string', 'null'] } },
    required: ['orderId'],
    additionalProperties: false,
  },
};

// A fixed workflow: our code decides which steps run and in which order. The model fills in two.
export async function runWorkflow(question: string) {
  // Step 1, model: which order is the question about?
  const extracted = await client.responses.create({
    model,
    instructions: 'Extract the order id from the message. Use null if it does not name one.',
    input: question,
    text: { format: reference },
  });
  const { orderId } = JSON.parse(extracted.output_text) as { orderId: string | null };
  console.log(`step 1 · model extracted ${JSON.stringify(orderId)}`);

  // Step 2, code: look up the order. The same lookup the getOrder tool does.
  const order = findOrder(orderId ?? '');
  console.log(`step 2 · code looked up the order: ${order?.status ?? 'not found'}`);

  // Step 3, code: track the shipment, but only if the order has shipped.
  const shipment = order?.status === 'shipped' ? findShipment(order.trackingId ?? '') : undefined;
  console.log(`step 3 · code ${shipment ? 'tracked the shipment' : 'skipped the tracking'}`);

  // Step 4, model: write the answer from exactly these facts. The policies are in the instructions.
  const facts = { order: order ?? 'not found', shipment: shipment ?? 'not tracked' };
  const answer = await client.responses.create({
    model,
    instructions: `${instructions}\n\nAnswer only from these facts:\n${JSON.stringify(facts)}`,
    input: question,
  });
  console.log('step 4 · model wrote the answer');

  return { answer: answer.output_text, modelCalls: 2 };
}
