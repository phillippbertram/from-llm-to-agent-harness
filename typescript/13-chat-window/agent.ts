import { Agent, type MCPServer, type Model, type NonStreamRunOptions } from '@openai/agents';
import { instructionsFor } from './instructions.ts';
import type { Session } from './session.ts';
import { activateSkill, catalog } from './skills.ts';
import { cancelOrder } from './tools.ts';

// The agent on its own, apart from the program that runs it. A test builds the same agent
// with a script in place of the model.
export const createAgent = (model: string | Model, shop: MCPServer) =>
  new Agent<Session>({
    name: 'Shop assistant',
    // The run carries the signed-in customer as its context. Our code reads it, the model only
    // sees what we write from it: the list of her orders.
    instructions: ({ context }) => `${instructionsFor(context)}\n\n${catalog}`,
    model,
    // The lookups come from the server. The SDK asks it for its tools when a run starts.
    mcpServers: [shop],
    // The same strict schemas as before, so the model keeps to the arguments a tool expects.
    mcpConfig: { convertSchemasToStrict: true },
    // The action is ours: it asks the customer first and then passes the call on to the server.
    // So is the tool that loads a procedure when the model asks for one.
    tools: [cancelOrder(shop), activateSkill],
  });

// What every run of this agent gets: whose run it is, a budget of turns, and an outcome when
// the budget is used up.
export const runOptions = (
  session: Session,
  maxTurns = 8,
  log = console.log,
): NonStreamRunOptions<Session> => ({
  // The customer from the login. It travels with the run and never goes to the model as an
  // argument it could change.
  context: session,
  // A budget: every turn is a call to the model and costs time and money.
  maxTurns,
  // A tool the model made up comes back as an error it can read, not as an exception.
  toolNotFoundBehavior: 'return_error_to_model',
  // Without this handler a run that uses up its turns throws a MaxTurnsExceededError.
  // With it the run ends with a reason for us and an answer the shop can show.
  errorHandlers: {
    maxTurns: () => {
      log(`\nstopped: no answer after ${maxTurns} turns`);
      return { finalOutput: 'Sorry, I could not finish this. Please contact our support team.' };
    },
  },
});
