import type { GameDefinition } from '../engine/sim/types.ts';
import { runMatchup, type MatchupSample, type MonteCarloSpec } from './montecarlo.ts';

/**
 * Runs Monte Carlo match-ups in parallel Web Workers (one headless match takes ~0.5-0.9 s, so 1000
 * on one thread would take over ten minutes). Workers pull seeds one at a time from a shared queue,
 * so a slow core doesn't hold up the end of the run. Without Worker support it falls back to the
 * main thread, one match per task so the page stays responsive.
 *
 * A `MonteCarloPool` keeps the workers between runs: starting one costs about 0.7 s (the bundle,
 * Rapier's WASM, then the game's nav grid and shot spots on the first match), which the first result
 * of every run used to wait for. The pool hands a run as many workers as it asks for, creating the
 * missing ones, takes them back when the run ends, and terminates idle ones after `idleMs`.
 */

/**
 * Default worker count: every logical core, up to 16. The page itself is nearly idle during a run
 * (it only redraws when a match-up finishes), so it doesn't need a core of its own: on 4 cores, 4
 * workers did 19 % more match-ups per second than 3, and 6 were no faster than 4.
 */
export function defaultThreads(cores: number): number {
  return Math.max(1, Math.min(16, cores));
}

export type WorkerRequest =
  | { type: 'init'; spec: MonteCarloSpec }
  /** Play one throwaway match of `spec` (no reply): warms the worker's JIT before the first run. */
  | { type: 'warmup'; spec: MonteCarloSpec }
  /** Play these seeds for run `run`; every reply for them carries the same `run`. */
  | { type: 'run'; seeds: number[]; run: number };
export type WorkerReply =
  | { type: 'ready' }
  | { type: 'sample'; sample: MatchupSample; run: number }
  | { type: 'batch-done'; run: number }
  | { type: 'error'; message: string };

/** The part of `Worker` the pool uses (lets tests pass a fake). */
export interface WorkerLike {
  postMessage(msg: WorkerRequest): void;
  terminate(): void;
  onmessage: ((e: MessageEvent<WorkerReply>) => void) | null;
  onerror: ((e: ErrorEvent) => void) | null;
}

const defaultWorker = (): WorkerLike =>
  new Worker(new URL('./montecarlo.worker.ts', import.meta.url), { type: 'module' }) as unknown as WorkerLike;

/** Workers kept warm between runs. */
export class MonteCarloPool {
  private idle: WorkerLike[] = [];
  private busy = new Set<WorkerLike>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private readonly warmed = new WeakSet<WorkerLike>();

  constructor(
    private readonly make: () => WorkerLike = defaultWorker,
    /** Idle workers are terminated this long after the last run ends (default 90 s). */
    readonly idleMs = 90_000,
  ) {}

  /** Workers alive right now. */
  get size(): number {
    return this.idle.length + this.busy.size;
  }

  /**
   * Starts workers ahead of a run, so its first result doesn't wait for them to load. With `spec`,
   * each new worker also plays one throwaway match of it: a fresh worker's first match takes two
   * to three times as long as the next (the JIT is cold; building the game's nav grid and shot
   * spots is only ~0.1 s of that), and this moves that wait to while the menu is open. A warm-up
   * changes no result: every match is its own world, and the caches hold static geometry.
   */
  warm(n: number, spec?: MonteCarloSpec): void {
    while (this.size < n) this.idle.push(this.make());
    if (spec)
      for (const w of this.idle) {
        if (this.warmed.has(w)) continue;
        this.warmed.add(w);
        w.postMessage({ type: 'warmup', spec });
      }
    this.touch();
  }

  /** Takes `n` workers (creating the missing ones). A run gets exclusive use until `release`. */
  acquire(n: number): WorkerLike[] {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const out: WorkerLike[] = [];
    while (out.length < n) {
      const w = this.idle.pop() ?? this.make();
      this.busy.add(w);
      out.push(w);
    }
    return out;
  }

  /** Returns workers to the pool. Those still mid-match finish it; `MonteCarloRun` ignores the reply. */
  release(workers: WorkerLike[]): void {
    for (const w of workers) {
      if (!this.busy.delete(w)) continue;
      w.onmessage = null;
      w.onerror = null;
      this.idle.push(w);
    }
    this.touch();
  }

  /** Terminates a worker that failed; the next run gets a fresh one. */
  discard(w: WorkerLike): void {
    this.busy.delete(w);
    this.idle = this.idle.filter((x) => x !== w);
    w.terminate();
  }

  /** Terminates every worker (before a match starts, so it has the cores). */
  dispose(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    for (const w of [...this.idle, ...this.busy]) w.terminate();
    this.idle = [];
    this.busy.clear();
  }

  private touch(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = this.idle.length
      ? setTimeout(() => {
          this.timer = null;
          for (const w of this.idle) w.terminate();
          this.idle = [];
        }, this.idleMs)
      : null;
  }
}

