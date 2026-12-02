# 11 · It’s in the binder

Chapter 11 of the series, article: [It’s in the binder](https://www.phillippbertram.de/en/blog/agent-skills-instructions-on-demand).

The shop writes its procedures down as skills: one folder per procedure with a `SKILL.md` file, in the [Agent Skills](https://agentskills.io) format. The assistant always sees the name and the description of each skill. It loads the procedure itself with the tool `activateSkill` when a request calls for it.

## Run it

```bash
pnpm ch11 --offline --id demo
```

A scripted run, without a key: the assistant loads the procedure for cancelling, looks the order up and pauses before the cancellation. Continue with `--resume demo --approve`.

```bash
pnpm ch11 "Can I still return my order A-0981?"
```

With the real model (needs a key): a question the second skill covers.

```bash
pnpm ch11 "My order A-1042 has not arrived yet. Where is it, and when should I expect it?"
```

A plain lookup. No procedure applies, so none should be loaded.

```bash
pnpm ch11:eval --offline
```

The eval of chapter 9 with two more cases: is a procedure loaded when it applies, and only then? Without `--offline` it asks the real model.

The skills here are text only. A skill may also carry scripts and other files, which need an agent that can read files and run code. This assistant cannot, so it gets a tool that loads the text.

## What changed

This folder is a full copy of `10-mcp` plus this chapter's changes. See them with:

```bash
diff -ru typescript/10-mcp typescript/11-skills
```

The file list per chapter is in [`chapters.lock`](../../chapters.lock).
