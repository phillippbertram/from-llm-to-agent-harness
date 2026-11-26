import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Carries the uncommitted change of one chapter file into the same file of every later chapter.
//
//   pnpm propagate typescript/06-tool-errors/tools.ts
//
// Later chapters may have changed the file themselves, so the change is merged, not copied.
// The script stops at the first chapter where that does not work and leaves the conflict
// markers in that file. The later files must have no uncommitted changes of their own.
const root = fileURLToPath(new URL('..', import.meta.url));
const git = (args: string[], input?: string) =>
  spawnSync('git', args, { cwd: root, encoding: 'utf8', input });

const match = /^typescript\/(\d\d-[^/]+)\/(.+)$/.exec(process.argv[2] ?? '');
if (!match) {
  console.error('Usage: pnpm propagate typescript/<chapter>/<file>');
  process.exit(1);
}
const [path, chapter, file] = match;

const patch = git(['diff', 'HEAD', '--', path]).stdout;
if (!patch) {
  console.error(`${path} has no uncommitted change.`);
  process.exit(1);
}

const later = readdirSync(`${root}/typescript`)
  .filter((name) => /^\d\d-/.test(name) && name > chapter)
  .sort();

for (const next of later) {
  const target = `typescript/${next}/${file}`;
  if (!existsSync(`${root}/${target}`)) {
    console.log(`${next}: has no ${file}, stopping here.`);
    break;
  }
  // The same patch, addressed to the later chapter. --3way merges it with that chapter's version.
  const applied = git(['apply', '--3way', '-'], patch.replaceAll(path, target));
  if (applied.status !== 0) {
    console.error(`${next}: the change does not fit ${target}. Resolve it by hand.`);
    console.error(applied.stderr.trim());
    process.exit(1);
  }
  console.log(`${next}: updated ${file}`);
}
console.log('Done. Run `pnpm check` next.');
