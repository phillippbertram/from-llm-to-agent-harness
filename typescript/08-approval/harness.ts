import type { Tool } from './tools.ts';

export type ToolCall = { id: string; name: string; arguments: string };
// What a model sends back: text or tool calls, and how many tokens the call used, if it says so.
export type Reply = { text: string; calls: ToolCall[]; tokens?: number };

// The harness keeps its own history, so it does not depend on one provider's format.
export type Item =
  | { type: 'user'; text: string }
  | { type: 'reply'; text: string; calls: ToolCall[]; tokens?: number }
  | { type: 'result'; callId: string; output: string };

// Anything that answers a history with text or tool calls: OpenAI, or a script.
export type Model = (instructions: string, history: Item[], tools: Tool[]) => Promise<Reply>;

// Where a run stands. It always ends with a status and a reason, never with a crash.
export type RunState = {
  status: 'running' | 'done' | 'failed';
  history: Item[];
  turns: number;
  tokens: number; // used so far, as far as the model reports them
  errorsInARow: number;
  end?: string; // the answer, or why the run stopped
};

export type Harness = {
  instructions: string;
  model: Model;
  tools: Tool[];
  // Asks a person whether an action may run.
  approve: (call: ToolCall) => Promise<boolean>;
  log: (line: string) => void;
};

// A budget: every turn is a call to the model and costs time and money.
const MAX_TURNS = 8;
const MAX_TOKENS = 20_000;
const MAX_ERRORS_IN_A_ROW = 3;

export const newRun = (question: string): RunState => ({
  status: 'running',
  history: [{ type: 'user', text: question }],
  turns: 0,
  tokens: 0,
  errorsInARow: 0,
});

export async function run(state: RunState, h: Harness): Promise<RunState> {
  while (true) {
    if (state.errorsInARow >= MAX_ERRORS_IN_A_ROW) {
      return stop(state, 'failed', `Gave up after ${MAX_ERRORS_IN_A_ROW} failed tool calls.`);
    }
    if (state.turns >= MAX_TURNS) {
      return stop(state, 'failed', `No answer after ${MAX_TURNS} turns.`);
    }
    if (state.tokens >= MAX_TOKENS) {
      const budget = MAX_TOKENS.toLocaleString('en-US');
      return stop(state, 'failed', `Token budget of ${budget} used up after ${state.turns} turns.`);
    }

    const reply = await h.model(h.instructions, state.history, h.tools);
    state.turns++;
    state.tokens += reply.tokens ?? 0;
    state.history.push({ type: 'reply', ...reply });
    const calls = reply.calls.map((c) => `${c.name}(${c.arguments})`).join(', ');
    h.log(`turn ${state.turns} → ${calls || 'answer'}${cost(reply)}`);

    if (reply.calls.length === 0) return stop(state, 'done', reply.text);

    for (const call of reply.calls) await runTool(call, state, h);
  }
}

// Runs one tool call and records its result.
// Every failure becomes a result the model can read and act on.
async function runTool(call: ToolCall, state: RunState, h: Harness) {
  let output: unknown;
  try {
    const tool = h.tools.find((t) => t.name === call.name);
    if (!tool) throw new Error(`Unknown tool "${call.name}".`);
    const args = tool.parse(readJson(call.arguments));
    tool.check?.(args);
    // Reading runs right away. An action waits until a person has seen the exact call.
    // A no is not a failure: it goes back to the model as a result like any other.
    if (tool.needsApproval && !(await h.approve(call))) {
      output = { declined: true, note: 'The user did not approve this action.' };
    } else {
      output = await tool.run(args);
    }
    state.errorsInARow = 0;
  } catch (error) {
    state.errorsInARow++;
    output = { error: error instanceof Error ? error.message : String(error) };
  }
  state.history.push({ type: 'result', callId: call.id, output: JSON.stringify(output) });
  h.log(`       ← ${short(JSON.stringify(output))}`);
}

function readJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('The arguments are not valid JSON.');
  }
}

function stop(state: RunState, status: RunState['status'], end: string): RunState {
  state.status = status;
  state.end = end;
  return state;
}

const cost = (reply: Reply) =>
  reply.tokens ? ` (${reply.tokens.toLocaleString('en-US')} tokens)` : '';
const short = (text: string) => (text.length > 100 ? `${text.slice(0, 100)} …` : text);
