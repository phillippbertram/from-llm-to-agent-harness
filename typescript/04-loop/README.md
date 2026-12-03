# 04 · The loop: now it is an agent

Chapter 4 of the series, article: [The loop: now it is an agent](https://www.phillippbertram.de/en/blog/the-agent-loop).

The round trip in a loop that runs until the model answers, with a simple cap of eight turns.

## Run it

Needs an OpenAI API key in `.env`.

```bash
pnpm ch04
```

The model looks up the order, then the shipment, then answers. That takes three turns.

Which lookups a question needs is the model's decision, so another question takes another route:

```bash
pnpm ch04 "Which of my orders can I still cancel?"
```

A tracking number with two digits swapped comes back as a bare error. Run it a few times: the route can differ from run to run.

```bash
pnpm ch04 "Can you check where parcel TRK-58231 is?"
```

A run stops after eight turns. `MAX_TURNS` lowers the cap, so you can see a run reach it:

```bash
MAX_TURNS=2 pnpm ch04
```

## What changed

This folder is a full copy of `03-tools` plus this chapter's changes. See them with:

```bash
diff -ru typescript/03-tools typescript/04-loop
```

The file list per chapter is in [`chapters.lock`](../../chapters.lock).
