import { client, model, question } from '../shared/setup.ts';
import { instructions } from '../shared/instructions.ts';
import { projects } from '../shared/portfolio.ts';

// Everything the model may use goes into the request, as plain text.
const facts = projects.map((p) => `- ${p.title} (${p.years}, ${p.role}): ${p.summary}`).join('\n');

const response = await client.responses.create({
  model,
  instructions: `${instructions}\n\nAnswer only from these projects:\n${facts}`,
  input: question,
});

console.log(response.output_text);
