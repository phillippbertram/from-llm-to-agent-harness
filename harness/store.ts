import { mkdir, readFile, writeFile } from 'node:fs/promises';
import type { RunState } from './harness.ts';

// One JSON file per run. Enough to stop the process and continue later.
const dir = new URL('./runs/', import.meta.url);

export async function save(state: RunState) {
  await mkdir(dir, { recursive: true });
  await writeFile(new URL(`${state.id}.json`, dir), JSON.stringify(state, null, 2));
}

export async function load(id: string): Promise<RunState> {
  return JSON.parse(await readFile(new URL(`${id}.json`, dir), 'utf8'));
}