export interface RunOptions {
  /** Match-ups to play (counting `prior`), or the cap when `until` ends the run. */
  total: number;
  /** Seed of the first new match-up; match-up i uses `baseSeed + i`. */
  baseSeed: number;
  /** The spec's game with its tuning applied (used by the main-thread fallback). */
  def: GameDefinition;
  /** Called after every finished match-up and when the run ends. */
  onUpdate: (run: MonteCarloRun) => void;
  /** Worker count (default: `defaultThreads(navigator.hardwareConcurrency)`). */
  threads?: number;
  /** Workers to borrow (kept warm between runs). Without one the run makes and terminates its own. */
  pool?: MonteCarloPool;
  /** Worker factory for a run without a pool; null forces the main-thread fallback. */
  makeWorker?: (() => WorkerLike) | null;
  /** Samples of an earlier run of the same spec, which this run extends. */
  prior?: MatchupSample[];
  /** Ends the run (as 'done') once this holds, checked after every match-up. */
  until?: (samples: MatchupSample[]) => boolean;
}

let nextRunId = 1;

export class MonteCarloRun {
  readonly samples: MatchupSample[];
  state: 'running' | 'done' | 'stopped' | 'error' = 'running';
  error: string | null = null;
  readonly threads: number;
  readonly startedAt = performance.now();
  finishedAt: number | null = null;
  /** True when the matches run on the main thread (no Worker support). */
  readonly inline: boolean;
  /** True when `until` decides the end (the total is only a cap). */
  readonly adaptive: boolean;
  /** Tells this run's replies from a stopped run's, on a worker both used. */
  readonly id = nextRunId++;
  private next = 0;
  private readonly workers: WorkerLike[] = [];
  private readonly pool: MonteCarloPool | null;

  constructor(
    readonly spec: MonteCarloSpec,
    private readonly opts: RunOptions,
  ) {
    this.samples = opts.prior ? [...opts.prior] : [];
    this.adaptive = !!opts.until;
    this.pool = opts.pool ?? null;
    const make =
      opts.makeWorker === undefined
        ? typeof Worker === 'undefined'
          ? null
          : defaultWorker
        : opts.makeWorker;
    const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
    this.inline = !this.pool && make === null;
    const left = Math.max(1, opts.total - this.samples.length);
    this.threads = this.inline ? 1 : Math.max(1, Math.min(left, opts.threads ?? defaultThreads(cores)));
    if (this.samples.length >= opts.total || (this.adaptive && opts.until!(this.samples))) {
      setTimeout(() => this.end('done'), 0);
      return;
    }
    if (this.inline) {
      setTimeout(() => this.inlineStep(), 0);
      return;
    }
    const workers = this.pool ? this.pool.acquire(this.threads) : Array.from({ length: this.threads }, make!);
    for (const w of workers) {
      w.onmessage = (e) => this.onReply(w, e.data);
      w.onerror = (e) => this.fail(e.message || 'worker failed to load');
      w.postMessage({ type: 'init', spec });
      this.workers.push(w);
    }
  }

  get total(): number {
    return this.opts.total;
  }

  /** Seed the next match-up would get: where a run that extends this one starts. */
  get nextSeed(): number {
    return this.opts.baseSeed + this.next;
  }

  /** Wall-clock seconds so far (or for the whole run, once it has ended). */
  get elapsedSec(): number {
    return ((this.finishedAt ?? performance.now()) - this.startedAt) / 1000;
  }

  /** Match-ups this run played itself (not counting `prior`). */
  get played(): number {
    return this.samples.length - (this.opts.prior?.length ?? 0);
  }

  /** Rough seconds left, from the rate so far (null until a match-up has finished, or adaptive). */
  get etaSec(): number | null {
    if (!this.played || this.state !== 'running' || this.adaptive) return null;
    return (this.elapsedSec / this.played) * (this.total - this.samples.length);
  }

  stop(): void {
    if (this.state !== 'running') return;
    this.end('stopped');
  }

  private takeSeed(): number | null {
    if (this.state !== 'running' || this.samples.length + this.outstanding() >= this.total) return null;
    return this.opts.baseSeed + this.next++;
  }

  /** Seeds handed out whose match-up hasn't come back (so the run never plays past its total). */
  private outstanding(): number {
    return this.next - this.played;
  }

  private onReply(w: WorkerLike, msg: WorkerReply): void {
    if (this.state !== 'running') return;
    if (msg.type === 'error') {
      this.pool?.discard(w);
      return this.fail(msg.message);
    }
    if (msg.type !== 'ready' && msg.run !== this.id) return; // a stopped run's leftover
    if (msg.type === 'sample') {
      this.samples.push(msg.sample);
      if (this.samples.length >= this.total || this.opts.until?.(this.samples)) return this.end('done');
      this.opts.onUpdate(this);
      return;
    }
    // 'ready' or 'batch-done': hand out the next seed (or let the worker idle).
    const seed = this.takeSeed();
    if (seed !== null) w.postMessage({ type: 'run', seeds: [seed], run: this.id });
  }

  private inlineStep(): void {
    const seed = this.takeSeed();
    if (seed === null) return;
    try {
      this.samples.push(runMatchup(this.opts.def, this.spec, seed));
    } catch (err) {
      return this.fail(err instanceof Error ? err.message : String(err));
    }
    if (this.samples.length >= this.total || this.opts.until?.(this.samples)) return this.end('done');
    this.opts.onUpdate(this);
    setTimeout(() => this.inlineStep(), 0);
  }

  private fail(message: string): void {
    if (this.state !== 'running') return;
    this.error = message;
    this.end('error');
  }

  private end(state: 'done' | 'stopped' | 'error'): void {
    this.state = state;
    this.finishedAt = performance.now();
    if (this.pool) this.pool.release(this.workers);
    else for (const w of this.workers) w.terminate();
    this.workers.length = 0;
    this.opts.onUpdate(this);
  }
}
