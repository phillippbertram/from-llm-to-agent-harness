# 08 · Ada can wait. The process can exit.

Chapter 8 of the series, article: [Ada can wait. The process can exit.](https://www.phillippbertram.de/en/blog/pause-and-resume-an-agent-run).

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

## What changed

This folder is a full copy of `07-approval` plus this chapter's changes. See them with:

```bash
diff -ru typescript/07-approval typescript/08-pause-and-resume
```

The file list per chapter is in [`chapters.lock`](../../chapters.lock).
