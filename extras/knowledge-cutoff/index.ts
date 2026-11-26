import { client, model } from '../../typescript/01-first-call/setup.ts';

// The answer to this question changes after a model's training has ended.
const question = process.argv[2] ?? 'Which Node.js version is the latest LTS release?';

// 1. From training alone: the model only has what it read before its knowledge cutoff.
const fromTraining = await client.responses.create({
  model,
  input: question,
});
console.log(`From training alone:\n${fromTraining.output_text}`);

// 2. Same model, same question, plus web search. The model decides whether to search.
const withSearch = await client.responses.create({
  model,
  tools: [{ type: 'web_search' }],
  input: question,
});
console.log(`\nWith web search:\n${withSearch.output_text}`);

// What the model searched for: the newer facts came from the web, not from its training.
for (const item of withSearch.output) {
  if (item.type === 'web_search_call' && item.action.type === 'search') {
    console.log(`searched: ${(item.action.queries ?? []).join(' | ')}`);
  }
}
