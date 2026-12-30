# 13 · Ada gets her chat window

Chapter 13 of the series, article: [Ada gets her chat window](https://www.phillippbertram.de/en/blog/agent-chat-ui-and-streaming).

The agent of chapter 12 moves behind an HTTP endpoint, and its answer travels as a stream of events instead of one printed text. Two chat interfaces talk to that endpoint, and neither knows anything about the agent: a terminal UI that needs no interface code of our own, and a small web page in React. A question before an action travels the same way: the endpoint saves the paused run (chapter 8), the window shows two buttons, and the answer continues the run.

`index.ts` and everything it uses are the files of chapter 12, unchanged.

## Run it

```bash
pnpm ch13 --offline
```

Starts the endpoint at `http://localhost:8787/chat`. A script plays the model, without a key. It knows three things: ask where order A-1042 is, type `1042` without its prefix, or ask to cancel order A-1077. Leave it running and use a second terminal for the rest.

```bash
curl -N localhost:8787/chat -d '{"id":"demo","messages":[{"id":"1","role":"user","parts":[{"type":"text","text":"Where is my order A-1042?"}]}]}'
```

The stream carries each tool call, result and piece of text as it happens.

Try changing the message to `Please cancel A-1077`. The endpoint saves the paused run before it sends the approval request, so the window can answer immediately. A new message with the same chat ID gets HTTP 409 until you decide. If the save fails, the stream sends an error instead of a question.

```bash
pnpm ch13:tui
```

A chat in the terminal that talks to the endpoint. Esc or Ctrl+C ends it.

```bash
pnpm ch13:web
```

A chat window in the browser at `http://localhost:5173`, with a list of what the harness did next to it.

```bash
pnpm ch13
```

The endpoint with the real model (needs a key). Add `--as grace` to sign in as Grace.

## New in this chapter

- [`endpoint.ts`](endpoint.ts): the endpoint. It keeps the conversation, runs the agent with `stream: true`, saves a run that stops at an action and continues it after the decision.
- [`tui.ts`](tui.ts): the terminal UI, `runAgentTUI` from `@ai-sdk/tui` with a transport that points to the endpoint.
- [`web/`](web): the page, React with `useChat` from `@ai-sdk/react` and plain CSS.
- [`endpoint.test.ts`](endpoint.test.ts): the endpoint tested offline, with the requests a chat window sends.
