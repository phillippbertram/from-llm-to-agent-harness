import { McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { z } from 'zod';
import { findOrder, findShipment, orders } from './shop.ts';

// The shop's tools as an MCP server. Any program that speaks the protocol can list them and
// call them: the assistant of this chapter, a support desk, a coding assistant.
// This server talks over stdin and stdout, so a client starts it as a child process.
//
// It serves the customer who is logged in: `shop.ts` holds Ada's orders and nobody else's.
// A real server would learn from the connection whose orders it may show.
const ids = orders.map((order) => order.id);
const unknown = (id: string) => ({
  error: `Unknown order "${id}". Use one of: ${ids.join(', ')}.`,
});

// The carrier is a service of its own, and services fail. `--carrier-down` takes it down.
const carrierDown = process.argv.includes('--carrier-down');

// A tool answers with text. Ours is JSON, as in the chapters before.
const reply = (value: unknown) => ({
  content: [{ type: 'text' as const, text: JSON.stringify(value) }],
});

serveStdio(() => {
  const server = new McpServer({ name: 'coffee-shop', version: '1.0.0' });

  // A tool has the three parts of chapter 3: a name, a description and a schema.
  server.registerTool(
    'getOrder',
    {
      description: 'Returns status, items, total and (once shipped) the tracking id of one order.',
      inputSchema: z.object({ id: z.string().describe('An order id from the index.') }),
    },
    async ({ id }) => reply(findOrder(id) ?? unknown(id)),
  );

  server.registerTool(
    'trackShipment',
    {
      description: 'Returns the last scan and the expected delivery date of one shipment.',
      inputSchema: z.object({
        trackingId: z.string().describe('The tracking id of a shipped order.'),
      }),
    },
    async ({ trackingId }) => {
      if (carrierDown) {
        // The raw error stays in the server's log. What a client gets is written for a model.
        console.error('  ! connect ECONNREFUSED 10.0.3.17:8443');
        return reply({
          error:
            'The carrier does not answer right now. Do not call this tool again. Tell the customer what you could not look up and offer to pass the question on to the support team.',
        });
      }
      return reply(
        findShipment(trackingId) ?? {
          error: `Unknown tracking id "${trackingId}". Look it up with getOrder first.`,
        },
      );
    },
  );

  server.registerTool(
    'cancelOrder',
    {
      description: 'Cancels one order. Only possible while its status is "processing".',
      inputSchema: z.object({ id: z.string().describe('An order id from the index.') }),
    },
    // The cancellation policy, in code. It moved here with the tool, so it holds for every
    // client of this server.
    async ({ id }) => {
      const order = findOrder(id);
      if (!order) return reply(unknown(id));
      if (order.status !== 'processing') {
        return reply({
          error: `Order ${id} has the status "${order.status}" and cannot be cancelled.`,
        });
      }
      // A demo: the cancellation is only reported, the sample data stays as it is.
      return reply({ cancelled: true, id });
    },
  );

  return server;
});
