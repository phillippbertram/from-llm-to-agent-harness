import { Agent, type Model, type NonStreamRunOptions } from '@openai/agents';
import type { Step } from '../typescript/12-security/scenarios.ts';

// What the chat needs from a chapter: its agent, the options every run gets, whose
// conversation it is, and a way to tidy up. Nothing in here is new. Each entry puts a
// chapter's own pieces together the way its index.ts does.
export type Chapter = {
  title: string;
  agent: Agent<any, any>;
  options: NonStreamRunOptions<any>;
  customerId: string;
  close: () => Promise<void>;
};

export type Flags = {
  // Stands in for the model when the chat runs offline (chapter 9 and later).
  offline?: (scenarios: Record<string, Step[]>) => Model;
  carrierDown: boolean;
  maxTurns: number;
  // The rest of the command line, for the sign-in of chapter 12.
  args: string[];
};

const nothing = async () => {};

// Chapters 6 to 8 give every run these options. Their index.ts holds them inline.
const guarded = (maxTurns: number): NonStreamRunOptions<unknown> => ({
  maxTurns,
  toolNotFoundBehavior: 'return_error_to_model',
  errorHandlers: {
    maxTurns: () => {
      console.log(`\nstopped: no answer after ${maxTurns} turns`);
      return { finalOutput: 'Sorry, I could not finish this. Please contact our support team.' };
    },
  },
});

