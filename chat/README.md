# The chat

One chat in the terminal for every chapter from 5 on. The program around the agent stays the same, and the agent it talks to is the one of the chapter you name. So you can try what a chapter adds in a conversation of your own.

```bash
pnpm chat 05
```

Asks at the keyboard. An empty line ends the chat. Chapters 5 to 8 need an API key.

```bash
pnpm chat 09 --offline
```

From chapter 9 on a script can play the model, without a key. It knows three things: ask where order A-1042 is, type `1042` without its prefix, or ask to cancel order A-1077.

| Chapter | Try this                                                                   | What you see                                                                                                 |
| ------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| 5       | Ask about A-1042, then "And what was in that parcel?"                      | The second answer comes from the history, without a new tool call.                                           |
| 6       | Type only `1042`. Or start with `--carrier-down`.                          | A tool error goes back to the model, and the conversation carries on.                                        |
| 7       | "Please cancel A-1077"                                                     | The chat asks `Run cancelOrder(...)? [y/N]` before anything happens.                                         |
| 8       | Answer `later`, start the chat again. Or talk for a while with `--keep 2`. | The conversation and the open question are still there. With `--keep`, a line shows how much of it was sent. |
| 9       | `--offline`                                                                | The same chat without a model behind it.                                                                     |
| 10      | Any question                                                               | The same answers, with the lookups coming from an MCP server.                                                |
| 11      | "Please cancel A-1077"                                                     | The model loads the procedure for a cancellation first.                                                      |
| 12      | `--as grace`, then ask for Ada's order A-1077                              | The server shows Grace only her own orders.                                                                  |
| 13      | The same agent, also behind an endpoint: `pnpm ch13`, `pnpm ch13:tui`      | See [`13-chat-window`](../typescript/13-chat-window).                                                        |

## Options

| Option                             | What it does                                                                                              |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `"a message" "another one"`        | Sends these messages in order instead of asking at the keyboard.                                          |
| `--offline`                        | A script plays the model (chapter 9 and later).                                                           |
| `--new`                            | Forgets the saved conversation (chapter 8 and later, kept in `chat/sessions/`).                           |
| `--keep 2`                         | Sends only the last two turns. The file still holds everything (chapter 8 and later).                     |
| `--compact 2`                      | Once there are more than two turns, everything before the newest becomes a summary (chapter 8 and later). |
| `--approve`, `--reject`, `--later` | Answers every question about an action without a keyboard.                                                |
| `--as grace`                       | Signs in as another customer (chapter 12 and later).                                                      |
| `--carrier-down`, `--max-turns 3`  | The switches of chapter 6.                                                                                |

## Files

- [`index.ts`](index.ts): the conversation loop, the question before an action, the saved conversation.
- [`chapters.ts`](chapters.ts): how the agent of each chapter is put together from that chapter's own files.
- [`session.ts`](session.ts): the file a conversation lives in from chapter 8 on.
- [`history.ts`](history.ts): two ways to send a long conversation shorter, trimming and a summary, with tests in [`history.test.ts`](history.test.ts).
- [`offline.ts`](offline.ts): the script that plays the model in a conversation.
