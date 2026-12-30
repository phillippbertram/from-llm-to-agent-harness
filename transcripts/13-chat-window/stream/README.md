# The stream of chapter 13, captured

What the endpoint sends to a chat window, as `curl -N` prints it. Captured on 30 December 2026 from the offline endpoint (`pnpm ch13 --offline`, a script plays the model, no request to a model), three requests to the same conversation `demo`, in this order:

1. `1-message.txt`: the message "Where is my order A-1042?".
2. `2-action.txt`: the message "Please cancel A-1077". The stream ends with `tool-approval-request`.
3. `3-decision.txt`: the decision, a yes for `call_4_6` with the approval id `call_4`. The request bodies are the ones `endpoint.test.ts` sends.

Between 2 and 3, a new message ("Never mind.") got the status 409 and no stream.

`pnpm check:runs` does not replay these files, because the ids after `message-` and `text-` are new in every run. Everything else is the same each time. Capture them again after a change to `endpoint.ts`.
