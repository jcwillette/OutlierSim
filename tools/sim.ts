/**
 * Headless bot-vs-bot matches for plausibility checks (and the optional real-match comparison).
 *
 *   npm run sim -- --game 0000-reference --matches 20 [--seed 1] [--difficulty normal] [--json out.json]
 *   [--archetypes allround,turret,stacker]  (blue 1-3, mirrored for red)
 *   [--lineups blueId,redId]               (the game's `lineups` presets; overrides --archetypes)
 *   [--random]                               (deal robot types like the menu's random preset, every match)
 *   [--strategy balanced|max-cycles|early-endgame|aggressive]  (both alliances, unless a preset sets one)
 *   [--perfect]                              (no breakdowns or power losses)
 *   [--tuning tuning.json]                   (robot / station overrides, the menu's GameTuning format)
 *   [--workers N]                            (worker threads; default every core up to 16, 1 runs inline)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { isMainThread } from 'node:worker_threads';
import { attachBots, type Difficulty } from '../src/engine/ai/bot.ts';
import {
  Match,
  initPhysics,
  type AllianceResult,
  type AllianceStrategy,
  type MatchResult,
  type RobotRole,
} from '../src/engine/sim/index.ts';
import type { GameDefinition } from '../src/engine/sim/types.ts';
import { GAMES, findGame } from '../src/games/index.ts';
import { defaultLineup, resolveLineup } from '../src/ui/lineup.ts';
import { dealRng } from '../src/ui/montecarlo.ts';
import { applyTuning } from '../src/ui/tuning.ts';
import { defaultWorkers, runInWorkers, serveJobs } from './pool.ts';

function arg(name: string, fallback?: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
}

export interface SimSummary {
  game: string;
  matches: number;
  difficulty: Difficulty;
  /** Per alliance-match, both alliances pooled (meaningful when both play the same setup). */
  stats: Record<string, { mean: number; sd: number; min: number; max: number }>;
  /** The same per alliance: for a head-to-head (`--lineups a,b`) read these, not the pooled ones. */
  bySide: Record<'blue' | 'red', { stats: SimSummary['stats']; rpRates: Record<string, number> }>;
  rpRates: Record<string, number>;
  /** Share of matches each alliance won, and ties (the app's win-probability screen does this live). */
  winRates: { blue: number; red: number; tie: number };
  targetMeans: Record<string, { auto: number; teleop: number }>;
  endgameMeans: Record<string, number>;
  /** Share of robots that broke down / had a mechanism failure, recoveries, and power losses per robot. */
  reliability: {
    breakdownRate: number;
    /** Of the robots that broke down, the share that came back online. */
    breakdownRecoveryRate: number;
    mechFailRate: number;
    /** Of the robots whose mechanisms failed, the share that got them working again. */
    mechRecoveryRate: number;
    stallsPerRobot: number;
  };
  wallMs: number;
}

const summarize = (xs: number[]) => {
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, xs.length - 1));
  return { mean: +mean.toFixed(2), sd: +sd.toFixed(2), min: Math.min(...xs), max: Math.max(...xs) };
};

type SimOptions = Parameters<typeof runSims>[2] & object;

/** One bot-vs-bot match of `runSims`' setup. */
function playMatch(def: GameDefinition, opts: SimOptions, seed: number): MatchResult {
  const difficulty = opts.difficulty ?? 'normal';
  const archetypes: Record<number, string> = {};
  opts.archetypes?.forEach((a, k) => {
    archetypes[k] = a;
    archetypes[k + 3] = a;
  });
  const roles: Record<number, RobotRole> = {};
  const strategies: Partial<Record<'blue' | 'red', AllianceStrategy>> = {};
  opts.lineups?.forEach((id, side) => {
    const lineup = def.lineups?.find((l) => l.id === id);
    if (!lineup)
      throw new Error(`Unknown lineup '${id}'. Known: ${(def.lineups ?? []).map((l) => l.id).join(', ')}`);
    lineup.robots.forEach((slot, k) => {
      archetypes[side * 3 + k] = slot.archetype;
      if (slot.role) roles[side * 3 + k] = slot.role;
    });
    if (lineup.strategy) strategies[side === 0 ? 'blue' : 'red'] = lineup.strategy;
  });
  if (opts.random) {
    const dealt = resolveLineup(def, defaultLineup(), null, dealRng(seed));
    Object.assign(archetypes, dealt.archetypes);
    Object.assign(roles, dealt.roles);
  }
  for (const a of ['blue', 'red'] as const) strategies[a] ??= opts.strategy ?? 'balanced';
  const m = new Match(def, { seed, archetypes, breakdowns: opts.breakdowns ?? true });
  attachBots(m, { partners: difficulty, opponents: difficulty, playerId: null, roles, strategies });
  return m.runToEnd();
}

