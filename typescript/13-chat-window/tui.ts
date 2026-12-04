import { runAgentTUI } from '@ai-sdk/tui';
import { DefaultChatTransport } from 'ai';

// A chat in the terminal, without a line of interface code of our own. It knows nothing about
// the agent. It sends messages to the endpoint and draws the events that come back.
// Start the endpoint first: `pnpm ch13` (or `pnpm ch13 --offline`). Esc or Ctrl+C ends the chat.
const api = process.env.CHAT_URL ?? 'http://localhost:8787/chat';

await runAgentTUI({
  title: 'Coffee shop',
  // Tool calls stay open, so every lookup and its result can be read.
  tools: 'full',
  transport: new DefaultChatTransport({ api }),
});
