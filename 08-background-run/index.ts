import type { ResponseInputItem } from 'openai/resources/responses/responses';
import { client, model } from '../shared/setup.ts';
import { instructions } from '../shared/instructions.ts';
import { orders, policies } from '../shared/shop.ts';
import { definitions, tools } from '../07-approval/tools.ts';
import { jobs, type Job } from './jobs.ts';
import { loadPending, savePending } from './pending.ts';

// Level 5: the same agent, but nobody is at the keyboard while it runs.
const index = orders.map((order) => `- ${order.id}, placed on ${order.placedOn}`).join('\n');
const context = `Shop policies:\n${policies.join('\n')}\n\nOrders of the customer, Ada:\n${index}`;
const system = `${instructions}\n\nYou work through customer emails in the background. Nobody reads along. End with one short line for the log.\n\n${context}`;
const MAX_TURNS = 5;
const pending = await loadPending();

async function runJob(job: Job) {
  const email = `From: ${job.from}\nSubject: ${job.subject}\n\n${job.body}`;
  const input: ResponseInputItem[] = [{ role: 'user', content: email }];

  for (let turn = 1; ; turn++) {
    if (turn > MAX_TURNS) throw new Error(`No answer after ${MAX_TURNS} turns.`);

    const response = await client.responses.create({
      model,
      instructions: system,
      input,
      tools: definitions,
    });
    input.push(...(response.output as ResponseInputItem[]));

    const calls = response.output.filter((item) => item.type === 'function_call');
    if (calls.length === 0) return response.output_text;

    for (const call of calls) {
      const tool = tools[call.name];
      if (!tool) throw new Error(`Unknown tool: ${call.name}`);
      const args = JSON.parse(call.arguments);

      // There is no one to ask right now, so an action goes into the queue instead of running.
      if (tool.action) pending.push({ job: job.id, tool: call.name, args });
      const result = tool.action
        ? { queued: true, note: 'A person will review this later.' }
        : tool.run(args);

      input.push({
        type: 'function_call_output',
        call_id: call.call_id,
        output: JSON.stringify(result),
      });
    }
  }
}

for (const job of jobs) {
  try {
    console.log(`${job.id}: ${await runJob(job)}`);
  } catch (error) {
    // One failed job must not stop the others. Note it and move on.
    console.log(`${job.id}: failed, ${error instanceof Error ? error.message : error}`);
  }
}

await savePending(pending);
console.log(`\n${pending.length} action(s) waiting. Review them with: pnpm step:08:review`);