interface SimJob {
  gameId: string;
  opts: SimOptions;
  seeds: number[];
}

/** Set in `workerData` by `runSims`, so only its own workers run jobs (not test runners). */
const WORKER_MARK = 'outliersim-sim';

serveJobs<SimJob, MatchResult[]>(
  WORKER_MARK,
  (job) => {
    const base = findGame(job.gameId)!;
    const def = job.opts.tuning ? applyTuning(base, job.opts.tuning) : base;
    return job.seeds.map((seed) => playMatch(def, job.opts, seed));
  },
  initPhysics,
);

export async function runSims(
  gameId: string,
  matches: number,
  opts: {
    seed?: number;
    difficulty?: Difficulty;
    archetypes?: string[];
    /** Lineup preset ids [blue, red] from the game's `lineups`. */
    lineups?: [string, string];
    /**
     * Deal each alliance three different robot types every match, like the menu's random preset
     * (`dealRng(seed)`, so a match replays in the app). Overrides `archetypes` and `lineups`.
     */
    random?: boolean;
    strategy?: AllianceStrategy;
    /** Robots can break down / lose power (default true). */
    breakdowns?: boolean;
    /** Robot-type / station overrides (`GameTuning`, display units). */
    tuning?: unknown;
    /** Worker threads (default every core up to 16). 1 plays the matches in this thread. */
    workers?: number;
  } = {},
): Promise<{ summary: SimSummary; results: MatchResult[] }> {
  await initPhysics();
  const found = findGame(gameId);
  if (!found)
    throw new Error(`Unknown game '${gameId}'. Known: ${GAMES.map((g) => g.definition.id).join(', ')}`);
  const def = opts.tuning ? applyTuning(found, opts.tuning) : found;
  const difficulty = opts.difficulty ?? 'normal';
  const t0 = performance.now();
  const seeds = Array.from({ length: matches }, (_, i) => (opts.seed ?? 1) + i);
  const workers = Math.max(1, Math.min(opts.workers ?? defaultWorkers(), Math.ceil(matches / 2)));
  let results: MatchResult[];
  if (workers <= 1) {
    results = seeds.map((seed) => playMatch(def, opts, seed));
  } else {
    // Jobs of a few seeds each, so every worker stays busy to the end. Results come back in seed
    // order, so the summary is the same however the work was split.
    const chunk = Math.max(1, Math.min(10, Math.ceil(matches / (workers * 3))));
    const jobs: SimJob[] = [];
    for (let i = 0; i < seeds.length; i += chunk)
      jobs.push({ gameId, opts: { ...opts, workers: 1 }, seeds: seeds.slice(i, i + chunk) });
    const got = await runInWorkers<SimJob, MatchResult[]>(new URL(import.meta.url), WORKER_MARK, jobs, {
      workers,
      size: (job) => job.seeds.length,
    });
    results = got.flat();
  }
  // Each alliance-match is one sample (both alliances play the same game).
  const sides = results.flatMap((r) => [r.blue, r.red]);
  const scoreStats = (ss: AllianceResult[]): SimSummary['stats'] => ({
    total: summarize(ss.map((s) => s.score)),
    auto: summarize(ss.map((s) => s.breakdown.auto)),
    teleop: summarize(ss.map((s) => s.breakdown.teleop)),
    endgame: summarize(ss.map((s) => s.breakdown.endgame)),
    penalty: summarize(ss.map((s) => s.breakdown.penalty)),
  });
  const stats: SimSummary['stats'] = {
    ...scoreStats(sides),
    margin: summarize(results.map((r) => Math.abs(r.blue.score - r.red.score))),
  };
  const bonusRates = (ss: AllianceResult[]) => {
    const out: Record<string, number> = {};
    for (const s of ss)
      for (const k of Object.keys(s.rpBreakdown)) out[k] = +((out[k] ?? 0) + 1 / ss.length).toFixed(4);
    return out;
  };
  const bySide = {
    blue: { stats: scoreStats(results.map((r) => r.blue)), rpRates: bonusRates(results.map((r) => r.blue)) },
    red: { stats: scoreStats(results.map((r) => r.red)), rpRates: bonusRates(results.map((r) => r.red)) },
  };
  const winRates = {
    blue: +(results.filter((r) => r.blue.won).length / results.length).toFixed(3),
    red: +(results.filter((r) => r.red.won).length / results.length).toFixed(3),
    tie: +(results.filter((r) => !r.blue.won && !r.red.won).length / results.length).toFixed(3),
  };
  const rpRates: Record<string, number> = {};
  for (const s of sides)
    for (const k of Object.keys(s.rpBreakdown)) rpRates[k] = (rpRates[k] ?? 0) + 1 / sides.length;
  const targetMeans: SimSummary['targetMeans'] = {};
  for (const s of sides) {
    for (const [id, c] of Object.entries(s.targetCounts)) {
      const base = id.replace(/\.(blue|red)$/, '');
      const t = (targetMeans[base] ??= { auto: 0, teleop: 0 });
      t.auto += c.auto / sides.length;
      t.teleop += c.teleop / sides.length;
    }
  }
  const endgameMeans: Record<string, number> = {};
  for (const s of sides)
    for (const [k, n] of Object.entries(s.endgame))
      endgameMeans[k] = (endgameMeans[k] ?? 0) + n / sides.length;
  const robots = results.flatMap((r) => r.robots);
  const share = (n: number, d: number) => +(d ? n / d : 0).toFixed(3);
  const broke = robots.filter((r) => r.brokeDownAt !== null);
  const mech = robots.filter((r) => r.mechFailedAt !== null);
  const reliability = {
    breakdownRate: share(broke.length, robots.length),
    breakdownRecoveryRate: share(broke.filter((r) => r.recoveredAt !== null).length, broke.length),
    mechFailRate: share(mech.length, robots.length),
    mechRecoveryRate: share(mech.filter((r) => r.mechFixedAt !== null).length, mech.length),
    stallsPerRobot: +(robots.reduce((a, r) => a + r.stalls, 0) / robots.length).toFixed(3),
  };
  return {
    summary: {
      game: gameId,
      matches,
      difficulty,
      stats,
      bySide,
      rpRates,
      winRates,
      targetMeans,
      endgameMeans,
      reliability,
      wallMs: Math.round(performance.now() - t0),
    },
    results,
  };
}

