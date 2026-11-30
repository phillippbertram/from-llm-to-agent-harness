import { client, model } from './setup.ts';

// One question goes to the model, with nothing else. Pass your own as an argument.
const question =
  process.argv[2] ??
  'My order A-1042 has not arrived yet. Where is it, and when should I expect it?';

const response = await client.responses.create({
  model,
  input: question,
});

console.log(response.output_text);

// What the call cost. A model reads and writes tokens, pieces of text of a few characters each,
// and both directions are counted and billed.
const { input_tokens, output_tokens } = response.usage ?? {};
console.log(`\n(${input_tokens} input tokens, ${output_tokens} output tokens)`);
