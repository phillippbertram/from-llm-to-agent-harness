# 01 · 265 tokens later, where’s my coffee?

Chapter 1 of the series, article: [265 tokens later, where’s my coffee?](https://www.phillippbertram.de/en/blog/one-llm-call-one-answer).

One request to the model with a question and nothing else. The program also prints what the call cost in tokens. The model has never seen Ada's orders, and its knowledge ends on the day its training ended.

## Run it

Needs an OpenAI API key in `.env`.

```bash
pnpm ch01
```

Ada's question, sent bare.

```bash
pnpm ch01 "Which Node.js version is the latest LTS release?"
```

A question about something newer than the model's training.

## What changed

This is the starting point. Every later folder is a full copy of the one before it plus that chapter's changes.
