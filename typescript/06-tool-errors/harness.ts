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

export type Harness = {
  instructions: string;
  model: Model;
  tools: Tool[];
  log: (line: string) => void;
};

const MAX_TURNS = 8;

// The loop from chapter 4. The model is now a parameter.
export async function run(question: string, h: Harness): Promise<string> {
  const history: Item[] = [{ type: 'user', text: question }];

  for (let turn = 1; ; turn++) {
    if (turn > MAX_TURNS) throw new Error(`No answer after ${MAX_TURNS} turns.`);

    const reply = await h.model(h.instructions, history, h.tools);
    history.push({ type: 'reply', ...reply });
    const calls = reply.calls.map((c) => `${c.name}(${c.arguments})`).join(', ');
    h.log(`turn ${turn} → ${calls || 'answer'}${cost(reply)}`);

    if (reply.calls.length === 0) return reply.text;

    for (const call of reply.calls) {
      const output = runTool(call, h.tools);
      history.push({ type: 'result', callId: call.id, output: JSON.stringify(output) });
      h.log(`       ← ${short(JSON.stringify(output))}`);
    }
  }
}

// Runs one tool call. Every failure becomes a result the model can read and act on.
function runTool(call: ToolCall, tools: Tool[]): unknown {
  try {
    const tool = tools.find((t) => t.name === call.name);
    if (!tool) throw new Error(`Unknown tool "${call.name}".`);
    return tool.run(tool.parse(readJson(call.arguments)));
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

function readJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('The arguments are not valid JSON.');
  }
}

const cost = (reply: Reply) =>
  reply.tokens ? ` (${reply.tokens.toLocaleString('en-US')} tokens)` : '';
const short = (text: string) => (text.length > 100 ? `${text.slice(0, 100)} …` : text);
