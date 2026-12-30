# Recorded runs, 2026-12-30

Recorded with `pnpm record`: model `gpt-6.2-sol`, openai 7.60.0, @openai/agents 0.21.0, Node.js v24.19.0.
Every block holds everything the command printed, stdout and stderr.
Paths in a stack trace start at the root of the repository.
Where a program asked a question, the answer the recorder typed follows the prompt, as a terminal would show it.
Nothing else is added or removed.

## pnpm extra:structured

- Model: `gpt-6.2-sol`
- Date: 2026-12-30 13:34:07
- Result: exit code 0

```txt
Ada: My order A-1042 has not arrived yet. Where is it, and when should I expect it?
  intent: track, orderId: A-1042

Ada: Has my order A-1077 shipped yet? If not, please cancel it.
  intent: track, orderId: A-1077

Ada: The grinder arrived, but the handle is bent. Can I send it back?
  intent: return, orderId: null

Ada: Do you sell decaf?
  intent: other, orderId: null

```
