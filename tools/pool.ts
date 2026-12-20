/**
 * A pool of Node worker threads for the tools: `runInWorkers` (main thread) hands jobs to workers
 * running the same script, which answer through `serveJobs`. Workers live for the whole run, so the
 * engine and Rapier load once per worker, not once per job, and the game's nav grid and shot spots
 * stay cached between a worker's jobs.
 *
 * In the worker script, at module top level:
 *
 *   serveJobs(MARK, (job: Job) => runJob(job), initPhysics);
 *
 * `MARK` keeps other importers of the script (test runners) from acting as workers.
 */
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

/** Every core, up to 16. */
export const defaultWorkers = (): number => Math.max(1, Math.min(16, availableParallelism()));

export interface PoolOptions<J> {
  /** Worker threads (default `defaultWorkers()`; never more than there are jobs). */
  workers?: number;
  /** Units of work a job is worth, for `progress` (default 1). */
  size?: (job: J) => number;
  /** Called after each finished job with the units done so far and the total. */
  progress?: (done: number, total: number) => void;
}

type Reply<R> = { result: R } | { error: string };

/**
 * Runs `jobs` in worker threads of `script` and returns their results in job order. Workers pull
 * jobs as they free up, so a slow job doesn't hold the others. The first failure rejects and
 * terminates every worker.
 */
export async function runInWorkers<J, R>(
  script: URL,
  mark: string,
  jobs: readonly J[],
  opts: PoolOptions<J> = {},
): Promise<R[]> {
  const n = Math.max(1, Math.min(opts.workers ?? defaultWorkers(), jobs.length));
  const size = opts.size ?? (() => 1);
  const total = jobs.reduce((t, j) => t + size(j), 0);
  const results = new Array<R>(jobs.length);
  const workers: Worker[] = [];
  let next = 0;
  let done = 0;
  try {
    await Promise.all(
      Array.from({ length: n }, async () => {
        const w = new Worker(script, { workerData: { mark } });
        workers.push(w);
        await new Promise<void>((resolve, reject) => {
          w.once('message', () => resolve());
          w.once('error', reject);
          w.once('exit', (code) => reject(new Error(`worker exited with code ${code} before it was ready`)));
        });
        while (next < jobs.length) {
          const i = next++;
          results[i] = await new Promise<R>((resolve, reject) => {
            const onMessage = (m: Reply<R>) => {
              w.off('error', onError);
              w.off('exit', onExit);
              if ('error' in m) reject(new Error(m.error));
              else resolve(m.result);
            };
            const onError = (e: unknown) => {
              w.off('message', onMessage);
              w.off('exit', onExit);
              reject(e);
            };
            const onExit = (code: number) => {
              w.off('message', onMessage);
              w.off('error', onError);
              reject(new Error(`worker exited with code ${code} during a job`));
            };
            w.once('message', onMessage);
            w.once('error', onError);
            w.once('exit', onExit);
            w.postMessage(jobs[i]);
          });
          done += size(jobs[i]!);
          opts.progress?.(done, total);
        }
      }),
    );
  } finally {
    await Promise.all(workers.map((w) => w.terminate()));
  }
  return results;
}

/**
 * The worker side. Call it at the script's top level: it does nothing in the main thread or in a
 * worker started by another tool (another `mark`). `init` runs once before the first job
 * (`initPhysics`, typically).
 */
export function serveJobs<J, R>(
  mark: string,
  run: (job: J) => R | Promise<R>,
  init?: () => Promise<unknown>,
): void {
  if (isMainThread) return;
  const data = workerData as { mark?: string } | null;
  if (data?.mark !== mark) return;
  const port = parentPort!;
  void (init ? init() : Promise.resolve()).then(() => {
    port.on('message', async (job: J) => {
      let reply: Reply<R>;
      try {
        reply = { result: await run(job) };
      } catch (e) {
        reply = { error: e instanceof Error ? (e.stack ?? e.message) : String(e) };
      }
      port.postMessage(reply);
    });
    port.postMessage('ready');
  });
}
