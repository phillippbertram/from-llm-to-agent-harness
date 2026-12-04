import {
  setTraceProcessors,
  setTracingDisabled,
  type Span,
  type Trace,
  type TracingProcessor,
} from '@openai/agents';

// A trace is a record of one run: every turn and every tool call, with its duration.
// The SDK sends traces to OpenAI by default. This processor prints them here, and nothing
// leaves the machine: a trace holds the customer's question and whatever the tools returned.
const duration = (span: Span<any>) =>
  span.startedAt && span.endedAt
    ? `${Date.parse(span.endedAt) - Date.parse(span.startedAt)} ms`
    : '';

function describe(span: Span<any>) {
  const data = span.spanData;
  if (data.type === 'function') return `${data.name}(${data.input})`;
  if (data.type === 'turn') {
    return `${data.usage?.input_tokens ?? 0} input tokens, ${data.usage?.output_tokens ?? 0} output tokens`;
  }
  // The SDK asks the server for its tools before every turn.
  if (data.type === 'mcp_tools') return `${data.server}: ${data.result?.join(', ')}`;
  return data.name ?? '';
}

const printer: TracingProcessor = {
  async onTraceStart(trace: Trace) {
    console.log(`trace ${trace.traceId}`);
  },
  async onTraceEnd() {},
  async onSpanStart() {},
  // A span is one step. It is reported when it ends, so a tool call comes before its turn.
  async onSpanEnd(span: Span<any>) {
    const data = span.spanData;
    const step = data.type === 'turn' ? `turn ${data.turn}` : data.type;
    console.log(`  ${step.padEnd(9)}${duration(span).padStart(9)}  ${describe(span)}`.trimEnd());
  },
  async shutdown() {},
  async forceFlush() {},
};

export function traceToConsole() {
  setTraceProcessors([printer]);
  setTracingDisabled(false);
}
