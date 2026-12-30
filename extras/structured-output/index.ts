import { Agent, ModelBehaviorError, run, type Model } from '@openai/agents';
import { ScriptedModel, assistantMessage } from '@openai/agents/testing';
import { z } from 'zod';
import { model } from '../../typescript/09-traces-and-tests/setup.ts';

// What our code wants to know about a message before anything else happens to it.
export const Request = z.object({
  intent: z.enum(['track', 'cancel', 'return', 'other']),
  // The order the customer names, or null when the message names none.
  orderId: z.string().nullable(),
});

// An agent without tools. `outputType` sends the schema along with the request, and
// `finalOutput` is then an object of that shape and no longer a text.
export const createSorter = (model: string | Model) =>
  new Agent({
    name: 'Sorter',
    instructions: 'Read one message from a customer of a coffee roastery and fill in the fields.',
    model,
    outputType: Request,
  });

const messages = [
  'My order A-1042 has not arrived yet. Where is it, and when should I expect it?',
  'Has my order A-1077 shipped yet? If not, please cancel it.',
  'The grinder arrived, but the handle is bent. Can I send it back?',
  'Do you sell decaf?',
];

// Offline a script plays the model: one reply per message, as the JSON text a model would send.
// The last one names an intent the schema does not have.
const script = [
  '{"intent":"track","orderId":"A-1042"}',
  '{"intent":"cancel","orderId":"A-1077"}',
  '{"intent":"return","orderId":null}',
  '{"intent":"question","orderId":null}',
];

const offline = process.argv.includes('--offline');
const typed = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
if (offline) console.log('(offline, a script plays the model)\n');

for (const [index, message] of (typed.length && !offline ? typed : messages).entries()) {
  const sorter = createSorter(
    offline ? new ScriptedModel([[assistantMessage(script[index])]]) : model,
  );
  console.log(`Ada: ${message}`);
  try {
    const { finalOutput } = await run(sorter, message);
    // Fields, checked against the schema. Code can branch on them without reading prose.
    console.log(`  intent: ${finalOutput?.intent}, orderId: ${finalOutput?.orderId}\n`);
  } catch (error) {
    // A reply that does not fit the schema never reaches our code as an answer.
    if (!(error instanceof ModelBehaviorError)) throw error;
    console.log(`  ${error.name}: ${error.message}\n`);
  }
}
