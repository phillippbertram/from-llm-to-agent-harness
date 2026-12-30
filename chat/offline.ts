import type { AgentInputItem } from '@openai/agents';
import { ScriptedModel, assistantMessage, modelResponder } from '@openai/agents/testing';
import type { Step } from '../typescript/12-security/scenarios.ts';

// A script that plays the model in a conversation: no API key, no cost.
//
// A chapter's scenarios are written for one question each. In a chat every message is a new
// question, so this model picks a scenario by the words of the last message and counts the
// tool calls since then to find its place in it.
const routes: [pattern: RegExp, scenario: string][] = [
  // Someone else's order (chapter 12): Grace's A-1050.
  [/1050/, 'stranger-order'],
  [/cancel/i, 'cancel'],
  // An order number without its prefix: the first lookup fails and the model corrects itself.
  [/(?<!A-)\b1042\b/, 'wrong-id'],
  [/1042|where|arriv|shipped/i, 'lookup'],
];

const HELP =
  'I am a script, not a model. Ask me where order A-1042 is, type 1042 without the prefix, ' +
  'or ask me to cancel order A-1077.';

const text = (item: AgentInputItem) =>
  'role' in item && item.role === 'user'
    ? typeof item.content === 'string'
      ? item.content
      : JSON.stringify(item.content)
    : undefined;

// A script cannot summarise. It keeps what the customer wrote, word for word, and nothing a
// tool returned.
export async function scriptSummary(items: AgentInputItem[]) {
  const said = items.map(text).filter((message) => message !== undefined);
  return `The customer wrote: ${said.map((message) => `“${message}”`).join(' ')}`;
}

export function chatModel(scenarios: Record<string, Step[]>) {
  const model = new ScriptedModel();
  const next = modelResponder(({ request }) => {
    // The SDK's scripted model plays one step per call. This one never runs out.
    model.enqueue(next);
    const history = typeof request.input === 'string' ? [] : request.input;
    const last = history.findLastIndex((item) => text(item) !== undefined);
    const message = last < 0 ? String(request.input) : text(history[last])!;
    const since = history.slice(last + 1);

    const route = routes.find(([pattern, name]) => pattern.test(message) && scenarios[name]);
    if (!route) return [assistantMessage(HELP)];
    const turn = since.filter((item) => item.type === 'function_call').length;
    const step = scenarios[route[1]][turn];
    if (!step) return [assistantMessage(HELP)];
    const reply = typeof step === 'function' ? step(since) : step;
    // A script cannot read. If its last call failed, its prepared answer would be wrong, so it
    // passes on what the tool said instead.
    const result = JSON.stringify(since.findLast((item) => item.type === 'function_call_result'));
    if (reply.type === 'message' && result?.includes('error')) {
      return [assistantMessage('I could not do that. The last tool call came back with an error.')];
    }
    // The scenarios number their calls from 1. In a conversation an id must not come twice,
    // so each call also carries the position of the message it belongs to.
    return [
      reply.type === 'function_call' ? { ...reply, callId: `${reply.callId}_${last}` } : reply,
    ];
  });
  model.enqueue(next);
  return model;
}
