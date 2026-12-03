import { runAgent } from './agent.ts';
import { runWorkflow } from './workflow.ts';

const question =
  process.argv[2] ??
  'My order A-1042 has not arrived yet. Where is it, and when should I expect it?';

const calls = (count: number) => `(${count} model ${count === 1 ? 'call' : 'calls'})`;

// Same question, same model, same lookups. Only who decides the next step changes.
console.log(`${question}\n\nWorkflow: our code decides the steps`);
const workflow = await runWorkflow(question);
console.log(`\n${workflow.answer}\n${calls(workflow.modelCalls)}`);

console.log('\nAgent: the model decides the steps');
const agent = await runAgent(question);
console.log(`\n${agent.answer}\n${calls(agent.modelCalls)}`);
