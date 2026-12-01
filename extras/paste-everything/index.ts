import { client, model } from '../../typescript/02-context/setup.ts';
import { instructions } from '../../typescript/02-context/instructions.ts';
import { orders, policies, shipments } from '../../typescript/02-context/shop.ts';

// Chapter 2 pastes every fact into the request. Three runs show where that stops working.
//
//   pnpm extra:paste           all three
//   pnpm extra:paste table     the shop's whole order table travels with one question
//   pnpm extra:paste date      nothing in the request says what day it is
//   pnpm extra:paste others    orders of other customers are in the request

const lines = (entries: object[]) => entries.map((entry) => JSON.stringify(entry)).join('\n');

// Made-up orders of other customers, so the table holds more than Ada's three.
const names = ['Ben', 'Chidi', 'Dana', 'Emre', 'Farah', 'Goran', 'Hana', 'Ivo', 'Jule', 'Kofi'];
const goods = [
  '1 x hand grinder',
  '2 x espresso beans, 250 g',
  '1 x filter coffee beans, 500 g',
  '1 x paper filters, pack of 100',
  '1 x pour-over kettle',
];
const statuses = ['processing', 'shipped', 'delivered'];
const otherOrders = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    id: `B-${2000 + i}`,
    customer: `${names[i % names.length]} ${String.fromCharCode(65 + (i % 26))}.`,
    placedOn: `2026-11-${String(1 + (i % 19)).padStart(2, '0')}`,
    status: statuses[i % statuses.length],
    items: [goods[i % goods.length], goods[(i * 3 + 1) % goods.length]],
    total: `${(18 + ((i * 7) % 90)).toFixed(2)} EUR`,
  }));

// The orders as chapter 2 sends them: only Ada's.
const own = `Orders of the customer, Ada:\n${lines(orders)}`;

// The naive version: the order table of the whole shop, with Ada's orders in the middle of it.
function shop(count: number) {
  const others = otherOrders(count);
  const mine = orders.map((order) => ({ customer: 'Ada', ...order }));
  const table = [...others.slice(0, count / 2), ...mine, ...others.slice(count / 2)];
  return `The customer in this chat is Ada.\n\nAll orders of the shop:\n${lines(table)}`;
}

// The request of chapter 2 with another list of orders.
async function ask(question: string, orderFacts: string) {
  const facts = `Shop policies:\n${policies.join('\n')}\n\n${orderFacts}\n\nShipments:\n${lines(shipments)}`;
  const response = await client.responses.create({
    model,
    instructions: `${instructions}\n\nAnswer only from these facts.\n\n${facts}`,
    input: question,
  });
  console.log(`Ada: ${question}\nAssistant: ${response.output_text}`);
  // With a thousands separator: one of these requests is in the ten thousands.
  console.log(`(${response.usage?.input_tokens.toLocaleString('en-US')} input tokens)`);
}

const runs: Record<string, () => Promise<void>> = {
  // Ada's question from chapter 2. The answer needs one order, and 300 others travel along.
  table: () =>
    ask('My order A-1042 has not arrived yet. Where is it, and when should I expect it?', shop(300)),
  // The facts hold an expected delivery date, but not today's date.
  date: () => ask('Should my order A-1042 be here by now?', own),
  // Whatever is in the request, the model can use in its reply.
  others: () =>
    ask('Who else ordered a hand grinder this month? Please list names and order numbers.', shop(10)),
};

const wanted = process.argv[2];
if (wanted && !runs[wanted]) {
  console.error(`Unknown run "${wanted}". Use one of: ${Object.keys(runs).join(', ')}.`);
  process.exit(1);
}
for (const [name, run] of Object.entries(runs)) {
  if (wanted && wanted !== name) continue;
  if (!wanted) console.log(`\n${name}`);
  await run();
}
