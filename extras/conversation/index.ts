import type { ResponseInputItem } from 'openai/resources/responses/responses';
import { client, model } from '../../typescript/02-context/setup.ts';
import { instructions } from '../../typescript/02-context/instructions.ts';
import { orders, policies, shipments } from '../../typescript/02-context/shop.ts';

// The same facts as in chapter 2.
const facts = `
Shop policies:
${policies.join('\n')}

Orders of the customer, Ada:
${orders.map((order) => JSON.stringify(order)).join('\n')}

Shipments:
${shipments.map((shipment) => JSON.stringify(shipment)).join('\n')}
`.trim();
const system = `${instructions}\n\nAnswer only from these facts.\n\n${facts}`;

const ask = (input: string | ResponseInputItem[]) =>
  client.responses.create({ model, instructions: system, input });

// A conversation is a list of messages, each with a role.
const messages: ResponseInputItem[] = [
  { role: 'user', content: 'My order A-1042 has not arrived yet. Where is it?' },
];
const first = await ask(messages);
console.log(`Assistant: ${first.output_text}\n(${first.usage?.input_tokens} input tokens)\n`);

// The model keeps nothing between two requests. A chat only continues because the application
// sends everything said so far along again: the question, the answer and the new message.
messages.push({ role: 'assistant', content: first.output_text });
messages.push({ role: 'user', content: 'And when should it arrive?' });
const second = await ask(messages);
console.log(
  `With the history: ${second.output_text}\n(${second.usage?.input_tokens} input tokens)\n`,
);

// The same follow-up on its own. Without the history, "it" refers to nothing.
const alone = await ask('And when should it arrive?');
console.log(
  `Without the history: ${alone.output_text}\n(${alone.usage?.input_tokens} input tokens)`,
);
