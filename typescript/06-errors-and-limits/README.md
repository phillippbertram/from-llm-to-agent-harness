# 06 · Errors go back to the model

Chapter 6 of the series, article: [Errors go back to the model](https://www.phillippbertram.de/en/blog/tool-errors-go-back-to-the-model).

What happens when a tool call fails, and when a run does not end. An unknown order comes back as an error that names the valid ids. A tool that throws tells the model what to do next and keeps the raw error in our log. A slow tool gets a timeout, a made-up tool comes back as an error, and a run that uses up its turns ends with an answer instead of an exception.

## Run it

Needs an OpenAI API key in `.env`.

```bash
pnpm ch06 "Where is my order 1042?"
```

An order id without its prefix.

```bash
pnpm ch06 --carrier-down
```

The carrier's service fails. The model is told what it can still say.

```bash
pnpm ch06 --max-turns 2
```

A run that is cut short: the question needs three turns and gets two.

Wrong argument types and broken JSON cannot be shown on demand with a real model. Chapter 9 lets a script play the model for that.

The SDK has no token budget. This chapter prints what a run used; a limit would be a check of our own.

## What changed

This folder is a full copy of `05-sdk` plus this chapter's changes. See them with:

```bash
diff -ru typescript/05-sdk typescript/06-errors-and-limits
```

The file list per chapter is in [`chapters.lock`](../../chapters.lock).
