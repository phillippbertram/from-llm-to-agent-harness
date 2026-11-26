import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Every chapter folder is a full copy of the one before it, plus that chapter's changes.
// This script compares each chapter with the previous one and describes the difference in
// chapters.lock: per file "=" (identical), "+" (new), "-" (removed) or "~" (changed, with
// added and removed lines). The lock is committed.
//
//   pnpm check:chapters           fails when the folders no longer match the lock
//   pnpm check:chapters --write   updates the lock after an intended change
//
// A fix in one chapter that was not carried into the later copies shows up here:
// a file that was "=" in the next chapter turns into "~".
const root = fileURLToPath(new URL('..', import.meta.url));
const base = join(root, 'typescript');
const lockFile = join(root, 'chapters.lock');

// Chapter READMEs describe their own chapter, and run files are created by the programs.
const ignored = (name: string) => name === 'README.md' || name === 'runs';

function files(dir: string, prefix = ''): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => !ignored(entry.name))
    .flatMap((entry) =>
      entry.isDirectory()
        ? files(join(dir, entry.name), `${prefix}${entry.name}/`)
        : [`${prefix}${entry.name}`],
    );
}

// Added and removed lines between two files, counted by git.
function changed(before: string, after: string) {
  const { stdout } = spawnSync('git', ['diff', '--no-index', '--numstat', before, after], {
    encoding: 'utf8',
  });
  const [added, removed] = stdout.split('\t');
  return `+${added} -${removed}`;
}

const chapters = readdirSync(base)
  .filter((name) => /^\d\d-/.test(name))
  .sort();

const lines: string[] = [];
let previous: string | undefined;
for (const chapter of chapters) {
  lines.push(chapter);
  const now = files(join(base, chapter));
  const before = previous ? files(join(base, previous)) : [];
  for (const name of [...new Set([...before, ...now])].sort()) {
    const a = previous ? join(base, previous, name) : '';
    const b = join(base, chapter, name);
    if (!now.includes(name)) lines.push(`  - ${name}`);
    else if (!before.includes(name)) lines.push(`  + ${name}`);
    else if (readFileSync(a, 'utf8') === readFileSync(b, 'utf8')) lines.push(`  = ${name}`);
    else lines.push(`  ~ ${name}  ${changed(a, b)}`);
  }
  previous = chapter;
}
const lock = `${lines.join('\n')}\n`;

if (process.argv.includes('--write')) {
  writeFileSync(lockFile, lock);
  console.log(`Wrote chapters.lock (${chapters.length} chapters).`);
} else {
  const committed = existsSync(lockFile) ? readFileSync(lockFile, 'utf8') : '';
  if (committed === lock) {
    console.log(`chapters.lock matches (${chapters.length} chapters).`);
  } else {
    const expected = new Set(committed.split('\n'));
    const actual = new Set(lock.split('\n'));
    // A file line alone does not say which chapter it belongs to, so print the chapter with it.
    let chapter = '';
    console.error('The chapter folders no longer match chapters.lock:\n');
    for (const line of lock.split('\n')) {
      if (!line.startsWith(' ')) chapter = line;
      else if (!expected.has(line)) console.error(`  ${chapter}: now   ${line.trim()}`);
    }
    for (const line of committed.split('\n')) {
      if (!line.startsWith(' ')) chapter = line;
      else if (!actual.has(line)) console.error(`  ${chapter}: was   ${line.trim()}`);
    }
    console.error(
      '\nCarry a fix into the later chapters with `pnpm propagate <file>`,\n' +
        'or accept an intended change with `pnpm check:chapters --write`.',
    );
    process.exit(1);
  }
}
