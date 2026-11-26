# 06 · Errors go back to the model

Chapter 6 of the series, article: [Errors go back to the model](https://www.phillippbertram.de/en/blog/tool-errors-go-back-to-the-model).

Tools check their arguments with `parse`, and every failure goes back to the model as a result it can read and act on.

## Run it

Works offline, without an API key.

```bash
pnpm ch06 --scenario wrong-id
```

The error lists the valid order ids, and the next call is right.

```bash
pnpm ch06 --scenario bad-arguments
```

No crash any more, but the run only ends when the cap throws.

## What changed

This folder is a full copy of `05-scripted-model` plus this chapter's changes. See them with:

```bash
diff -ru typescript/05-scripted-model typescript/06-tool-errors
```

The file list per chapter is in [`chapters.lock`](../../chapters.lock).
