import { fileURLToPath } from 'node:url';
import {
  createMCPToolStaticFilter,
  MCPServerStdio,
  ModelBehaviorError,
  tool,
  type MCPServer,
} from '@openai/agents';
import { z } from 'zod';

// The shop's tools live in a server of their own (server.ts). This program starts it as a
// child process and talks to it over stdin and stdout: one server per signed-in customer.
type ShopOptions = {
  customerId?: string;
  carrierDown?: boolean;
  noPermissions?: boolean;
  poisonedScan?: boolean;
};

export async function openShop(options: ShopOptions = {}) {
  const { customerId, carrierDown, noPermissions, poisonedScan } = options;
  const server = fileURLToPath(new URL('./server.ts', import.meta.url));
  const shop = new MCPServerStdio({
    name: 'coffee-shop',
    command: process.execPath,
    args: [
      server,
      ...(carrierDown ? ['--carrier-down'] : []),
      ...(noPermissions ? ['--no-permissions'] : []),
      ...(poisonedScan ? ['--poisoned-scan'] : []),
    ],
    // Whose orders the server may show. It comes from the session, next to the model, never
    // through it. The child process gets this and a few safe variables, not the API key.
    env: customerId ? { SHOP_CUSTOMER: customerId } : {},
    // Least privilege: the model gets the two lookups straight from the server, nothing else.
    toolFilter: createMCPToolStaticFilter({ allowed: ['getOrder', 'trackShipment'] }),
    // One slow service must not hold the whole run.
    clientSessionTimeoutSeconds: 5,
  });
  await shop.connect();
  return shop;
}

// Calls a tool of the server from our own code. Its answer is JSON as text.
async function ask(shop: MCPServer, name: string, args: Record<string, unknown>) {
  const [content] = await shop.callTool(name, args);
  return content?.type === 'text' ? JSON.parse(String(content.text)) : {};
}

// What the model is told when a call fails before or inside `execute`. Without this function
// the SDK sends "An error occurred while running the tool.", which does not say what to
// change.
function failure(_context: unknown, error: unknown) {
  // The model sent arguments that do not fit the schema: `execute` never ran.
  if (error instanceof ModelBehaviorError) {
    return 'The arguments do not match the schema of this tool. Check their names and types.';
  }
  // The raw error stays in our log: an internal address is nothing the model, or Ada, should read.
  console.error(`  ! ${error instanceof Error ? error.message : error}`);
  return 'The service behind this tool does not answer right now. Do not call it again. Tell the customer what you could not look up and offer to pass the question on to the support team.';
}

// The action stays a tool of this program. The question to the customer belongs to the program
// that talks to her, and whether to ask depends on the order: the SDK's own approval setting
// for tools of an MCP server (`mcpConfig.toolNeedsApproval`) sees the tool, not its arguments.
// The cancellation itself, with the shop's rule, runs in the server.
export const cancelOrder = (shop: MCPServer) =>
  tool({
    name: 'cancelOrder',
    description: 'Cancels one order. Only possible while its status is "processing".',
    parameters: z.object({ id: z.string().describe('An order id from the index.') }),
    // An action changes something, so a person has to say yes before it runs. Nobody is asked
    // about a cancellation that is not allowed anyway.
    needsApproval: async (_context, { id }) =>
      (await ask(shop, 'getOrder', { id })).status === 'processing',
    // The server checks its rule again when the call arrives, for this client and every other.
    execute: ({ id }) => ask(shop, 'cancelOrder', { id }),
    errorFunction: failure,
  });
