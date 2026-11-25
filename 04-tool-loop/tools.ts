import type { FunctionTool } from 'openai/resources/responses/responses';
import { findOrder, findShipment, orders } from '../shared/shop.ts';

const ids = orders.map((order) => order.id);

export const tools: FunctionTool[] = [
  {
    type: 'function',
    name: 'getOrder',
    description: 'Returns status, items, total and (once shipped) the tracking id of one order.',
    parameters: {
      type: 'object',
      properties: { id: { type: 'string', enum: ids } },
      required: ['id'],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    type: 'function',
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
    strict: true,
  },
];

// The model only asks for a tool. Running it is up to our code.
export function runTool(name: string, args: { id?: string; trackingId?: string }) {
  if (name === 'getOrder') {
    return findOrder(args.id ?? '') ?? { error: `Unknown order: ${args.id}` };
  }
  if (name === 'trackShipment') {
    const shipment = findShipment(args.trackingId ?? '');
    return shipment ?? { error: `Unknown tracking id: ${args.trackingId}` };
  }
  return { error: `Unknown tool: ${name}` };
}
