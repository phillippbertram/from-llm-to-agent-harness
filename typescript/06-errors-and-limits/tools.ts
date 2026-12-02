import { ModelBehaviorError, tool } from '@openai/agents';
import { z } from 'zod';
import { findOrder, findShipment, orders } from './shop.ts';

const ids = orders.map((order) => order.id);

// The carrier is a service of its own, and services fail. `--carrier-down` takes it down.
export const carrier = { down: false };

function askCarrier(trackingId: string) {
  if (carrier.down) throw new Error('connect ECONNREFUSED 10.0.3.17:8443');
  return findShipment(trackingId);
}

// What the model is told when a call fails before or inside `execute`. Without this function
// the SDK sends "An error occurred while running the tool. Please try again.", which does not
// say what to change.
function failure(_context: unknown, error: unknown) {
  // The model sent arguments that do not fit the schema: `execute` never ran.
  if (error instanceof ModelBehaviorError) {
    return 'The arguments do not match the schema of this tool. Check their names and types.';
  }
  // The raw error stays in our log: an internal address is nothing the model, or Ada, should read.
  console.error(`  ! ${error instanceof Error ? error.message : error}`);
  return 'The service behind this tool does not answer right now. Do not call it again. Tell the customer what you could not look up and offer to pass the question on to the support team.';
}

// Every tool is limited to the customer who is logged in: `shop.ts` holds Ada's orders and
// nobody else's. Whose data a tool may reach is decided here, in code, not by the model.
const getOrder = tool({
  name: 'getOrder',
  description: 'Returns status, items, total and (once shipped) the tracking id of one order.',
  parameters: z.object({ id: z.string().describe('An order id from the index.') }),
  // An order that does not exist is a result like any other. A good error says what was wrong
  // and what to send instead.
  execute: ({ id }) =>
    findOrder(id) ?? { error: `Unknown order "${id}". Use one of: ${ids.join(', ')}.` },
  errorFunction: failure,
});

const trackShipment = tool({
  name: 'trackShipment',
  description: 'Returns the last scan and the expected delivery date of one shipment.',
  parameters: z.object({ trackingId: z.string().describe('The tracking id of a shipped order.') }),
  execute: ({ trackingId }) =>
    askCarrier(trackingId) ?? {
      error: `Unknown tracking id "${trackingId}". Look it up with getOrder first.`,
    },
  errorFunction: failure,
  // One slow service must not hold the whole run. A call that takes longer comes back as an error.
  timeoutMs: 5_000,
});

export const tools = [getOrder, trackShipment];
