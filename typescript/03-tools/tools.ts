import { findOrder, findShipment } from './shop.ts';

// A tool is a function plus what the model needs to ask for it:
// a name, a description and a JSON schema for the arguments.
export type Tool = {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  run(args: Record<string, string>): unknown;
};

// Every tool is limited to the customer who is logged in: `shop.ts` holds Ada's orders and
// nobody else's. Whose data a tool may reach is decided here, in code, not by the model.
export const tools: Tool[] = [
  {
    name: 'getOrder',
    description: 'Returns status, items, total and (once shipped) the tracking id of one order.',
    parameters: {
      type: 'object',
      properties: { id: { type: 'string', description: 'An order id from the index.' } },
      required: ['id'],
      additionalProperties: false,
    },
    run: ({ id }) => findOrder(id) ?? { error: `Unknown order: ${id}` },
  },
  {
    name: 'trackShipment',
    description: 'Returns the last scan and the expected delivery date of one shipment.',
    parameters: {
      type: 'object',
      properties: {
        trackingId: { type: 'string', description: 'The tracking id of a shipped order.' },
      },
      required: ['trackingId'],
      additionalProperties: false,
    },
    run: ({ trackingId }) =>
      findShipment(trackingId) ?? { error: `Unknown tracking id: ${trackingId}` },
  },
];
