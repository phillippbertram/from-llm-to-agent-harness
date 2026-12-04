import { setTracingDisabled } from '@openai/agents';

// The SDK reads OPENAI_API_KEY from the environment itself (see .env.example).
export const model = process.env.MODEL || 'gpt-6.2-sol';

// The SDK records a trace of every run and sends it to OpenAI unless you turn that off.
// It stays off until chapter 9 looks at what a trace holds.
setTracingDisabled(true);
