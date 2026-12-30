import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import type { AgentInputItem } from '@openai/agents';

// A conversation that outlives the process. Chapter 8 saves one paused run as text. A chat has
// one more thing to keep: everything said before that run.
export type Saved = {
  // Everything said so far, with the tool calls and their results.
  history: AgentInputItem[];
  // A run that stopped at an action and waits for a decision, as the SDK writes it.
  paused?: string;
  // How many items at the start of the history the paused run did not get (--keep).
  unsent?: number;
};

const dir = new URL('./sessions/', import.meta.url);

// One file per chapter and customer. Nobody continues the conversation of someone else.
export function sessionFile(chapter: string, customerId: string, offline: boolean) {
  if (!/^[\w-]+$/.test(customerId)) throw new Error('A customer id may only contain letters.');
  const file = new URL(`${chapter}-${customerId}${offline ? '-offline' : ''}.json`, dir);
  return {
    name: `chat/sessions/${file.pathname.split('/').pop()}`,
    async load(): Promise<Saved | undefined> {
      try {
        return JSON.parse(await readFile(file, 'utf8'));
      } catch {
        return undefined;
      }
    },
    async save(saved: Saved) {
      await mkdir(dir, { recursive: true });
      await writeFile(file, JSON.stringify(saved, null, 2));
    },
    async clear() {
      await rm(file, { force: true });
    },
  };
}
