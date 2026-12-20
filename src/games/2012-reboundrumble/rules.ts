import type { Alliance, GameRules, RobotInfo, RulesContext } from '../../engine/sim/types.ts';
import { BALL_R, BRIDGE_X0, BRIDGE_X1, CY, L, RED_BRIDGE_BOX, W } from './layout.ts';

/**
 * 2012 REBOUND RUMBLE mechanics the schema can't express, written only with the engine's existing
 * hooks (ADR 0017: this rehearsal adds nothing to the engine):
 *
 *  - Unused preload allotments go onto the Coopertition Bridge (G05): here, loose balls on the carpet
 *    at each alliance's end of the white Bridge.
 *  - Bridge balance (G40, 2.2.5): a Bridge counts only if every robot on it is supported and it is
 *    level, so a partner that fails its balance spoils the other's, and two robots balance together
 *    less often than either alone (brief G: x 0.6).
 *  - Calls the engine can't declare: G16 (Hybrid: no robot on its own Alliance Station end) and G25
 *    (no contact with the opponent's Alliance Bridge).
 *
 * Not modeled (SOURCES.md, Simplifications): the Corral-to-Inbounder ball loop (the Inbound Slot is an
 * ordinary unlimited station), the Inbounders' overflow and final-30-s throws, and a per-match
 * Coopertition agreement.
 */

const ALLIANCES: readonly Alliance[] = ['blue', 'red'];

/** Balls each robot may be allotted at the start (G05: up to 2). */
const PRELOAD_ALLOT = 2;
/** Two robots on one Bridge balance less often than either alone (brief G: P = p1 x p2 x 0.6). */
const TWO_ROBOT_FACTOR = 0.6;
/**
 * Chance each robot type balances on an attempt (brief G, by tier: T7 85 %, T6 70 %, T5 55 %, T4 50 %,
 * T3 40 %, T2 15 %), read by the robot types' `endgameSuccess`.
 */
export const BALANCE_SUCCESS = {
  sniper: 0.85,
  shooter: 0.7,
  fender: 0.55,
  dumper: 0.5,
  bridgebot: 0.4,
  kitbot: 0.15,
} as const;
/** A robot this close to a Bridge's footprint (center to edge) is touching it, m (half a narrow robot). */
const TOUCH = 0.4;
/** Seconds before the same robot can draw G16 or G25 again. */
const REPEAT_SEC = 5;

interface State {
  lastCall: Record<string, number>;
}

const state = (ctx: RulesContext) => ctx.vars as unknown as State;

/** A field point on `a`'s half of the rotation (blue's frame -> `a`'s). */
const frame = (a: Alliance, x: number, y: number) => (a === 'blue' ? { x, y } : { x: L - x, y: W - y });

function inRect(
  p: { x: number; y: number },
  r: { min: { x: number; y: number }; max: { x: number; y: number } },
  pad: number,
) {
  return p.x >= r.min.x - pad && p.x <= r.max.x + pad && p.y >= r.min.y - pad && p.y <= r.max.y + pad;
}

function call(
  ctx: RulesContext,
  s: State,
  r: RobotInfo,
  rule: string,
  severity: 'minor' | 'major',
  what: string,
) {
  const key = `${rule}:${r.id}`;
  if (ctx.time < (s.lastCall[key] ?? -Infinity) + REPEAT_SEC) return;
  s.lastCall[key] = ctx.time;
  ctx.foul(r.alliance, severity, `${rule} ${what}`);
}

export const rules: GameRules = {
  onInit(ctx) {
    const s: State = { lastCall: {} };
    Object.assign(ctx.vars, s);
    // G05: allotted balls robots don't carry are preset on the Coopertition Bridge. Modeled as loose
    // balls on the carpet just past each alliance's front-court end of the white Bridge.
    const robots = ctx.robots();
    for (const a of ALLIANCES) {
      const unused = robots
        .filter((r) => r.alliance === a)
        .reduce((t, r) => t + Math.max(0, PRELOAD_ALLOT - r.held.length), 0);
      for (let k = 0; k < unused; k++) {
        const p = frame(a, BRIDGE_X1 + 0.3 + 0.25 * Math.floor(k / 2), CY + (k % 2 ? 0.35 : -0.35));
        ctx.spawnPiece('ball', { ...p, z: BALL_R + 0.005 });
      }
    }
  },

  onTick(ctx) {
    if (ctx.phase !== 'auto' && ctx.phase !== 'teleop') return;
    const s = state(ctx);
    for (const r of ctx.robots()) {
      // G16: in Hybrid no robot may touch the carpet on its own Alliance Station end (blue: x < center).
      if (ctx.phase === 'auto') {
        const x = r.alliance === 'blue' ? r.x : L - r.x;
        if (x < BRIDGE_X0 - 0.5) call(ctx, s, r, 'G16', 'minor', 'on its own end in Hybrid');
      }
      // G25: no contact with the opponent's Alliance Bridge (a Technical-Foul).
      const p = r.alliance === 'blue' ? r : { x: L - r.x, y: W - r.y };
      if (inRect(p, RED_BRIDGE_BOX, TOUCH))
        call(ctx, s, r, 'G25', 'major', "touching the opponent's Alliance Bridge");
    }
  },

  onMatchEnd(ctx) {
    // G40 / 2.2.5: a Bridge is Balanced only if every robot on it is supported and it is level.
    for (const a of ALLIANCES) {
      const on = ctx
        .robots()
        .filter((r) => r.alliance === a && r.endgameAction?.match(/^(balance|unbalanced)\./));
      const balanced = on.filter((r) => r.endgameAction === `balance.${a}`).length;
      if (!balanced) continue;
      if (balanced < on.length) ctx.addPoints(a, 'endgame', -10 * balanced, 'bridge-not-level');
      else if (balanced === 2 && ctx.random() >= TWO_ROBOT_FACTOR)
        ctx.addPoints(a, 'endgame', -20, 'bridge-not-level');
    }
  },
};
