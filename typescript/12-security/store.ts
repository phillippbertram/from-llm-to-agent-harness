import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';

// One file per paused run. Enough to stop the process and continue later.
const dir = new URL('./runs/', import.meta.url);

// The id becomes a file name, so it may not contain anything that leaves the folder.
function file(id: string) {
  if (!/^[\w-]+$/.test(id)) throw new Error('A run id may only contain letters, digits, - and _.');
  return new URL(`${id}.json`, dir);
}

// A paused run belongs to the customer who started it. `state` is the run as text, as the SDK
// writes it: the history so far and the open tool call.
export type Saved = { customerId: string; state: string };

export async function save(id: string, saved: Saved) {
  await mkdir(dir, { recursive: true });
  await writeFile(file(id), JSON.stringify(saved));
}

// Only the customer who started a run may continue it. For anyone else it does not exist,
// just like an order of someone else.
export async function load(id: string, customerId: string): Promise<Saved | undefined> {
  try {
    const saved: Saved = JSON.parse(await readFile(file(id), 'utf8'));
    return saved.customerId === customerId ? saved : undefined;
  } catch {
    return undefined;
  }
}

// A run that has continued must not be continued a second time.
export async function remove(id: string) {
  await rm(file(id), { force: true });
}
