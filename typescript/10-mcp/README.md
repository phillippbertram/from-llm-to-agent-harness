# 10 · Tools from next door

Chapter 10 of the series, article: [Tools from next door](https://www.phillippbertram.de/en/blog/tools-from-an-mcp-server).

The shop's tools move into an MCP server of their own (`server.ts`, written with `@modelcontextprotocol/server`). The assistant starts it as a child process, gets the two lookups from it and keeps one tool of its own: `cancelOrder` asks the customer first and then passes the call on to the server, where the shop's rule is checked.

The SDK version used here has no approval setting for a tool that comes from an MCP server. That is why the action is wrapped in a tool of this program.

## Run it

```bash
pnpm ch10 --offline --id demo
```

A scripted run through the server, without a key. It pauses before the cancellation.

```bash
pnpm ch10 --offline --resume demo --approve
```

Continues it.

```bash
pnpm ch10
```

The same with the real model (needs a key), then `--resume <id> --approve`.

```bash
pnpm ch10 --scenario lookup --trace
```

The trace now shows a step `mcp_tools`: the SDK asks the server for its tools before every turn.

## What changed

This folder is a full copy of `09-traces-and-tests` plus this chapter's changes. See them with:

```bash
diff -ru typescript/09-traces-and-tests typescript/10-mcp
```

The file list per chapter is in [`chapters.lock`](../../chapters.lock).