export const chapters: Record<string, (flags: Flags) => Promise<Chapter>> = {
  // The agent of chapter 5: instructions, a model and two lookups.
  '05': async ({ maxTurns }) => {
    const { instructions } = await import('../typescript/05-sdk/instructions.ts');
    const { model } = await import('../typescript/05-sdk/setup.ts');
    const { tools } = await import('../typescript/05-sdk/tools.ts');
    return {
      title: 'the SDK',
      agent: new Agent({ name: 'Shop assistant', instructions, model, tools }),
      options: { maxTurns },
      customerId: 'ada',
      close: nothing,
    };
  },

  // Tool errors go back to the model, and a run has a budget of turns.
  '06': async ({ maxTurns, carrierDown }) => {
    const { instructions } = await import('../typescript/06-errors-and-limits/instructions.ts');
    const { model } = await import('../typescript/06-errors-and-limits/setup.ts');
    const { carrier, tools } = await import('../typescript/06-errors-and-limits/tools.ts');
    carrier.down = carrierDown;
    return {
      title: 'errors and limits',
      agent: new Agent({ name: 'Shop assistant', instructions, model, tools }),
      options: guarded(maxTurns),
      customerId: 'ada',
      close: nothing,
    };
  },

  // The first action: cancelOrder waits for a yes.
  '07': async ({ maxTurns, carrierDown }) => {
    const { instructions } = await import('../typescript/07-approval/instructions.ts');
    const { model } = await import('../typescript/07-approval/setup.ts');
    const { carrier, tools } = await import('../typescript/07-approval/tools.ts');
    carrier.down = carrierDown;
    return {
      title: 'approval',
      agent: new Agent({ name: 'Shop assistant', instructions, model, tools }),
      options: guarded(maxTurns),
      customerId: 'ada',
      close: nothing,
    };
  },

  // The same agent. From here on the chat keeps the conversation in a file (see session.ts).
  '08': async ({ maxTurns, carrierDown }) => {
    const { instructions } = await import('../typescript/08-pause-and-resume/instructions.ts');
    const { model } = await import('../typescript/08-pause-and-resume/setup.ts');
    const { carrier, tools } = await import('../typescript/08-pause-and-resume/tools.ts');
    carrier.down = carrierDown;
    return {
      title: 'pause and resume',
      agent: new Agent({ name: 'Shop assistant', instructions, model, tools }),
      options: guarded(maxTurns),
      customerId: 'ada',
      close: nothing,
    };
  },

  // The agent has a file of its own, so a script can play the model: --offline.
  '09': async ({ maxTurns, carrierDown, offline }) => {
    const { createAgent, runOptions } = await import('../typescript/09-traces-and-tests/agent.ts');
    const { scenarios } = await import('../typescript/09-traces-and-tests/scenarios.ts');
    const { model } = await import('../typescript/09-traces-and-tests/setup.ts');
    const { carrier } = await import('../typescript/09-traces-and-tests/tools.ts');
    carrier.down = carrierDown;
    return {
      title: 'traces and tests',
      agent: createAgent(offline ? offline(scenarios) : model),
      options: runOptions(maxTurns),
      customerId: 'ada',
      close: nothing,
    };
  },

  // The lookups come from an MCP server, a process of its own that the chat starts and stops.
  '10': async ({ maxTurns, carrierDown, offline }) => {
    const { createAgent, runOptions } = await import('../typescript/10-mcp/agent.ts');
    const { scenarios } = await import('../typescript/10-mcp/scenarios.ts');
    const { model } = await import('../typescript/10-mcp/setup.ts');
    const { openShop } = await import('../typescript/10-mcp/tools.ts');
    const shop = await openShop({ carrierDown });
    return {
      title: 'MCP',
      agent: createAgent(offline ? offline(scenarios) : model, shop),
      options: runOptions(maxTurns),
      customerId: 'ada',
      close: () => shop.close(),
    };
  },

  // The shop's procedures load when the model asks for one.
  '11': async ({ maxTurns, carrierDown, offline }) => {
    const { createAgent, runOptions } = await import('../typescript/11-skills/agent.ts');
    const { scenarios } = await import('../typescript/11-skills/scenarios.ts');
    const { model } = await import('../typescript/11-skills/setup.ts');
    const { openShop } = await import('../typescript/11-skills/tools.ts');
    const shop = await openShop({ carrierDown });
    return {
      title: 'skills',
      agent: createAgent(offline ? offline(scenarios) : model, shop),
      options: runOptions(maxTurns),
      customerId: 'ada',
      close: () => shop.close(),
    };
  },

  // Someone is signed in: --as grace. The server only shows that customer's orders.
  '12': async ({ maxTurns, carrierDown, offline, args }) => {
    const { createAgent, runOptions } = await import('../typescript/12-security/agent.ts');
    const { scenarios } = await import('../typescript/12-security/scenarios.ts');
    const { signIn } = await import('../typescript/12-security/session.ts');
    const { model } = await import('../typescript/12-security/setup.ts');
    const { openShop } = await import('../typescript/12-security/tools.ts');
    const session = signIn(args);
    const shop = await openShop({ customerId: session.customerId, carrierDown });
    return {
      title: `security, signed in as ${session.name}`,
      agent: createAgent(offline ? offline(scenarios) : model, shop),
      options: runOptions(session, maxTurns),
      customerId: session.customerId,
      close: () => shop.close(),
    };
  },

  // The same agent as in chapter 12. The chapter adds an endpoint and two chat windows, and
  // this chat is the third way to talk to it.
  '13': async ({ maxTurns, carrierDown, offline, args }) => {
    const { createAgent, runOptions } = await import('../typescript/13-chat-window/agent.ts');
    const { scenarios } = await import('../typescript/13-chat-window/scenarios.ts');
    const { signIn } = await import('../typescript/13-chat-window/session.ts');
    const { model } = await import('../typescript/13-chat-window/setup.ts');
    const { openShop } = await import('../typescript/13-chat-window/tools.ts');
    const session = signIn(args);
    const shop = await openShop({ customerId: session.customerId, carrierDown });
    return {
      title: `the chat window, signed in as ${session.name}`,
      agent: createAgent(offline ? offline(scenarios) : model, shop),
      options: runOptions(session, maxTurns),
      customerId: session.customerId,
      close: () => shop.close(),
    };
  },
};
