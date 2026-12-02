import { orders, policies } from './shop.ts';

// Role, tone and limits. The model reads this before every question.
const role = `
You are the assistant of a small online shop that sells coffee.
You answer questions from its customers.
Answer in two or three sentences, in the language of the question.
If you do not know something, say so and offer to pass the question on to the support team.
`.trim();

// Short and needed for almost every question, so it stays in the request:
// the policies and a list of the customer's order ids. Details come through tools.
const index = orders.map((order) => `- ${order.id}, placed on ${order.placedOn}`).join('\n');

export const instructions = `${role}

Shop policies:
${policies.join('\n')}

Orders of the customer, Ada:
${index}`;
