import { findOrder, orders } from '../shared/shop.ts';

// What the model sees (name, description, schema) and what our code accepts (parse).
export type Tool<Args = unknown> = {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  // Actions that leave the system wait for a person to say yes.
  needsApproval?: boolean;
  // Throws a message the model can act on, or returns typed arguments.
  parse(args: unknown): Args;
  run(args: Args): unknown;
};

// Keeps `run` typed with whatever `parse` returns.
export const defineTool = <Args>(tool: Tool<Args>) => tool;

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
    name: 'cancelOrder',
    description: 'Cancels one order. Only possible while its status is "processing".',
    parameters: {
      type: 'object',
      properties: { id: { type: 'string', description: 'An order id from the index.' } },
      required: ['id'],
      additionalProperties: false,
    },
    needsApproval: true,
    // The policy is checked here, before anyone is asked: only a processing order can be cancelled.
    parse: (args) => {
      const id = readString(args, 'id', 20);
      const order = findOrder(id);
      if (!order) throw new Error(`Unknown order "${id}". Use one of: ${ids.join(', ')}.`);
      if (order.status !== 'processing') {
        throw new Error(`Order ${id} has the status "${order.status}" and cannot be cancelled.`);
      }
      return { id };
    },
    // A demo: the cancellation is printed, the order itself is not changed.
    run: ({ id }) => {
      console.log(`\n✓ Order ${id} cancelled\n`);
      return { cancelled: true };
    },
  }),
];
