# 09 · Today, a script plays the model

Chapter 9 of the series, article: [Today, a script plays the model](https://www.phillippbertram.de/en/blog/agent-traces-tests-and-evals).

Three ways to know what the agent does. A trace shows every step of one run. A script in place of the model makes any run repeatable, so tests can check our own code offline. An eval asks a real model real questions and checks the run.

## Run it

```bash
pnpm ch09 --trace "My order A-1042 has not arrived yet. Where is it, and when should I expect it?"
```

Prints the trace of the run in the terminal instead of sending it to OpenAI (needs a key).

```bash
pnpm ch09 --scenario wrong-id
```

A scripted run, without a key. The scenarios are in `scenarios.ts`: `lookup`, `wrong-id`, `bad-arguments`, `endless`, `unknown-tool`, `cancel`, `cancel-shipped`. `--offline` plays `cancel`.

```bash
pnpm test
```

The tests of this chapter, of chapter 10 and of the harness built by hand, all without a key.

```bash
pnpm eval --offline
```

The eval with the scripted model, which only shows that the eval works. Without `--offline` it asks the real model three questions (needs a key).

## What changed

This folder is a full copy of `08-pause-and-resume` plus this chapter's changes. See them with:

```bash
diff -ru typescript/08-pause-and-resume typescript/09-traces-and-tests
```

The file list per chapter is in [`chapters.lock`](../../chapters.lock).
