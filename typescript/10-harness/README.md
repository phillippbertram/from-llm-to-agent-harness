# 10 · The finished harness

Chapter 10 of the series, article: [The finished harness](https://www.phillippbertram.de/en/blog/the-finished-agent-harness).

Tests for every scenario, driven by the scripted model, and a small eval that checks the agent with a real model. This folder is the finished harness: a loop with limits, tools that check their arguments, errors the model can recover from, approval and saved state.

## Run it

Works offline, without an API key.

```bash
pnpm test
```

Eleven tests, without a key.

```bash
pnpm eval --offline
```

The eval with the scripted model, which only shows that the eval works. Without `--offline` it asks the real model three questions (needs a key).

```bash
pnpm ch10
```

The harness with the real model (needs a key), then `--resume <id> --approve`.

## What changed

This folder is a full copy of `09-pause-and-resume` plus this chapter's changes. See them with:

```bash
diff -ru typescript/09-pause-and-resume typescript/10-harness
```

The file list per chapter is in [`chapters.lock`](../../chapters.lock).
