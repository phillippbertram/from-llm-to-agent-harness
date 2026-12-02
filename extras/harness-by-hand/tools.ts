import { findOrder, findShipment, orders } from './shop.ts';

// What the model sees (name, description, schema) and what our code accepts (parse).
export type Tool<Args = unknown> = {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  // An action changes something. A person has to say yes before it runs.
  needsApproval?: boolean;
  // Throws a message the model can act on, or returns typed arguments.
  parse(args: unknown): Args;
  // A rule of the shop, in code. Throws when the call is not allowed, before anyone is asked.
  check?(args: Args): void;
  run(args: Args): unknown;
};

// Keeps `run` typed with whatever `parse` returns.
export const defineTool = <Args>(tool: Tool<Args>) => tool as Tool;

const ids = orders.map((order) => order.id);

// Reads one string argument and says exactly what is wrong with it.
function readString(args: unknown, key: string, maxLength: number): string {
  const value = (args as Record<string, unknown> | null)?.[key];
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`"${key}" must be a non-empty string.`);
  }
  if (value.length > maxLength) {
    throw new Error(`"${key}" must be at most ${maxLength} characters.`);
  }
  return value.trim();
}

// Every tool is limited to the customer who is logged in: `shop.ts` holds Ada's orders and
// nobody else's. Whose data a tool may reach is decided here, in code, not by the model.
export const tools: Tool[] = [
  defineTool({
    name: 'getOrder',
    description: 'Returns status, items, total and (once shipped) the tracking id of one order.',
    parameters: {
      type: 'object',
      properties: { id: { type: 'string', description: 'An order id from the index.' } },
      required: ['id'],
      additionalProperties: false,
    },
    parse: (args) => ({ id: readString(args, 'id', 20) }),
    run: ({ id }) => {
      const order = findOrder(id);
      if (!order) throw new Error(`Unknown order "${id}". Use one of: ${ids.join(', ')}.`);
      return order;
    },
  }),
  defineTool({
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
    parse: (args) => ({ trackingId: readString(args, 'trackingId', 20) }),
    run: ({ trackingId }) => {
      const shipment = findShipment(trackingId);
      if (!shipment) {
        throw new Error(`Unknown tracking id "${trackingId}". Look it up with getOrder first.`);
      }
      return shipment;
    },
  }),
  defineTool({
    name: 'cancelOrder',
    description: 'Cancels one order. Only possible while its status is "processing".',
    parameters: {
      type: 'object',
      properties: { id: { type: 'string', description: 'An order id from the index.' } },
      required: ['id'],
      additionalProperties: false,
    },
    needsApproval: true,
    parse: (args) => ({ id: readString(args, 'id', 20) }),
    // The cancellation policy: only an order that is still processing can be cancelled.
    check: ({ id }) => {
      const order = findOrder(id);
      if (!order) throw new Error(`Unknown order "${id}". Use one of: ${ids.join(', ')}.`);
      if (order.status !== 'processing') {
        throw new Error(`Order ${id} has the status "${order.status}" and cannot be cancelled.`);
      }
    },
    // A demo: the cancellation is only reported, the sample data stays as it is.
    run: ({ id }) => ({ cancelled: true, id }),
  }),
];
