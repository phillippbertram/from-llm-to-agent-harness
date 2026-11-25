import { createInterface } from 'node:readline/promises';
import { tools } from '../07-approval/tools.ts';
import { loadPending, savePending, type PendingAction } from './pending.ts';

// Later, a person works through the queue. The agent run that proposed each action is over,
// so it never learns the decision. Continuing a run after a decision needs saved run state.
const terminal = createInterface({ input: process.stdin, output: process.stdout });
const later: PendingAction[] = [];

for (const action of await loadPending()) {
  const call = `${action.tool}(${JSON.stringify(action.args)})`;
  const answer = await terminal.question(`\n[${action.job}] Run ${call}? [y/n, Enter = later] `);
  const choice = answer.trim().toLowerCase();

  // No model reads the result any more, so it is printed for the person.
  if (choice === 'y') console.log(tools[action.tool]?.run(action.args));
  else if (choice !== 'n') later.push(action);
}

await savePending(later);
terminal.close();
console.log(`\n${later.length} action(s) left for later.`);
