# Recorded runs, 2026-12-04

Recorded with `pnpm record`: model `gpt-6.2-sol`, openai 7.60.0, @openai/agents 0.21.0, Node.js v24.19.0.
Every block holds everything the command printed, stdout and stderr.
Paths in a stack trace start at the root of the repository.
Where a program asked a question, the answer the recorder typed follows the prompt, as a terminal would show it.
Nothing else is added or removed.

## pnpm extra:sdk-chat "My order A-1042 has not arrived yet. Where is it, and when should I expect it?" "And what was in that parcel?"

- Model: `gpt-6.2-sol`
- Date: 2026-12-04 20:25:00
- Result: exit code 0

```txt
You: My order A-1042 has not arrived yet. Where is it, and when should I expect it?
  → getOrder({"id":"A-1042"})
  ← {"id":"A-1042","placedOn":"2026-11-14","status":"shipped","shippedOn":"2026-11-17","trackingId":"TRK-58213","items":["1 x hand grinder","1 x espresso beans, 1 kg","1 x paper filters, pack of 100"],"total":"88.40 EUR"}
  → trackShipment({"trackingId":"TRK-58213"})
  ← {"trackingId":"TRK-58213","lastScan":"regional sorting centre","expectedDelivery":"2026-11-21"}

Assistant: Your order A-1042 shipped on November 17 and was last scanned at a regional sorting centre. The carrier expects it to arrive on November 21, 2026; your tracking ID is **TRK-58213**.
(3 requests, 1236 input tokens, 6 items)

You: And what was in that parcel?

Assistant: Order A-1042 contained a hand grinder and a 1 kg bag of espresso beans. It also included a pack of 100 paper filters.
(1 requests, 554 input tokens, 8 items)

```
