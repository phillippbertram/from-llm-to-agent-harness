import OpenAI from 'openai';

// Reads OPENAI_API_KEY from the environment (see .env.example).
export const client = new OpenAI();
export const model = process.env.MODEL || 'gpt-6.2-sol';
