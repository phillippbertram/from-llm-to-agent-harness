# An answer for code: structured output

Everywhere else in this repository the model answers Ada in free text. Here the reader of the answer is our own code: an agent without tools reads one customer message and returns two fields, `intent` and `orderId`, checked against a zod schema (`outputType`).

Goes with [chapter 9](https://www.phillippbertram.de/en/blog/agent-traces-tests-and-evals).

```sh
pnpm extra:structured --offline
```

A script plays the model: four messages, four replies. The last reply names an intent the schema does not have, so the run ends with a `ModelBehaviorError` and no answer reaches our code.

```sh
pnpm extra:structured
pnpm extra:structured "Where is my parcel?"
```

The same four messages, or your own, with the real model (needs a key in `.env`).
