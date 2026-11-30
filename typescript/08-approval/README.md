# 08 · Did you mean to cancel that?

Chapter 8 of the series, article: [Did you mean to cancel that?](https://www.phillippbertram.de/en/blog/agent-actions-wait-for-approval).

`cancelOrder` is the first tool that changes something. The shop's cancellation policy is a rule in code (`check`), and a person is asked before the action runs.

## Run it

Works offline, without an API key.

```bash
pnpm ch08 --offline
```

The scenario `cancel`: the program asks `[y/N]` before it cancels.

```bash
pnpm ch08 --scenario cancel-shipped
```

A shipped order is refused before anyone is asked.

## What changed

This folder is a full copy of `07-limits` plus this chapter's changes. See them with:

```bash
diff -ru typescript/07-limits typescript/08-approval
```

The file list per chapter is in [`chapters.lock`](../../chapters.lock).
