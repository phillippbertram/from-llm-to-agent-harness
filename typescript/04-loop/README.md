# 04 · The loop: now it is an agent

Chapter 4 of the series, article: [The loop: now it is an agent](https://www.phillippbertram.de/en/blog/the-agent-loop).

The round trip in a loop that runs until the model answers, with a simple cap of eight turns.

## Run it

Needs an OpenAI API key in `.env`.

```bash
pnpm ch04
```

The model looks up the order, then the shipment, then answers. Run it twice: the route can differ.

## What changed

This folder is a full copy of `03-tools` plus this chapter's changes. See them with:

```bash
diff -ru typescript/03-tools typescript/04-loop
```

The file list per chapter is in [`chapters.lock`](../../chapters.lock).
