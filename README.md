# AI agent fundamentals

Code for the blog series [AI agent fundamentals](https://phillipp.io/en/blog/series/ai-agent-fundamentals) on phillipp.io. Every step is a small TypeScript file without an agent framework, so you can see what actually happens between your code and the model.

## The example

A small online shop sells coffee, and an assistant answers the questions of its customers. The customer in every step is Ada, who is logged in, so the assistant may read her three orders: one delivered, one shipped and one still processing. The shop, the orders and the policies are made up and live in [`shared/shop.ts`](shared/shop.ts).

## Setup

You need Node.js 24 or newer (it runs TypeScript files directly), pnpm and an OpenAI API key.

```bash
pnpm install
cp .env.example .env   # then add your OPENAI_API_KEY
```

The code uses the `openai` package (`^7.60.0` in [`package.json`](package.json)) and its Responses API. The default model is `gpt-5.2`, set in [`shared/setup.ts`](shared/setup.ts). Set `MODEL` in `.env` to try another one. Answers differ from run to run.

Shared pieces live in [`shared/`](shared): the client, the model and the default question, the instructions, and the sample data of the shop.

## Part 1: Why a language model is not an agent yet

| Step                                  | Run            | What it shows                                                                                          |
| ------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------ |
| [00-knowledge](00-knowledge/index.ts) | `pnpm step:00` | The same question twice: once from the model's training alone, once with the built-in web search tool. |

## Part 2: From a single LLM call to an agent

All four steps answer the same question, so the differences stay visible: "My order A-1042 has not arrived yet. Where is it, and can I still cancel it?" Pass your own question as an argument if you like: `pnpm step:03 "Can I still cancel order A-1077?"`.

| Step                                    | Run            | What changes                                                                                                                                                  |
| --------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [01-completion](01-completion/index.ts) | `pnpm step:01` | One request, one answer. The model has never seen Ada's orders.                                                                                               |
| [02-prompt](02-prompt/index.ts)         | `pnpm step:02` | Instructions set role, tone and limits. Still no facts.                                                                                                       |
| [03-context](03-context/index.ts)       | `pnpm step:03` | The orders, the shipment and the policies go into the request as plain text.                                                                                  |
| [04-tool-loop](04-tool-loop/index.ts)   | `pnpm step:04` | Only the policies and a list of order ids go in. Details come through two tools, `getOrder` and `trackShipment`, in a loop that runs until the model answers. |

The tracking id is only in the result of `getOrder`, so tracking the shipment takes two lookups in a row.

## Part 3: What makes an agent, and when a workflow is enough

| Step                                                  | Run            | What changes                                                                                                                                    |
| ----------------------------------------------------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| [05-workflow-vs-agent](05-workflow-vs-agent/index.ts) | `pnpm step:05` | The same question twice: once our code decides the steps (workflow), once the model decides (agent). Both print how many model calls they made. |

## Part 4: From contextual chat to proactive agents

| Step                                                  | Run                                        | What changes                                                                                                                       |
| ----------------------------------------------------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| [06-structured-output](06-structured-output/index.ts) | `pnpm step:06`                             | Text in, data out: one call turns a customer email into a support ticket that follows a JSON schema.                               |
| [07-approval](07-approval/index.ts)                   | `pnpm step:07`                             | `getOrder` reads, `cancelOrder` acts. The action waits for a yes in the terminal before it runs. In this demo it only prints.      |
| [08-background-run](08-background-run/index.ts)       | `pnpm step:08`, then `pnpm step:08:review` | Nobody watches the run over three customer emails. Actions go into a queue file, and a person decides later in a separate command. |

## Part 5: The agent harness: what makes agents reliable

This part shows what a harness does when a run goes wrong. It uses the harness from part 6 with a scripted model, so every command works without an API key and prints the same log every time. Each scenario is a short script in [`harness/scripted-model.ts`](harness/scripted-model.ts).

| Run                                            | What it shows                                                                                                                                                                  |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm harness:offline`                         | The scenario `demo`: a wrong order id, a tool error that lists the valid ids, the lookup, then a pause, because `cancelOrder` needs approval. The run is saved as a JSON file. |
| `pnpm harness:offline --resume <id> --approve` | Continues the saved run in a new process. With `--reject` instead, the no goes back to the model as a tool result.                                                             |
| `pnpm harness:endless`                         | The scripted model keeps asking for a tool and never answers. The run stops at the turn limit.                                                                                 |
| `pnpm harness:bad-arguments`                   | Three tool calls in a row fail because of their arguments. The run gives up.                                                                                                   |

The last two are short for `pnpm harness:offline --scenario endless` and `pnpm harness:offline --scenario bad-arguments`.

## Part 6: Building a minimal agent harness

| Folder              | Run                    | What it shows                                                                                                  |
| ------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------- |
| [harness](harness/) | `pnpm harness:offline` | The harness with a scripted model: a loop with limits, tools that check their arguments, a pause for approval. |
|                     | `pnpm harness`         | The same harness with the OpenAI model.                                                                        |
|                     | `pnpm test:harness`    | Tests for the loop, tool errors, approval and every scenario, without a key.                                   |

The tools are `getOrder` and `cancelOrder`. The default question is "Has my order A-1077 shipped yet? If not, please cancel it."

## Without an API key

```bash
pnpm harness:offline                            # scenario demo, pauses for approval
pnpm harness:offline --resume <id> --approve    # or --reject
pnpm harness:endless
pnpm harness:bad-arguments
pnpm test:harness
pnpm typecheck
```

## Recording real runs

```bash
pnpm record
```

This runs every step that calls the OpenAI API, one after another: steps 00 to 08, the review of step 08 and the harness with the real model. It answers every approval prompt with `y` and writes everything the commands printed to `runs/<date>.md`, one section per command with the model and the date. A step that fails is recorded with its error, and the next one still runs.

The recorder makes real requests with your API key. It empties the queue of step 08 before it starts, and a second recording on the same day replaces the file.
