/**
 * Start a new season's module from the template, in one step (the skill's Step 3.1 and 3.7):
 *
 *   npm run new-game -- <year>-<slug> "<Game Name>"
 *
 * - copies `src/games/_template/` to `src/games/<id>/` with the id, year and name filled in;
 * - registers the game first in `src/games/index.ts` (newest first);
 * - makes `work/<id>/` (git-ignored) with the extraction checklist to fill in, next to where
 *   `tools/ingest-manual.sh` puts the manual.
 *
 * The scaffold registers a game that does not validate yet (its field has no size), so `npm test`
 * fails until the definition is filled in: run the per-game tests with `GAME=<id>` or
 * `npm run check -- --game <id>` meanwhile.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ID = /^(\d{4})-([a-z0-9]+(?:-[a-z0-9]+)*)$/;

/** `2027-foo-bar` -> `fooBar2027`: the import name in `src/games/index.ts`. */
export function importName(id: string): string {
  const m = ID.exec(id)!;
  const slug = m[2]!.replace(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase());
  return `${slug}${m[1]}`;
}

/** The files the scaffold writes, by path relative to `root`, from the template files it reads. */
export function scaffold(root: string, id: string, name: string): string[] {
  const m = ID.exec(id);
  if (!m) throw new Error(`Game id '${id}' must be <year>-<slug>, lowercase, e.g. 2027-rebuilt`);
  if (!name.trim()) throw new Error('Give the game a name, e.g. "REBUILT"');
  const year = m[1]!;
  const dir = join(root, 'src/games', id);
  if (existsSync(dir)) throw new Error(`${dir} already exists`);
  const template = join(root, 'src/games/_template');
  const fill = (text: string) =>
    text
      .replaceAll('<year>-<slug>', id)
      .replaceAll('year: 0,', `year: ${year},`)
      .replaceAll('<Game Name>', name)
      .replaceAll('<GAME NAME>', name.toUpperCase())
      .replaceAll('<game name>', name)
      .replaceAll('<YEAR>', year)
      .replaceAll('<year>', year)
      .replaceAll('<id>', id);
  const written: string[] = [];
  mkdirSync(dir, { recursive: true });
  for (const f of readdirSync(template)) {
    const out = join(dir, f);
    writeFileSync(out, fill(readFileSync(join(template, f), 'utf8')));
    written.push(out);
  }

  // Register it, newest first.
  const indexPath = join(root, 'src/games/index.ts');
  let index = readFileSync(indexPath, 'utf8');
  const importLine = `import { definition as ${importName(id)} } from './${id}/definition.ts';\n`;
  const lastImport = index.lastIndexOf('\nimport ');
  const importEnd = index.indexOf('\n', lastImport + 1) + 1;
  index = index.slice(0, importEnd) + importLine + index.slice(importEnd);
  const marker = 'export const GAMES: GameEntry[] = [\n';
  const at = index.indexOf(marker);
  if (at < 0) throw new Error(`${indexPath}: no GAMES list to register in`);
  const entry = `  // ${year} ${name}: built from its manual and reveal video; see its SOURCES.md.\n  { definition: ${importName(id)} },\n`;
  index = index.slice(0, at + marker.length) + entry + index.slice(at + marker.length);
  writeFileSync(indexPath, index);
  written.push(indexPath);

  // The work folder, with the checklist to fill in before writing code.
  const work = join(root, 'work', id);
  mkdirSync(work, { recursive: true });
  const checklist = join(root, '.claude/skills/frc-game-from-manual/extraction-checklist.md');
  if (existsSync(checklist) && !existsSync(join(work, 'checklist.md'))) {
    writeFileSync(join(work, 'checklist.md'), fill(readFileSync(checklist, 'utf8')));
    written.push(join(work, 'checklist.md'));
  }
  const gitignore = join(root, '.gitignore');
  if (existsSync(gitignore) && !/^work\/$/m.test(readFileSync(gitignore, 'utf8')))
    console.warn(`warning: ${gitignore} does not ignore work/; manuals and videos must never be committed`);
  return written;
}

function main() {
  const [id, ...rest] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  const name = rest.join(' ');
  if (!id || !name) {
    console.error('usage: npm run new-game -- <year>-<slug> "<Game Name>"');
    process.exit(2);
  }
  const written = scaffold(process.cwd(), id, name);
  console.log(`Created ${id} (${name}):`);
  for (const f of written) console.log(`  ${f.replace(`${process.cwd()}/`, '')}`);
  console.log(`
Next:
  tools/ingest-manual.sh work/${id}/manual.pdf ${id}      # then read work/${id}/manual/
  edit work/${id}/checklist.md, then src/games/${id}/definition.ts and SOURCES.md
  npm run check -- --game ${id} --quick                       # typecheck, lint, per-game tests, a quick plausibility run
`);
}

if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) main();
