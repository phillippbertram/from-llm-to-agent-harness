import { createInterface } from 'node:readline/promises';
import { Agent, run, tool } from '@openai/agents';
import { z } from 'zod';
import { instructions } from '../../typescript/10-harness/instructions.ts';
import { model } from '../../typescript/10-harness/setup.ts';
import { findOrder, findShipment } from '../../typescript/10-harness/shop.ts';

// The shop assistant of chapter 10 again, this time with the OpenAI Agents SDK.
// The SDK brings the loop, the turn limit, the argument check from the schema and the pause
// before an action. The tools and the rule of the shop stay our own code.
const order = z.object({ id: z.string().describe('An order id from the index.') });
const processing = (id: string) => findOrder(id)?.status === 'processing';

const getOrder = tool({
  name: 'getOrder',
  description: 'Returns status, items, total and (once shipped) the tracking id of one order.',
  parameters: order,
  execute: ({ id }) => findOrder(id) ?? { error: `Unknown order "${id}".` },
});

const trackShipment = tool({
  name: 'trackShipment',
  description: 'Returns the last scan and the expected delivery date of one shipment.',
  parameters: z.object({ trackingId: z.string().describe('The tracking id of a shipped order.') }),
  execute: ({ trackingId }) =>
    findShipment(trackingId) ?? { error: `Unknown tracking id "${trackingId}".` },
});

const cancelOrder = tool({
  name: 'cancelOrder',
  description: 'Cancels one order. Only possible while its status is "processing".',
  parameters: order,
  // A person is only asked when the shop's rule allows the cancellation at all.
  needsApproval: async (_context, { id }) => processing(id),
  execute: ({ id }) =>
    processing(id) ? { cancelled: true, id } : { error: `Order ${id} cannot be cancelled.` },
});

const agent = new Agent({
  name: 'Shop assistant',
  instructions,
  model,
  tools: [getOrder, trackShipment, cancelOrder],
});

const question = process.argv[2] ?? 'Has my order A-1077 shipped yet? If not, please cancel it.';
let result = await run(agent, question, { maxTurns: 8 });

// An interruption is a tool call that waits for a decision, like the paused run of chapter 9.
while (result.interruptions.length > 0) {
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  for (const call of result.interruptions) {
    const reply = await terminal.question(`Run ${call.name}(${call.arguments})? [y/N] `);
    if (reply.trim().toLowerCase() === 'y') result.state.approve(call);
    else result.state.reject(call);
  }
  terminal.close();
  result = await run(agent, result.state);
}

console.log(result.finalOutput);
