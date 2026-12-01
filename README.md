# From LLM to agent harness

Companion code for the hands-on blog series [An agent walks into a coffee shop](https://www.phillippbertram.de/en/blog/series/agents-demystified) on phillippbertram.de. It starts with one call to a language model and ends with a small agent harness, in ten short chapters after a short history. The chapters are plain TypeScript without an agent framework, so you can see what happens between your code and the model.

Article titles are linked as the chapters are published.

## One folder per chapter

Every chapter has its own folder with a finished, runnable state. A folder is a full copy of the one before it plus that chapter's changes, so you can open any chapter without reading the others, and the difference between two folders is exactly what a chapter adds:

```bash
diff -ru typescript/06-tool-errors typescript/07-limits
```

[`typescript/10-harness`](typescript/10-harness) is the finished harness.

The series opens with a prologue without code, [Agent Smith doesn’t work here](https://www.phillippbertram.de/en/blog/from-machine-learning-to-agents), as chapter 0, and closes with a chapter without code, What the SDK does for you now. Chapter N always belongs to folder N.

| Chapter | Article                                                                                                                  | Folder                                                  | Run         | API key |
| ------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------- | ----------- | ------- |
| 1       | [One call later, where’s my coffee?](https://www.phillippbertram.de/en/blog/one-llm-call-one-answer)                     | [`01-first-call`](typescript/01-first-call)             | `pnpm ch01` | yes     |
| 2       | The order number was in the prompt. The order wasn’t.                                                                    | [`02-context`](typescript/02-context)                   | `pnpm ch02` | yes     |
| 3       | Let me look that up                                                                                                      | [`03-tools`](typescript/03-tools)                       | `pnpm ch03` | yes     |
| 4       | The loop: now it is an agent                                                                                             | [`04-loop`](typescript/04-loop)                         | `pnpm ch04` | yes     |
| 5       | Today, a script plays the model                                                                                          | [`05-scripted-model`](typescript/05-scripted-model)     | `pnpm ch05` | no      |
| 6       | Errors go back to the model                                                                                              | [`06-tool-errors`](typescript/06-tool-errors)           | `pnpm ch06` | no      |
| 7       | Know when to stop                                                                                                        | [`07-limits`](typescript/07-limits)                     | `pnpm ch07` | no      |
| 8       | Did you mean to cancel that?                                                                                             | [`08-approval`](typescript/08-approval)                 | `pnpm ch08` | no      |
| 9       | Ada can wait. The process can exit.                                                                                      | [`09-pause-and-resume`](typescript/09-pause-and-resume) | `pnpm ch09` | no      |
| 10      | The finished harness                                                                                                     | [`10-harness`](typescript/10-harness)                   | `pnpm ch10` | no      |

## The example

A small online shop sells coffee, and an assistant answers the questions of its customers. The customer in every chapter is Ada, who is logged in, so the assistant may read her three orders: one delivered, one shipped and one still processing. The shop, the orders and the policies are made up and live in `shop.ts`.

Chapters 1 to 7 answer the same question, so the differences stay visible: "My order A-1042 has not arrived yet. Where is it, and when should I expect it?" From chapter 8 on, the assistant can act: "Has my order A-1077 shipped yet? If not, please cancel it."

## Setup

You need Node.js 24 or newer (it runs TypeScript files directly) and pnpm.

```bash
pnpm install
```

Chapters 5 to 10 run offline, because a script can play the model:

```bash
pnpm ch07 --scenario endless
```

Chapters 1 to 4 and every run with the real model need an OpenAI API key:

```bash
cp .env.example .env
```

Then add your `OPENAI_API_KEY` to `.env`. The code uses the `openai` package (`^7.60.0`) and its Responses API. The default model is `gpt-6.2-sol`; set `MODEL` in `.env` to try another one. Answers differ from run to run.

## Extras

Demos that the articles mention but that are not steps on the way to the harness:

| Folder                                                 | Run                   | What it shows                                                                                           |
| ------------------------------------------------------ | --------------------- | ------------------------------------------------------------------------------------------------------- |
| [`extras/knowledge-cutoff`](extras/knowledge-cutoff)   | `pnpm extra:cutoff`   | The same question twice: from the model's training alone, and with the built-in web search tool.        |
| [`extras/conversation`](extras/conversation)           | `pnpm extra:chat`     | A follow-up question with and without the earlier messages: a model keeps nothing between two requests. |
| [`extras/paste-everything`](extras/paste-everything)   | `pnpm extra:paste`    | Chapter 2 with too much or too little in the request: a whole order table, no date, other customers.    |
| [`extras/workflow-vs-agent`](extras/workflow-vs-agent) | `pnpm extra:workflow` | The same task twice: once the code decides the steps (workflow), once the model decides (agent).        |
| [`extras/with-an-sdk`](extras/with-an-sdk)             | `pnpm extra:sdk`      | The assistant of chapter 10 again with the OpenAI Agents SDK, to see what such a library takes over.    |
| [`extras/skills`](extras/skills)                       | a file to read        | A skill for cancelling a coffee order: written steps an agent loads when a request calls for them.      |

Every demo with a command needs an API key. The web search is billed per call. `extras/with-an-sdk` is the only code here that uses an agent library (`@openai/agents`, with `zod` for its schemas).

## Keeping the chapters honest

Ten copies of the same files drift apart easily. Three scripts prevent that, and `pnpm check` runs all of it without an API key:

| Command                 | What it does                                                                                                                                                                             |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm check:chapters`   | Compares every chapter with the one before it and fails when the result differs from [`chapters.lock`](chapters.lock). A fix that was not carried into the later chapters shows up here. |
| `pnpm propagate <file>` | Carries the uncommitted change of one chapter file into the same file of every later chapter, and stops where it does not fit.                                                           |
| `pnpm check:runs`       | Replays every offline run of every chapter and compares the output with [`transcripts/`](transcripts). The terminal blocks in the articles are these files.                              |
| `pnpm test`             | The tests of the finished harness.                                                                                                                                                       |
| `pnpm eval --offline`   | The eval of chapter 10 with the scripted model. Without `--offline` it asks the real model.                                                                                              |
| `pnpm typecheck`        | TypeScript over all chapters.                                                                                                                                                            |

After an intended change, `pnpm check:chapters --write` and `pnpm check:runs --write` update the lock and the transcripts.

`pnpm record` runs every command that calls the API and writes what it printed to `recordings/<date>.md`. These are real, billed requests. `pnpm record ch01` records only one script, here the three requests of chapter 1.

## License

[MIT](LICENSE)

## Python

The examples are TypeScript for now. A `python/` folder with the same chapter names is planned.
