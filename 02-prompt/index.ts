import { client, model, question } from '../shared/setup.ts';
import { instructions } from '../shared/instructions.ts';

const response = await client.responses.create({
  model,
  instructions,
  input: question,
});

console.log(response.output_text);
