import RAPIER from '@dimforge/rapier3d-compat';

/**
 * Fast, exact access to rigid-body state.
 *
 * Reading a body's translation through Rapier costs about five JS↔WASM calls and two allocations,
 * and the bots read robot and piece positions millions of times per match. `Robot` and `Piece`
 * therefore cache what they read, tagged with `bodyEpoch`. The epoch advances on every physics
 * step and on every call of a `RigidBody` method that isn't a known pure read (`setTranslation`,
 * `applyImpulse`, `setBodyType`, …, from any code, tests included). So a cached value is always
 * exactly what Rapier would return: the cache changes speed, never results.
 *
 * The reads and writes the engine makes every step go through the helpers below, which pass the
 * same numbers to the same WASM entry points as Rapier's own wrappers, without the wrappers'
 * per-call allocations (a `RawVector` on the WASM heap plus a finalizer registration for every
 * write, a fresh JS vector for every read). Same values in, same physics out (ADR 0006;
 * `tests/speed.test.ts` checks each helper against the plain call).
 */
export let bodyEpoch = 0;

/** `RigidBody` methods that only read state. Every other method advances the epoch. */
const PURE_READS = new Set([
  'additionalPgsIterations',
  'additionalSolverIterations',
  'angularDamping',
  'angvel',
  'bodyType',
  'collider',
  'dominanceGroup',
  'effectiveAngularInertia',
  'effectiveInvMass',
  'effectiveWorldInvInertia',
  'gravityScale',
  'invMass',
  'invPrincipalInertia',
  'isCcdEnabled',
  'isDynamic',
  'isEnabled',
  'isFixed',
  'isKinematic',
  'isMoving',
  'isSleeping',
  'isSoftFrame',
  'isValid',
  'linearDamping',
  'linvel',
  'localCom',
  'mass',
  'nextRotation',
  'nextTranslation',
  'numColliders',
  'principalInertia',
  'principalInertiaLocalFrame',
  'rotation',
  'softBody',
  'softCcdPrediction',
  'softCluster',
  'translation',
  'userForce',
  'userTorque',
  'velocityAtPoint',
  'worldCom',
]);

/**
 * Scratch outputs for reads: `body.translation(SCRATCH_VEC)` fills the object in place instead of
 * allocating one. Use the result before the next read.
 */
export const SCRATCH_VEC: RAPIER.Vector3 = new RAPIER.Vector3(0, 0, 0);
export const SCRATCH_QUAT: RAPIER.Quaternion = new RAPIER.Quaternion(0, 0, 0, 1);

/** The parts of Rapier's raw (wasm-bindgen) layer the write helpers use. */
interface RawVectorLike {
  x: number;
  y: number;
  z: number;
}
interface RawBodySetLike {
  rbApplyImpulse(handle: number, impulse: RawVectorLike, wakeUp: boolean): void;
  rbSetAngvel(handle: number, angvel: RawVectorLike, wakeUp: boolean): void;
}
interface RawPipelineLike {
  step(...raws: unknown[]): void;
}

let rawVec: RawVectorLike | null = null;
/** One `RawVector` on the WASM heap, reused for every write (needs `RAPIER.init()` first). */
function rawVector(x: number, y: number, z: number): RawVectorLike {
  const v = (rawVec ??= RAPIER.VectorOps.intoRaw({ x: 0, y: 0, z: 0 }) as unknown as RawVectorLike);
  v.x = x;
  v.y = y;
  v.z = z;
  return v;
}
const rawSetOf = (b: RAPIER.RigidBody): RawBodySetLike => (b as unknown as { rawSet: RawBodySetLike }).rawSet;

/** `body.applyImpulse({ x, y, z }, true)` without the wrapper's allocations. */
export function applyImpulse(body: RAPIER.RigidBody, x: number, y: number, z: number): void {
  bodyEpoch++;
  rawSetOf(body).rbApplyImpulse(body.handle, rawVector(x, y, z), true);
}

/** `body.setAngvel({ x, y, z }, true)` without the wrapper's allocations. */
export function setAngvel(body: RAPIER.RigidBody, x: number, y: number, z: number): void {
  bodyEpoch++;
  rawSetOf(body).rbSetAngvel(body.handle, rawVector(x, y, z), true);
}

/** Wrap a prototype method so calling it first advances the epoch. */
function invalidating(proto: object, name: string): void {
  const d = Object.getOwnPropertyDescriptor(proto, name);
  if (!d || typeof d.value !== 'function') return;
  const original = d.value as (...args: unknown[]) => unknown;
  Object.defineProperty(proto, name, {
    ...d,
    value: function (this: unknown, ...args: unknown[]) {
      bodyEpoch++;
      return original.apply(this, args);
    },
  });
}

// Installed once, when the engine is first imported. Unknown (e.g. newer) methods count as writes.
for (const name of Object.getOwnPropertyNames(RAPIER.RigidBody.prototype))
  if (name !== 'constructor' && !PURE_READS.has(name)) invalidating(RAPIER.RigidBody.prototype, name);
invalidating(RAPIER.World.prototype, 'step');

/**
 * Rapier's WASM reads `performance.now()` a few times per step for its stage timers (profiler
 * counters nothing here reads). The clock is swapped for a constant during the step: the physics
 * never looks at it, so results are unchanged, and the calls become free.
 */
const clock = globalThis.performance as { now: () => number };
const ownNow = Object.getOwnPropertyDescriptor(clock, 'now');
const NO_CLOCK = () => 0;
function restoreClock(): void {
  if (ownNow) Object.defineProperty(clock, 'now', ownNow);
  else delete (clock as { now?: () => number }).now;
}

/** Each world's gravity as a `RawVector`, made once (the engine never changes gravity). */
const rawGravity = new WeakMap<RAPIER.World, RawVectorLike>();

/**
 * Advance the physics one step. Same as `world.step()` minus the soft-body bookkeeping Rapier 0.21
 * runs after every step (it walks every body and collider through JS↔WASM callbacks to pick up
 * bodies that soft bodies created or removed). The engine has no soft bodies, and bodies it creates
 * or removes are registered by those calls themselves, so the physics is identical. The pipeline is
 * called at the raw layer with a gravity vector made once, instead of one allocated per step.
 */
export function stepWorld(w: RAPIER.World): void {
  let g = rawGravity.get(w);
  if (!g) rawGravity.set(w, (g = RAPIER.VectorOps.intoRaw(w.gravity) as unknown as RawVectorLike));
  clock.now = NO_CLOCK;
  try {
    (w.physicsPipeline.raw as unknown as RawPipelineLike).step(
      g,
      w.integrationParameters.raw,
      w.islands.raw,
      w.broadPhase.raw,
      w.narrowPhase.raw,
      w.bodies.raw,
      w.colliders.raw,
      w.softBodies.raw,
      w.impulseJoints.raw,
      w.multibodyJoints.raw,
      w.ccdSolver.raw,
    );
  } finally {
    restoreClock();
  }
  bodyEpoch++;
}
