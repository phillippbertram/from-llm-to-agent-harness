# 07 · Did you mean to cancel that?

Chapter 7 of the series, article: [Did you mean to cancel that?](https://www.phillippbertram.de/en/blog/human-approval-for-agent-actions).

The assistant gets a tool that changes something: `cancelOrder`. The shop's rule is code in the tool, and a person has to say yes before the tool runs. The run comes back with an interruption, the program asks at a prompt and continues the run with the answer.

## Run it

Needs an OpenAI API key in `.env`.

```bash
pnpm ch07
```

Answer the prompt with `y` or `n`. A no goes back to the model as the result of the call.

```bash
pnpm ch07 "Please cancel my order A-1042."
```

An order that has shipped: the rule says no before anyone is asked.

## What changed

This folder is a full copy of `06-errors-and-limits` plus this chapter's changes. See them with:

```bash
diff -ru typescript/06-errors-and-limits typescript/07-approval
```

The file list per chapter is in [`chapters.lock`](../../chapters.lock).