async function main() {
  const game = arg('game', GAMES[0]!.definition.id)!;
  const matches = Number(arg('matches', '10'));
  const { summary } = await runSims(game, matches, {
    seed: Number(arg('seed', '1')),
    difficulty: (arg('difficulty', 'normal') as Difficulty) ?? 'normal',
    ...(arg('archetypes') ? { archetypes: arg('archetypes')!.split(',') } : {}),
    ...(arg('lineups') ? { lineups: arg('lineups')!.split(',') as [string, string] } : {}),
    random: process.argv.includes('--random'),
    ...(arg('strategy') ? { strategy: arg('strategy') as AllianceStrategy } : {}),
    breakdowns: !process.argv.includes('--perfect'),
    ...(arg('tuning') ? { tuning: JSON.parse(readFileSync(arg('tuning')!, 'utf8')) as unknown } : {}),
    ...(arg('workers') ? { workers: Number(arg('workers')) } : {}),
  });
  const json = arg('json');
  if (json) writeFileSync(json, JSON.stringify(summary, null, 2));
  console.log(`${summary.game}: ${summary.matches} matches (${summary.difficulty}) in ${summary.wallMs} ms`);
  const lineups = arg('lineups')?.split(',');
  if (lineups && lineups[0] !== lineups[1]) {
    // A head-to-head: pooling the two alliances would mix two different setups.
    for (const side of ['blue', 'red'] as const) {
      console.log(`${side} (${lineups[side === 'blue' ? 0 : 1]}):`);
      console.table(summary.bySide[side].stats);
      console.log('  RP rates:', summary.bySide[side].rpRates);
    }
  } else console.table(summary.stats);
  console.log('Pieces scored per alliance per match (mean):');
  console.table(summary.targetMeans);
  console.log('Endgame actions per alliance per match (mean):', summary.endgameMeans);
  console.log('RP rates per alliance:', summary.rpRates);
  const w = summary.winRates;
  console.log(
    `Wins: blue ${(w.blue * 100).toFixed(1)}%, red ${(w.red * 100).toFixed(1)}%, tie ${(w.tie * 100).toFixed(1)}%`,
  );
  const rel = summary.reliability;
  const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
  console.log(
    `Reliability: ${pct(rel.breakdownRate)} of robots broke down (${pct(rel.breakdownRecoveryRate)} came back), ` +
      `${pct(rel.mechFailRate)} had a mechanism failure (${pct(rel.mechRecoveryRate)} fixed), ` +
      `${rel.stallsPerRobot.toFixed(2)} power losses per robot`,
  );
}

if (isMainThread && import.meta.url === `file://${process.argv[1]}`) void main();
