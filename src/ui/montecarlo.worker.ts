/**
 * Web Worker for Monte Carlo match-ups (see `montecarloPool.ts`). It loads Rapier as soon as it
 * starts, receives a setup per run (kept, with its nav grid and shot spots, while the setup doesn't
 * change), then seeds, and posts back one `MatchupSample` per match so the page can update live.
 */
import { initPhysics } from '../engine/sim/match.ts';
import type { GameDefinition } from '../engine/sim/types.ts';
import { findGame } from '../games/index.ts';
import { runMatchup, specKey, warmUp, type MonteCarloSpec } from './montecarlo.ts';
import { applyTuning } from './tuning.ts';
import type { WorkerReply, WorkerRequest } from './montecarloPool.ts';

// The project's lib is DOM (not WebWorker, which conflicts with it), so type just what we use.
const ctx = self as unknown as {
  postMessage(msg: unknown): void;
  onmessage: ((e: MessageEvent<WorkerRequest>) => void) | null;
};
const physics = initPhysics();
let key: string | null = null;
let spec: MonteCarloSpec | null = null;
let def: GameDefinition | null = null;
// Messages are handled in order: a 'run' never overtakes the 'init' before it.
let queue: Promise<void> = Promise.resolve();

const reply = (msg: WorkerReply) => ctx.postMessage(msg);

ctx.onmessage = (e) => {
  queue = queue.then(() => handle(e.data));
};

/** Loads `s` (once per distinct setup) and returns its tuned definition. */
async function prepare(s: MonteCarloSpec): Promise<GameDefinition> {
  await physics;
  const k = specKey(s);
  if (k !== key || !def) {
    const base = findGame(s.gameId);
    if (!base) throw new Error(`Unknown game '${s.gameId}'`);
    spec = s;
    def = applyTuning(base, s.tuning);
    key = k;
  }
  return def;
}

async function handle(msg: WorkerRequest): Promise<void> {
  try {
    if (msg.type === 'init') {
      await prepare(msg.spec);
      reply({ type: 'ready' });
    } else if (msg.type === 'warmup') {
      // Part of a match nobody reads, so the JIT has compiled the engine before the first real run.
      warmUp(await prepare(msg.spec), msg.spec);
    } else if (msg.type === 'run') {
      if (!spec || !def) throw new Error('worker not initialized');
      for (const seed of msg.seeds)
        reply({ type: 'sample', sample: runMatchup(def, spec, seed), run: msg.run });
      reply({ type: 'batch-done', run: msg.run });
    }
  } catch (err) {
    reply({ type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
}
