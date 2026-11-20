import { client, model, question } from '../shared/setup.ts';

const response = await client.responses.create({
  model,
  input: question,
});

console.log(response.output_text);
