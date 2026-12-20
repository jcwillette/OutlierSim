/**
 * The skill's Step 4 for one game, in one command:
 *
 *   npm run check -- --game <id> [--static | --quick] [--e2e] [--workers N]
 *
 * 1. `tsc --noEmit` and ESLint on the game's folder;
 * 2. the per-game tests for that game only (`GAME=<id>`: valid definition, idle match, bots
 *    score, every robot type drives, the bots' geometry audit, blue / red symmetry);
 *    (1 and 2 run side by side, each on its own core: ~5 s instead of ~10 s; their output is
 *    printed step by step once each finishes)
 * 3. `npm run plausibility` for it, written to `work/<id>/plausibility.md` (`--quick`: 6 matches at
 *    normal, about half a minute; otherwise 12 at easy / normal / hard; `--static` skips it: the
 *    first two steps alone, a few seconds, for the tight loop while a definition takes shape);
 * 4. with `--e2e`: a production build and the browser smoke test for that game alone.
 *
 * Stops at the first failing step and exits with its code.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { GAMES } from '../src/games/index.ts';

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const flag = (name: string) => process.argv.includes(`--${name}`);

interface Step {
  name: string;
  cmd: string[];
  env?: Record<string, string>;
}

/** Runs a step with its output captured (stdout and stderr in order), so steps can run at once. */
function runPiped(step: Step) {
  return new Promise<{ step: Step; status: number | null; output: string; secs: string }>((resolve) => {
    const t = performance.now();
    const chunks: Buffer[] = [];
    const child = spawn(step.cmd[0]!, step.cmd.slice(1), {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, ...step.env, ...(process.stdout.isTTY ? { FORCE_COLOR: '1' } : {}) },
    });
    child.stdout.on('data', (c: Buffer) => chunks.push(c));
    child.stderr.on('data', (c: Buffer) => chunks.push(c));
    child.on('close', (status, signal) =>
      resolve({
        step,
        status: status ?? (signal ? 1 : null),
        output: Buffer.concat(chunks).toString(),
        secs: ((performance.now() - t) / 1000).toFixed(1),
      }),
    );
  });
}

async function main() {
  const id = arg('game');
  if (!id) {
    console.error(
      `usage: npm run check -- --game <id> [--static | --quick] [--e2e]\nRegistered: ${GAMES.map((g) => g.definition.id).join(', ')}`,
    );
    process.exit(2);
  }
  if (!GAMES.some((g) => g.definition.id === id)) {
    console.error(
      `Unknown game '${id}'. Register it in src/games/index.ts (npm run new-game does). Registered: ${GAMES.map((g) => g.definition.id).join(', ')}`,
    );
    process.exit(2);
  }
  const quick = flag('quick');
  const staticOnly = flag('static');
  const workers = arg('workers');
  const tsx = ['node_modules/.bin/tsx'];
  // The static steps are single-threaded and independent: they run at once. The later ones use
  // every core themselves, so they run one after another.
  const staticSteps: Step[] = [
    { name: 'typecheck', cmd: ['node_modules/.bin/tsc', '--noEmit'] },
    { name: 'lint', cmd: ['node_modules/.bin/eslint', `src/games/${id}`] },
    {
      name: `per-game tests (GAME=${id})`,
      cmd: [
        'node_modules/.bin/vitest',
        'run',
        'tests/games.test.ts',
        'tests/audit.test.ts',
        'tests/symmetry.test.ts',
      ],
      env: { GAME: id },
    },
  ];
  const steps: Step[] = [];
  if (!staticOnly) {
    steps.push({
      name: quick ? 'plausibility (quick)' : 'plausibility',
      cmd: [
        ...tsx,
        'tools/plausibility.ts',
        '--game',
        id,
        ...(quick ? ['--matches', '6', '--difficulties', 'normal'] : []),
        ...(workers ? ['--workers', workers] : []),
        '--md',
        `work/${id}/plausibility.md`,
      ],
    });
  }
  if (flag('e2e')) {
    steps.push({ name: 'build', cmd: ['node_modules/.bin/vite', 'build'] });
    steps.push({ name: 'browser smoke test', cmd: ['node', 'tests/e2e/smoke.cjs', '--game', id] });
  }
  if (!existsSync(`work/${id}`)) mkdirSync(`work/${id}`, { recursive: true });
  const t0 = performance.now();
  const times: string[] = [];
  const results = await Promise.all(staticSteps.map(runPiped));
  for (const r of results) {
    console.log(`\n== ${r.step.name}: ${r.step.cmd.join(' ')}`);
    process.stdout.write(r.output);
    if (r.status !== 0) {
      console.error(`\nFAILED at ${r.step.name} after ${r.secs} s (exit ${r.status}).`);
      process.exit(r.status ?? 1);
    }
    times.push(`${r.step.name} ${r.secs} s`);
  }
  for (const step of steps) {
    const t = performance.now();
    console.log(`\n== ${step.name}: ${step.cmd.join(' ')}`);
    const r = spawnSync(step.cmd[0]!, step.cmd.slice(1), {
      stdio: 'inherit',
      env: { ...process.env, ...step.env },
    });
    const secs = ((performance.now() - t) / 1000).toFixed(1);
    if (r.status !== 0) {
      console.error(`\nFAILED at ${step.name} after ${secs} s (exit ${r.status ?? r.signal}).`);
      process.exit(r.status ?? 1);
    }
    times.push(`${step.name} ${secs} s`);
  }
  console.log(
    `\nAll checks passed for ${id} in ${((performance.now() - t0) / 1000).toFixed(0)} s: ${times.join(', ')}.`,
  );
  if (!staticOnly) console.log(`Plausibility report: work/${id}/plausibility.md`);
}

await main();
