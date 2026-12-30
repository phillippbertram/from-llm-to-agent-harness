import { Agent, run, type AgentInputItem, type Model } from '@openai/agents';

// A conversation is one list of items: messages, tool calls and tool results. Every run sends
// the whole list, so it grows with every message. Two ways to send less.

const fromCustomer = (item: AgentInputItem) => 'role' in item && item.role === 'user';

// A turn is a message from the customer and everything that followed it, up to the next one.
// Cutting between turns never separates a tool call from its result.
export function turns(history: AgentInputItem[]) {
  const all: AgentInputItem[][] = [];
  for (const item of history) {
    if (fromCustomer(item)) all.push([]);
    // What stands before the first message, an earlier summary, belongs to no turn.
    all.at(-1)?.push(item);
  }
  return all;
}

// Trimming: only the last `keep` turns are sent. What came before them is not in the request.
export function trim(history: AgentInputItem[], keep: number) {
  return turns(history).slice(-keep).flat();
}

export const SUMMARY = 'Summary of the conversation so far:';

// Compaction: once the conversation has more than `limit` turns, everything before the newest
// turn is replaced by one item, a summary. The newest turn stays word for word.
export async function compact(
  history: AgentInputItem[],
  limit: number,
  summarize: (items: AgentInputItem[]) => Promise<string>,
) {
  const all = turns(history);
  if (all.length <= limit) return history;
  const newest = all.at(-1)!;
  const older = history.slice(0, history.length - newest.length);
  const summary = `${SUMMARY} ${await summarize(older)}`;
  return [{ role: 'system', content: summary } as AgentInputItem, ...newest];
}

const text = (value: unknown): string =>
  typeof value === 'string'
    ? value
    : Array.isArray(value)
      ? value.map(text).join(' ')
      : value && typeof value === 'object' && 'text' in value
        ? String(value.text)
        : JSON.stringify(value);

// The items as lines of text, the way a person would read the conversation.
export function transcript(items: AgentInputItem[]) {
  return items
    .map((item) => {
      if (item.type === 'function_call') return `Tool call: ${item.name}(${item.arguments})`;
      if (item.type === 'function_call_result') return `Tool result: ${text(item.output)}`;
      if ('role' in item) {
        const who = { user: 'Customer', assistant: 'Assistant', system: 'Note' }[item.role];
        return `${who}: ${text(item.content)}`;
      }
      return '';
    })
    .filter(Boolean)
    .join('\n');
}

// The summary is written by a model, in a run of its own that has no tools and one task.
// What these instructions do not ask for, the summary may leave out.
export function summarizer(model: string | Model) {
  const agent = new Agent({
    name: 'Summarizer',
    model,
    instructions:
      'You get the first part of a conversation between a customer and the assistant of a coffee ' +
      'shop. Summarise it in at most four sentences for the assistant that carries on. Keep order ' +
      'numbers, tracking numbers and dates, and what the customer asked for.',
  });
  return async (items: AgentInputItem[]) => (await run(agent, transcript(items))).finalOutput ?? '';
}
