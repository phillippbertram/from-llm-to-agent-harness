# 03 · Tools: the model asks, your code runs

Chapter 3 of the series, article: [Tools: the model asks, your code runs](https://www.phillippbertram.de/en/blog/tool-calling-the-model-asks-your-code-runs).

Two tools, `getOrder` and `trackShipment`, and one round trip written out by hand: the model asks for a tool, the program runs it and sends the result back. Only the policies and a list of order ids stay in the request.

## Run it

Needs an OpenAI API key in `.env`.

```bash
pnpm ch03
```

Two requests. If the model then asks for a second tool, nobody runs it.

## What changed

This folder is a full copy of `02-context` plus this chapter's changes. See them with:

```bash
diff -ru typescript/02-context typescript/03-tools
```

The file list per chapter is in [`chapters.lock`](../../chapters.lock).
