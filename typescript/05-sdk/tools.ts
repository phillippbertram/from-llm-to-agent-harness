import { tool } from '@openai/agents';
import { z } from 'zod';
import { findOrder, findShipment } from './shop.ts';

// A tool is still a function plus what the model needs to ask for it: a name, a description
// and a schema for the arguments. The schema is now a zod definition. The SDK derives the JSON
// schema of chapter 3 from it and checks the arguments against it before `execute` runs.
//
// Every tool is limited to the customer who is logged in: `shop.ts` holds Ada's orders and
// nobody else's. Whose data a tool may reach is decided here, in code, not by the model.
const getOrder = tool({
  name: 'getOrder',
  description: 'Returns status, items, total and (once shipped) the tracking id of one order.',
  parameters: z.object({ id: z.string().describe('An order id from the index.') }),
  execute: ({ id }) => findOrder(id) ?? { error: `Unknown order: ${id}` },
});

const trackShipment = tool({
  name: 'trackShipment',
  description: 'Returns the last scan and the expected delivery date of one shipment.',
  parameters: z.object({ trackingId: z.string().describe('The tracking id of a shipped order.') }),
  execute: ({ trackingId }) =>
    findShipment(trackingId) ?? { error: `Unknown tracking id: ${trackingId}` },
});

export const tools = [getOrder, trackShipment];
