import type { Tool } from './tools.ts';

export type ToolCall = { id: string; name: string; arguments: string };
export type Reply = { text: string; calls: ToolCall[] };

// The harness keeps its own history, so it does not depend on one provider's format.
export type Item =
  | { type: 'user'; text: string }
  | { type: 'reply'; text: string; calls: ToolCall[] }
  | { type: 'result'; callId: string; output: string };

// Anything that answers a history with text or tool calls: OpenAI, or a script.
export type Model = (instructions: string, history: Item[], tools: Tool[]) => Promise<Reply>;

// Everything needed to continue a run later, in a form that fits into a JSON file.
export type RunState = {
  id: string;
  status: 'running' | 'paused' | 'done' | 'failed';
  history: Item[];
  turns: number;
  errorsInARow: number;
  approvals: Record<string, boolean>;
  end?: string; // the answer, or why the run stopped
};

export type Harness = {
  instructions: string;
  model: Model;
  tools: Tool[];
  save: (state: RunState) => Promise<void>;
  log: (line: string) => void;
};

const MAX_TURNS = 8;
const MAX_ERRORS_IN_A_ROW = 3;

export const newRun = (question: string): RunState => ({
  id: crypto.randomUUID().slice(0, 8),
  status: 'running',
  history: [{ type: 'user', text: question }],
  turns: 0,
  errorsInARow: 0,
  approvals: {},
});

export async function run(state: RunState, h: Harness): Promise<RunState> {
  state.status = 'running';
  while (true) {
    // Run the tool calls of the last reply first. After a pause, that is where we left off.
    for (const call of openCalls(state)) {
      if ((await runTool(call, state, h)) === 'paused') {
        return stop(state, h, 'paused', `${call.name} is waiting for approval.`);
      }
    }
    if (state.errorsInARow >= MAX_ERRORS_IN_A_ROW) {
      return stop(state, h, 'failed', `Gave up after ${MAX_ERRORS_IN_A_ROW} failed tool calls.`);
    }
    if (state.turns >= MAX_TURNS) {
      return stop(state, h, 'failed', `No answer after ${MAX_TURNS} turns.`);
    }

    const reply = await h.model(h.instructions, state.history, h.tools);
    state.turns++;
    state.history.push({ type: 'reply', ...reply });
    const calls = reply.calls.map((c) => `${c.name}(${c.arguments})`).join(', ');
    h.log(`turn ${state.turns} → ${calls || 'answer'}`);
    await h.save(state);

    if (reply.calls.length === 0) return stop(state, h, 'done', reply.text);
  }
}

// Runs one tool call and records its result. Every failure goes back to the model as a result.
async function runTool(call: ToolCall, state: RunState, h: Harness): Promise<'paused' | void> {
  const tool = h.tools.find((t) => t.name === call.name);
  let output: unknown;
  try {
    if (!tool) throw new Error(`Unknown tool "${call.name}".`);
    const args = tool.parse(JSON.parse(call.arguments));
    if (tool.needsApproval) {
      if (!(call.id in state.approvals)) return 'paused';
      if (!state.approvals[call.id]) throw new Error('The user did not approve this action.');
    }
    output = await tool.run(args);
    state.errorsInARow = 0;
  } catch (error) {
    state.errorsInARow++;
    output = { error: error instanceof Error ? error.message : String(error) };
  }
  state.history.push({ type: 'result', callId: call.id, output: JSON.stringify(output) });
  h.log(`       ← ${short(JSON.stringify(output))}`);
  await h.save(state);
}

// Tool calls from the last reply that have no result yet.
export function openCalls(state: RunState): ToolCall[] {
  const done = new Set(state.history.map((item) => (item.type === 'result' ? item.callId : '')));
  const last = state.history.findLast((item) => item.type === 'reply');
  return last?.type === 'reply' ? last.calls.filter((call) => !done.has(call.id)) : [];
}

async function stop(state: RunState, h: Harness, status: RunState['status'], end: string) {
  state.status = status;
  state.end = end;
  await h.save(state);
  return state;
}

const short = (text: string) => (text.length > 100 ? `${text.slice(0, 100)} …` : text);
