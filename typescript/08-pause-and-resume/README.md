# 08 · We’ll hold that for you

Chapter 8 of the series, article: [We’ll hold that for you](https://www.phillippbertram.de/en/blog/agent-state-and-long-conversations).

A run that waits for a decision is saved as a file, and the process ends. A second process loads the file, records the yes or the no and continues the run.

## Run it

Needs an OpenAI API key in `.env`.

```bash
pnpm ch08 --id demo
```

The run pauses before the cancellation and is saved as `runs/demo.json`. Without `--id` the id is random.

```bash
pnpm ch08 --resume demo
```

Shows what is waiting.

```bash
pnpm ch08 --resume demo --approve
```

Continues the run in a new process. `--reject` says no instead.

## The conversation

The second half of the chapter is about a conversation that keeps growing. A conversation lives in the chat, so that code is in [`chat/history.ts`](../../chat/history.ts).

```bash
pnpm chat 08 --new --keep 2
```

Sends only the last two turns with each message and prints how many items went out. `--compact 2` replaces the older turns by a summary instead, which costs a request of its own.

## What changed

This folder is a full copy of `07-approval` plus this chapter's changes. See them with:

```bash
diff -ru typescript/07-approval typescript/08-pause-and-resume
```

The file list per chapter is in [`chapters.lock`](../../chapters.lock).
