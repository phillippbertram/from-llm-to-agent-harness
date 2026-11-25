import { client, model } from '../shared/setup.ts';

// Level 2: text in, data out. One call, no tools, no loop.
const email =
  process.argv[2] ??
  'Hello, I ordered a grinder and some beans last week and the parcel still has not arrived. Can you tell me where it is? Thanks, Ada';

const nullableText = { type: ['string', 'null'] };

const response = await client.responses.create({
  model,
  instructions:
    'Turn the customer email into a support ticket. Use null for anything it does not say.',
  input: email,
  text: {
    format: {
      type: 'json_schema',
      name: 'support_ticket',
      // Strict mode makes the answer follow the schema: every field present, nothing extra.
      strict: true,
      schema: {
        type: 'object',
        properties: {
          customer: nullableText,
          orderId: nullableText,
          category: { type: 'string', enum: ['delivery', 'cancellation', 'return', 'other'] },
          summary: { type: 'string' },
        },
        required: ['customer', 'orderId', 'category', 'summary'],
        additionalProperties: false,
      },
    },
  },
});

// The shape is guaranteed, so parsing is safe. Whether the content is right is a separate question.
const ticket = JSON.parse(response.output_text);
console.log(ticket);
