import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';

// One file per paused run. Enough to stop the process and continue later.
const dir = new URL('./runs/', import.meta.url);

// The id becomes a file name, so it may not contain anything that leaves the folder.
function file(id: string) {
  if (!/^[\w-]+$/.test(id)) throw new Error('A run id may only contain letters, digits, - and _.');
  return new URL(`${id}.json`, dir);
}

// `state` is the run as text, as the SDK writes it: the history so far and the open tool call.
export async function save(id: string, state: string) {
  await mkdir(dir, { recursive: true });
  await writeFile(file(id), state);
}

export async function load(id: string) {
  return readFile(file(id), 'utf8');
}

// A run that has continued must not be continued a second time.
export async function remove(id: string) {
  await rm(file(id), { force: true });
}
