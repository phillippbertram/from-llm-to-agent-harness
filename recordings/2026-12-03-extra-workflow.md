# Recorded runs, 2026-12-03

Recorded with `pnpm record`: model `gpt-6.2-sol`, openai 7.60.0, @openai/agents 0.21.0, Node.js v24.19.0.
Every block holds everything the command printed, stdout and stderr.
Paths in a stack trace start at the root of the repository.
Where a program asked a question, the answer the recorder typed follows the prompt, as a terminal would show it.
Nothing else is added or removed.

## pnpm extra:workflow

- Model: `gpt-6.2-sol`
- Date: 2026-12-03 17:47:41
- Result: exit code 0

```txt
My order A-1042 has not arrived yet. Where is it, and when should I expect it?

Workflow: our code decides the steps
step 1 · model extracted "A-1042"
step 2 · code looked up the order: shipped
step 3 · code tracked the shipment
step 4 · model wrote the answer

Your order A-1042 shipped on November 17 and was last scanned at a regional sorting centre (tracking ID: TRK-58213). It’s expected to arrive on November 21, 2026.
(2 model calls)

Agent: the model decides the steps
turn 1 · model chose getOrder({"id":"A-1042"})
turn 2 · model chose trackShipment({"trackingId":"TRK-58213"})

Your order A-1042 shipped on November 17 and was last scanned at a regional sorting centre. The carrier expects it to arrive on November 21, 2026, and your tracking ID is TRK-58213.
(3 model calls)
```

## pnpm extra:workflow "How long does delivery take?"

- Model: `gpt-6.2-sol`
- Date: 2026-12-03 17:47:55
- Result: exit code 0

```txt
How long does delivery take?

Workflow: our code decides the steps
step 1 · model extracted null
step 2 · code looked up the order: not found
step 3 · code skipped the tracking
step 4 · model wrote the answer

I couldn’t find your order or any shipment tracking information, so I can’t confirm when it will arrive. I can pass your question on to our support team.
(2 model calls)

Agent: the model decides the steps

Delivery takes 3 to 5 working days after your order ships. If you’d like an estimate for a specific order, send me the order number and I can check its status.
(1 model call)
```

## pnpm extra:workflow "Which of my orders can I still cancel?"

- Model: `gpt-6.2-sol`
- Date: 2026-12-03 17:48:04
- Result: exit code 0

```txt
Which of my orders can I still cancel?

Workflow: our code decides the steps
step 1 · model extracted null
step 2 · code looked up the order: not found
step 3 · code skipped the tracking
step 4 · model wrote the answer

I can’t tell which of your orders you can still cancel: the order lookup returned “not found,” and the shipment isn’t tracked. Only orders marked “processing” can be cancelled, and I can pass your question to our support team to confirm which orders are eligible.
(2 model calls)

Agent: the model decides the steps
turn 1 · model chose getOrder({"id": "A-0981"})
turn 1 · model chose getOrder({"id": "A-1042"})
turn 1 · model chose getOrder({"id": "A-1077"})

You can still cancel order **A-1077** (placed November 19) free of charge because it’s still processing. Order **A-1042** has already shipped, and **A-0981** was delivered, so neither can be cancelled.
(2 model calls)
```
