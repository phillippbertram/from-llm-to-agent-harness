# 02 · The order number was in the prompt. The order wasn’t.

Chapter 2 of the series, article: [The order number was in the prompt. The order wasn’t.](https://www.phillippbertram.de/en/blog/instructions-and-context).

Instructions give the model a role, and the shop's orders, shipment and policies go into the request as plain text. The program prints how many input tokens that took.

## Run it

Needs an OpenAI API key in `.env`.

```bash
pnpm ch02
```

The answer now comes from the facts.

```bash
pnpm ch02 "What is your returns policy?"
```

A second question sends all the facts along again.

## What changed

This folder is a full copy of `01-first-call` plus this chapter's changes. See them with:

```bash
diff -ru typescript/01-first-call typescript/02-context
```

The file list per chapter is in [`chapters.lock`](../../chapters.lock).
