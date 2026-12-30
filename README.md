# From LLM to agent harness

Companion code for the hands-on blog series [An agent walks into a coffee shop](https://www.phillippbertram.de/en/blog/series/agents-demystified) on phillippbertram.de. It starts with one call to a language model and ends with a small agent that looks up orders, asks before it cancels one, gets its tools from a server of their own, loads the shop's procedures when it needs them and only ever reaches the orders of the customer who is signed in, in twelve short chapters after a short history.

The series has two halves. Chapters 1 to 4 are plain TypeScript without an agent framework, so you can see what happens between your code and the model: a call, context, tools and the loop that makes it an agent. Chapter 5 builds the same agent with the OpenAI Agents SDK, and chapters 6 to 12 use it for what a product needs around the loop: errors and limits, approval, saved runs, traces and tests, tools on an MCP server, skills and permissions.

Article titles are linked as the chapters are published.

## One folder per chapter

Every chapter has its own folder with a finished, runnable state. A folder is a full copy of the one before it plus that chapter's changes, so you can open any chapter without reading the others, and the difference between two folders is exactly what a chapter adds:

```bash
diff -ru typescript/06-errors-and-limits typescript/07-approval
```

The series opens with a prologue without code, [Agent Smith doesn’t work here](https://www.phillippbertram.de/en/blog/what-is-an-ai-agent), as chapter 0, and closes with a chapter without code, [Here’s your receipt](https://www.phillippbertram.de/en/blog/agent-harness-recap-and-outlook). Chapter N always belongs to folder N.

| Chapter | Article                                                                                                 | Folder                                                    | Run         | API key    |
| ------- | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | ----------- | ---------- |
| 1       | [Where’s my order?](https://www.phillippbertram.de/en/blog/one-llm-call-one-answer)                     | [`01-first-call`](typescript/01-first-call)               | `pnpm ch01` | yes        |
| 2       | [Who told you that?](https://www.phillippbertram.de/en/blog/instructions-and-context)                   | [`02-context`](typescript/02-context)                     | `pnpm ch02` | yes        |
| 3       | [Let me look that up](https://www.phillippbertram.de/en/blog/llm-tool-calling)                          | [`03-tools`](typescript/03-tools)                         | `pnpm ch03` | yes        |
| 4       | [Anything else?](https://www.phillippbertram.de/en/blog/the-agent-loop)                                 | [`04-loop`](typescript/04-loop)                           | `pnpm ch04` | yes        |
| 5       | [Somebody already wrote this loop](https://www.phillippbertram.de/en/blog/agent-harness-and-sdk)        | [`05-sdk`](typescript/05-sdk)                             | `pnpm ch05` | yes        |
| 6       | [Return to sender](https://www.phillippbertram.de/en/blog/agent-tool-errors-and-turn-limits)            | [`06-errors-and-limits`](typescript/06-errors-and-limits) | `pnpm ch06` | yes        |
| 7       | [Did you mean to cancel that?](https://www.phillippbertram.de/en/blog/human-approval-for-agent-actions) | [`07-approval`](typescript/07-approval)                   | `pnpm ch07` | yes        |
| 8       | [We’ll hold that for you](https://www.phillippbertram.de/en/blog/agent-state-and-long-conversations)    | [`08-pause-and-resume`](typescript/08-pause-and-resume)   | `pnpm ch08` | yes        |
| 9       | [Today, a script plays the model](https://www.phillippbertram.de/en/blog/agent-traces-tests-and-evals)  | [`09-traces-and-tests`](typescript/09-traces-and-tests)   | `pnpm ch09` | or offline |
| 10      | [Tools from next door](https://www.phillippbertram.de/en/blog/tools-from-an-mcp-server)                 | [`10-mcp`](typescript/10-mcp)                             | `pnpm ch10` | or offline |
| 11      | [It’s in the binder](https://www.phillippbertram.de/en/blog/agent-skills)                               | [`11-skills`](typescript/11-skills)                       | `pnpm ch11` | or offline |
| 12      | [That’s not your order](https://www.phillippbertram.de/en/blog/agent-permissions-and-prompt-injection)  | [`12-security`](typescript/12-security)                   | `pnpm ch12` | or offline |
| 13      | [Ada gets her chat window](https://www.phillippbertram.de/en/blog/agent-chat-ui-and-streaming)          | [`13-chat-window`](typescript/13-chat-window)             | `pnpm ch13` | or offline |

### One chat for all of them

From chapter 5 on, [`chat/`](chat) wraps the agent of any chapter in the same conversation in the terminal: `pnpm chat 07` talks to the agent of chapter 7, `pnpm chat 09 --offline` needs no key. What the agent can do grows with the chapter, the chat around it stays the same. From chapter 8 on the conversation is kept in a file, and `--keep` or `--compact` send a long one shorter.

### The second half by hand

The second half of the series was first written without a library. That harness is still here, as a reference for how each part works underneath: [`extras/harness-by-hand`](extras/harness-by-hand), with its own scripted model, tests and eval. The steps that led to it, one folder per step, are in the git history under the tag `hand-built-chapters`.

## The example

A small online shop sells coffee, and an assistant answers the questions of its customers. The customer in every chapter is Ada, who is logged in, so the assistant may read her three orders: one delivered, one shipped and one still processing. In chapter 12 a second customer, Grace, joins her in the same order table. The shop, the orders and the policies are made up and live in `shop.ts`.

Chapters 1 to 6 answer the same question, so the differences stay visible: "My order A-1042 has not arrived yet. Where is it, and when should I expect it?" From chapter 7 on, the assistant can act: "Has my order A-1077 shipped yet? If not, please cancel it."

## Setup

You need Node.js 24 or newer (it runs TypeScript files directly) and pnpm.

```bash
pnpm install
```

Chapters 9 to 13 run offline, because a script can play the model there, and so does the harness built by hand:

```bash
pnpm ch09 --scenario wrong-id
```

Chapters 1 to 8 and every run with the real model need an OpenAI API key:

```bash
cp .env.example .env
```

Then add your `OPENAI_API_KEY` to `.env`. Chapters 1 to 4 use the `openai` package (`^7.60.0`) and its Responses API. Chapters 5 to 13 use the OpenAI Agents SDK (`@openai/agents` 0.25, with `zod` for its schemas), and chapter 10 adds `@modelcontextprotocol/server` 2.4 for the server. The default model is `gpt-6.2-sol`; set `MODEL` in `.env` to try another one. Answers differ from run to run.

The Agents SDK sends a trace of every run to OpenAI unless you turn that off. The chapters turn it off in `setup.ts`. Chapter 9 prints a trace in the terminal instead.

## Extras

Demos that the articles mention but that are not chapters of their own:

| Folder                                                 | Run                     | What it shows                                                                                                            |
| ------------------------------------------------------ | ----------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| [`extras/knowledge-cutoff`](extras/knowledge-cutoff)   | `pnpm extra:cutoff`     | The same question twice: from the model's training alone, and with the built-in web search tool.                         |
| [`extras/conversation`](extras/conversation)           | `pnpm extra:chat`       | A follow-up question with and without the earlier messages: a model keeps nothing between two requests.                  |
| [`extras/sdk-chat`](extras/sdk-chat)                   | `pnpm extra:sdk-chat`   | Chapter 5 as a chat in the terminal: each message is one run, and `result.history` carries the conversation to the next. |
| [`extras/structured-output`](extras/structured-output) | `pnpm extra:structured` | Chapter 9: an answer for code. Each message comes back as fields with a schema, not as free text.                        |
| [`extras/paste-everything`](extras/paste-everything)   | `pnpm extra:paste`      | Chapter 2 with too much or too little in the request: a whole order table, no date, other customers.                     |
| [`extras/workflow-vs-agent`](extras/workflow-vs-agent) | `pnpm extra:workflow`   | The same task twice: once the code decides the steps (workflow), once the model decides (agent).                         |
| [`extras/harness-by-hand`](extras/harness-by-hand)     | `pnpm extra:harness`    | Chapters 5 to 9 without a library: a small harness with limits, approval, saved runs, tests and an eval.                 |

Every demo with a command needs an API key, except `extras/harness-by-hand` and `extras/structured-output` with `--offline`. The web search is billed per call.

## Keeping the chapters honest

Thirteen copies of the same files drift apart easily. A few scripts prevent that, and `pnpm check` runs all of it without an API key:

| Command                 | What it does                                                                                                                                                                                                  |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm check:chapters`   | Compares every chapter with the one before it and fails when the result differs from [`chapters.lock`](chapters.lock). A fix that was not carried into the later chapters shows up here.                      |
| `pnpm propagate <file>` | Carries the uncommitted change of one chapter file into the same file of every later chapter, and stops where it does not fit.                                                                                |
| `pnpm check:runs`       | Replays every offline run of chapters 9 to 13, of the chat and of the harness built by hand, and compares the output with [`transcripts/`](transcripts). The terminal blocks in the articles are these files. |
| `pnpm test`             | The tests of chapters 9 to 13 and of the harness built by hand. A script plays the model in all of them.                                                                                                      |
| `pnpm eval --offline`   | The eval of chapter 9 with the scripted model. Without `--offline` it asks the real model.                                                                                                                    |
| `pnpm typecheck`        | TypeScript over all chapters.                                                                                                                                                                                 |

After an intended change, `pnpm check:chapters --write` and `pnpm check:runs --write` update the lock and the transcripts.

`pnpm record` runs every command that calls the API and writes what it printed to `recordings/<date>.md`. These are real, billed requests. `pnpm record ch01` records only one script, here the three requests of chapter 1.

## License

[MIT](LICENSE)

## Python

The examples are TypeScript for now. A `python/` folder with the same chapter names is planned.
