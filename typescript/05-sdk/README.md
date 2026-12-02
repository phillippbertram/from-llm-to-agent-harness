# 05 · Somebody already wrote this loop

Chapter 5 of the series, article: [Somebody already wrote this loop](https://www.phillippbertram.de/en/blog/the-same-agent-with-an-sdk).

The agent of chapter 4 again, built with the OpenAI Agents SDK for TypeScript (`@openai/agents`). An `Agent` holds the instructions, the model and the tools, `tool()` describes a tool with a zod schema, and `run()` is the loop. From here on every chapter builds on the SDK.

## Run it

Needs an OpenAI API key in `.env`.

```bash
pnpm ch05
```

The same route as in chapter 4: the order, then the shipment, then the answer. The last line says how many requests and tokens the run used.

The SDK sends a trace of every run to OpenAI unless you turn that off. `setup.ts` turns it off until chapter 9 looks at traces.

## What changed

This folder is a full copy of `04-loop` plus this chapter's changes. See them with:

```bash
diff -ru typescript/04-loop typescript/05-sdk
```

The file list per chapter is in [`chapters.lock`](../../chapters.lock).
