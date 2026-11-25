import type { FunctionTool } from 'openai/resources/responses/responses';
import { findOrder, orders } from '../shared/shop.ts';

type Args = Record<string, string>;

type Tool = {
  definition: FunctionTool;
  // Actions change something outside the conversation. Our code makes them wait for a person.
  action: boolean;
  run: (args: Args) => unknown;
};

// Both tools take the id of one of Ada's orders.
const parameters = {
  type: 'object',
  properties: { id: { type: 'string', enum: orders.map((order) => order.id) } },
  required: ['id'],
  additionalProperties: false,
};

export const tools: Record<string, Tool> = {
  getOrder: {
    action: false,
    definition: {
      type: 'function',
      name: 'getOrder',
      description: 'Returns status, items, total and (once shipped) the tracking id of one order.',
      parameters,
      strict: true,
    },
    run: ({ id }) => findOrder(id) ?? { error: `Unknown order: ${id}` },
  },
  cancelOrder: {
    action: true,
    definition: {
      type: 'function',
      name: 'cancelOrder',
      description: 'Cancels one order. Only possible while its status is "processing".',
      parameters,
      strict: true,
    },
    // This demo only prints the cancellation. A real tool would change the order in the shop system.
    run: ({ id }) => {
      const order = findOrder(id);
      if (!order) return { error: `Unknown order: ${id}` };
      // The policy is a rule in code too. A yes from a person does not cancel a shipped order.
      if (order.status !== 'processing') {
        return { error: `Order ${id} has the status "${order.status}" and cannot be cancelled.` };
      }
      console.log(`\n✓ Order ${id} cancelled`);
      return { cancelled: true };
    },
  },
};

export const definitions = Object.values(tools).map((tool) => tool.definition);
