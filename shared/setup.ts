import OpenAI from 'openai';

// Reads OPENAI_API_KEY from the environment (see .env.example).
export const client = new OpenAI();
export const model = process.env.MODEL || 'gpt-5.2';

// Every step answers the same question, so the differences stay visible.
export const question =
  process.argv[2] ?? 'My order A-1042 has not arrived yet. Where is it, and can I still cancel it?';
