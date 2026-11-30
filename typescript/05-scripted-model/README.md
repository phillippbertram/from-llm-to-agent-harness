# 05 · Today, a script plays the model

Chapter 5 of the series, article: [Today, a script plays the model](https://www.phillippbertram.de/en/blog/a-script-plays-the-model).

The model becomes a parameter. `provider.ts` is the real one, `script.ts` plays back fixed replies, and `harness.ts` holds the loop. From here on every run can be repeated offline and for free. With the real model, the log shows the tokens of every turn.

## Run it

Works offline, without an API key.

```bash
pnpm ch05 --offline
```

The scenario `lookup`: the same log every time.

```bash
pnpm ch05 --scenario bad-arguments
```

Arguments the tool cannot use. The third call is broken JSON and the program crashes.

```bash
pnpm ch05
```

The same harness with the real model (needs a key).

## What changed

This folder is a full copy of `04-loop` plus this chapter's changes. See them with:

```bash
diff -ru typescript/04-loop typescript/05-scripted-model
```

The file list per chapter is in [`chapters.lock`](../../chapters.lock).
