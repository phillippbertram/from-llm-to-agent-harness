import { customers } from './shop.ts';

// Who is asking. In a real shop the login answers that before the assistant reads a word: the
// shop checks a password or a token and keeps the customer in a session. Nothing the customer
// types into the chat can change it.
export type Session = { customerId: string; name: string };

// A stand-in for that login: `--as grace` signs in as Grace, and without it the customer is Ada.
// It is a flag of this demo, not a way to log in.
export function signIn(args: string[]): Session {
  const id = args.includes('--as') ? args[args.indexOf('--as') + 1] : 'ada';
  const customer = customers.find((customer) => customer.id === id);
  if (!customer) {
    console.error(`Unknown customer "${id}". Use one of: ${customers.map((c) => c.id).join(', ')}.`);
    process.exit(1);
  }
  return { customerId: customer.id, name: customer.name };
}
