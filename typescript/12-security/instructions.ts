import type { Session } from './session.ts';
import { ordersOf, policies } from './shop.ts';

// Role, tone and limits. The model reads this before every question.
const role = `
You are the assistant of a small online shop that sells coffee.
You answer questions from its customers.
Answer in two or three sentences, in the language of the question.
If you do not know something, say so and offer to pass the question on to the support team.
`.trim();

// Short and needed for almost every question, so it stays in the request:
// the policies and a list of the customer's order ids. Details come through tools.
// Which customer that is comes from the session, not from the conversation.
export function instructionsFor(session: Session | undefined) {
  if (!session?.customerId) throw new Error('A run needs the signed-in customer as its context.');
  const index = ordersOf(session.customerId)
    .map((order) => `- ${order.id}, placed on ${order.placedOn}`)
    .join('\n');
  return `${role}

Shop policies:
${policies.join('\n')}

Orders of the customer, ${session.name}:
${index}`;
}
