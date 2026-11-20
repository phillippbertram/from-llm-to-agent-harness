# AI agent fundamentals

Code for the blog series [AI agent fundamentals](https://phillipp.io/en/blog/series/ai-agent-fundamentals) on phillipp.io. Every step is a small TypeScript file without an agent framework, so you can see what actually happens between your code and the model.

## Setup

You need Node.js 24 or newer (it runs TypeScript files directly) and an OpenAI API key.

```bash
pnpm install
cp .env.example .env   # then add your OPENAI_API_KEY
```

## Part 1: From a single LLM call to an agent

All four steps answer the same question, so the differences stay visible. Pass your own question as an argument if you like: `pnpm step:03 "Which projects used Flutter?"`.

| Step                                    | Run            | What changes                                                                                                   |
| --------------------------------------- | -------------- | -------------------------------------------------------------------------------------------------------------- |
| [01-completion](01-completion/index.ts) | `pnpm step:01` | One request, one answer. The model knows nothing about Phillipp.                                               |
| [02-prompt](02-prompt/index.ts)         | `pnpm step:02` | Instructions set role, tone and limits. Still no facts.                                                        |
| [03-context](03-context/index.ts)       | `pnpm step:03` | The portfolio goes into the request. Now the answer is right.                                                  |
| [04-tool-loop](04-tool-loop/index.ts)   | `pnpm step:04` | Only an index goes in. The model asks for details and project cards through tools, in a loop until it answers. |

Shared pieces live in [`shared/`](shared): the client and question, the instructions and a few projects from [phillipp.io](https://phillipp.io/en#portfolio).

The default model is `gpt-5.2`. Set `MODEL` in `.env` to try another one. Answers differ from run to run.
