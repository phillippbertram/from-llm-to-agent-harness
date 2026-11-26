# 07 · Know when to stop

Chapter 7 of the series, article: [Know when to stop](https://www.phillippbertram.de/en/blog/agent-limits-know-when-to-stop).

A run has a state and always ends with a status and a reason. Three limits form its budget: turns, tokens and failed tool calls in a row.

## Run it

Works offline, without an API key.

```bash
pnpm ch07 --scenario endless
```

`failed: No answer after 8 turns.`

```bash
pnpm ch07 --scenario bad-arguments
```

`failed: Gave up after 3 failed tool calls.`

```bash
pnpm ch07 --scenario expensive
```

`failed: Token budget of 20,000 used up after 3 turns.` The token counts of this script are made up.

```bash
pnpm ch07 --question "Has my order A-1077 shipped yet? If not, please cancel it."
```

With the real model (needs a key): there is no tool that cancels yet.

## What changed

This folder is a full copy of `06-tool-errors` plus this chapter's changes. See them with:

```bash
diff -ru typescript/06-tool-errors typescript/07-limits
```

The file list per chapter is in [`chapters.lock`](../../chapters.lock).
