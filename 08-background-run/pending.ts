import { readFile, writeFile } from 'node:fs/promises';

export type PendingAction = { job: string; tool: string; args: Record<string, string> };

// Actions waiting for a person. A file is enough for a demo; a real system would use a database.
const file = new URL('pending.json', import.meta.url);

export async function loadPending(): Promise<PendingAction[]> {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch {
    return [];
  }
}

export async function savePending(actions: PendingAction[]) {
  await writeFile(file, JSON.stringify(actions, null, 2));
}
