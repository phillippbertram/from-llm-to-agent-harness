import { mkdir, readFile, writeFile } from 'node:fs/promises';
import type { RunState } from './harness.ts';

// One JSON file per run. Enough to stop the process and continue later.
const dir = new URL('./runs/', import.meta.url);

// The id becomes a file name, so it may not contain anything that leaves the folder.
function file(id: string) {
  if (!/^[\w-]+$/.test(id)) throw new Error('A run id may only contain letters, digits, - and _.');
  return new URL(`${id}.json`, dir);
}

export async function save(state: RunState) {
  await mkdir(dir, { recursive: true });
  await writeFile(file(state.id), JSON.stringify(state, null, 2));
}

export async function load(id: string): Promise<RunState> {
  return JSON.parse(await readFile(file(id), 'utf8'));
}
