# The harness, built by hand

The second half of the series without a library: a loop with limits, tools that check their arguments, errors the model can recover from, approval, saved state, a scripted model, tests and an eval, in plain TypeScript on top of the `openai` package.

From chapter 5 on the series uses an agent SDK for all of this. This folder is the reference for readers who want to see how each part works underneath. The chapters point here:

| Chapter | In the SDK                                   | By hand, in this folder                                               |
| ------- | -------------------------------------------- | --------------------------------------------------------------------- |
| 5       | `run()`                                      | the loop in `harness.ts`, the model as a parameter in `provider.ts`   |
| 6       | `errorFunction`, `maxTurns`, `errorHandlers` | `parse` in `tools.ts`, `runTool` and the three limits in `harness.ts` |
| 7       | `needsApproval`, interruptions               | `needsApproval` and `check` in `tools.ts`, the pause in `runTool`     |
| 8       | `RunState` as text                           | `RunState` as plain JSON, `store.ts`                                  |
| 9       | `ScriptedModel`, tracing                     | `script.ts`, `harness.test.ts`, `eval.ts`                             |

The steps that led here, one folder per step, are in the git history under the tag `hand-built-chapters`.

## Run it

Works offline, without an API key.

```bash
pnpm extra:harness --offline --id demo
```

A scripted run that pauses before the cancellation, then `--resume demo --approve` (or `--reject`). Other scripts: `--scenario lookup`, `wrong-id`, `bad-arguments`, `endless`, `expensive`, `cancel-shipped`.

```bash
pnpm test
```

Runs these tests together with the tests of chapters 9 and 10.

```bash
pnpm extra:harness-eval --offline
```

The eval with the scripted model. Without `--offline` it asks the real model three questions (needs a key), and so does `pnpm extra:harness` without `--offline`.
