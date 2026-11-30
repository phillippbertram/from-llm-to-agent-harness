# 09 · Ada can wait. The process can exit.

Chapter 9 of the series, article: [Ada can wait. The process can exit.](https://www.phillippbertram.de/en/blog/pause-and-resume-an-agent-run).

The run is saved as a JSON file after every step. An action without a decision pauses the run and ends the process, and a second process continues it.

## Run it

Works offline, without an API key.

```bash
pnpm ch09 --offline --id demo
```

Ends with `Paused` and saves `runs/demo.json`.

```bash
pnpm ch09 --offline --resume demo --approve
```

A new process finishes the run. `--reject` sends the no back to the model.

## What changed

This folder is a full copy of `08-approval` plus this chapter's changes. See them with:

```bash
diff -ru typescript/08-approval typescript/09-pause-and-resume
```

The file list per chapter is in [`chapters.lock`](../../chapters.lock).
