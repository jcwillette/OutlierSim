import type { Alliance, GameRules, RobotInfo, RulesContext } from '../../engine/sim/types.ts';
import { BRIDGE_X0, BRIDGE_X1, CX, INBOUND, L, RED_BRIDGE_BOX, SLOT_EXIT, W } from './layout.ts';

/**
 * 2012 REBOUND RUMBLE mechanics the schema can't express:
 *
 *  - The ball loop (Manual p.22 2.2.8, G31-G32): a ball scored in an alliance's Hoops drops into the
 *    Corral behind that wall, which is the OPPONENTS' Alliance Station. Their Inbounders take it out
 *    and feed it through their Inbound Slot. Each Inbounder may hold 2 (6 per alliance); more must go
 *    onto the Court. In the final 30 s they may also throw balls over the Inbound Station (G32b).
 *    Players may not touch balls in Hybrid (G18), so Hybrid scores wait in the Corral until Teleop.
 *  - Unused preload allotments go onto the Coopertition Bridge (G05).
 *  - Bridge balance (G40, 2.2.5): a Bridge counts only if every robot on it is supported and it is
 *    level, so a partner that fails its balance spoils the other's, and two robots balance together
 *    less often than either alone (brief G: x 0.6).
 *  - Coopertition (G41) is agreed per match (brief I), and the bots value it then.
 *  - Calls the engine can't declare: G16 (Hybrid: no robot on its own Alliance Station end) and G25
 *    (no contact with the opponent's Alliance Bridge).
 */

const ALLIANCES: readonly Alliance[] = ['blue', 'red'];
const other = (a: Alliance): Alliance => (a === 'blue' ? 'red' : 'blue');

/** Seconds from a ball dropping through the Hoop to an Inbounder holding it (counter, Corral). */
const RETURN_SEC = 2.5;
/** Balls the three Inbounders may hold (G31: 2 each). */
const INBOUNDER_HOLD = 6;
/** Seconds between balls fed onto the Court when the Inbounders hold too many. */
const OVERFLOW_SEC = 1.0;
/** Final-30-s throws over the Inbound Station (G32b): how often, and the share of alliances that do (brief H). */
const THROW_SEC = 2.0;
const THROW_SHARE = 0.3;
/** Both alliances agree to try the Coopertition Bridge (brief I: 0.54 of matches). */
const COOP_AGREE = 0.55;
/** Extra a bot counts for the Coopertition balance once agreed: 2 QP, about a win, worth more than 10 points. */
const COOP_VALUE = 12;
/** Two robots on one Bridge balance less often than either alone (brief G: P = p1 x p2 x 0.6). */
const TWO_ROBOT_FACTOR = 0.6;
/** What joining a balanced partner risks: its 10 points, times the chance the pair doesn't balance. */
const JOIN_RISK = 10 * (1 - TWO_ROBOT_FACTOR);
/**
 * Chance each robot type balances on an attempt (brief G, by tier: T7 85 %, T6 70 %, T5 55 %, T4 50 %,
 * T3 40 %, T2 15 %). The robot types' `endgameSuccess` reads it too, so the bots' valuation below
 * uses the same numbers.
 */
export const BALANCE_SUCCESS = {
  sniper: 0.85,
  shooter: 0.7,
  fender: 0.55,
  dumper: 0.5,
  bridgebot: 0.4,
  kitbot: 0.15,
} as const;
const balanceChance = (archetype: string): number =>
  (BALANCE_SUCCESS as Readonly<Record<string, number>>)[archetype] ?? 0;
/** A robot this close to a Bridge's footprint (center to edge) is touching it, m (half a narrow robot). */
const TOUCH = 0.4;
/** Seconds before the same robot can draw G16 or G25 again. */
const REPEAT_SEC = 5;

interface State {
  /** Balls on their way to an alliance's Inbounders: [alliance, time they arrive]. */
  returning: Array<[Alliance, number]>;
  /** Balls the rules added to each alliance's Inbound station so far (net of those fed onto the Court). */
  added: Record<Alliance, number>;
  nextFeed: Record<Alliance, number>;
  throws: Record<Alliance, boolean>;
  coop: boolean;
  lastCall: Record<string, number>;
  /** `ctx.robots()` for the bots' endgame valuation, refreshed once per tick. */
  robots: readonly RobotInfo[];
  robotsAt: number;
}

const state = (ctx: RulesContext) => ctx.vars as unknown as State;

/** Balls an alliance's Inbounders hold now. */
function held(ctx: RulesContext, s: State, a: Alliance): number {
  return s.added[a] - ctx.stationUsed(`inbound.${a}`, a);
}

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
    const robots = ctx.robots();
    const s: State = {
      returning: [],
      added: { blue: 0, red: 0 },
      nextFeed: { blue: 0, red: 0 },
      throws: { blue: ctx.random() < THROW_SHARE, red: ctx.random() < THROW_SHARE },
      coop: ctx.random() < COOP_AGREE,
      lastCall: {},
      robots,
      robotsAt: -1,
    };
    Object.assign(ctx.vars, s);
    // G05: allotted balls robots don't carry are preset on the Coopertition Bridge. Each alliance's
    // unused ones are put within its own reach (its end of the white Bridge).
    for (const a of ALLIANCES) {
      const unused = robots
        .filter((r) => r.alliance === a)
        .reduce((t, r) => t + Math.max(0, 2 - r.held.length), 0);
      if (unused) ctx.addStationSupply(`coop-balls.${a}`, a, unused);
    }
    ctx.setIndicator('coopertition', s.coop ? 'agreed' : 'not this match');
  },

  onScore(ctx, ev) {
    // Into the Corral behind the wall it was scored on: the other alliance's Inbounders get it.
    state(ctx).returning.push([other(ev.alliance), ctx.time + RETURN_SEC]);
  },

  onTick(ctx) {
    const s = state(ctx);
    const robots = ctx.robots();
    s.robots = robots;
    s.robotsAt = ctx.time;

    // Inbounders: may handle balls only in Teleop (G18, G31).
    if (ctx.phase === 'teleop') {
      for (let i = s.returning.length - 1; i >= 0; i--) {
        const [a, at] = s.returning[i]!;
        if (ctx.time < at) continue;
        s.returning.splice(i, 1);
        s.added[a]++;
        ctx.addStationSupply(`inbound.${a}`, a, 1);
      }
      for (const a of ALLIANCES) {
        const n = held(ctx, s, a);
        if (n > 0 && ctx.time >= s.nextFeed[a]) {
          const slot = frame(a, SLOT_EXIT.x, SLOT_EXIT.y);
          const dir = a === 'blue' ? 1 : -1;
          if (n > INBOUNDER_HOLD) {
            // Too many to hold (G31): roll one through the slot onto the Alley.
            feedOut(ctx, s, a, { ...slot, z: SLOT_EXIT.z }, { x: 1.6 * dir, y: 0, z: 0 });
            s.nextFeed[a] = ctx.time + OVERFLOW_SEC;
          } else if (s.throws[a] && ctx.remaining <= 30 && !robotNear(robots, a, slot, 2.5)) {
            // Final 30 s (G32b): over the Inbound Station, a few meters up the Alley.
            const y = INBOUND.width / 2 + 0.6 + ctx.random() * 0.8;
            const from = frame(a, 0.1, INBOUND.width / 2);
            feedOut(
              ctx,
              s,
              a,
              { ...from, z: 2.1 },
              { x: 4.2 * dir, y: (y - INBOUND.width / 2) * dir, z: 2.6 },
            );
            s.nextFeed[a] = ctx.time + THROW_SEC;
          }
        }
        ctx.setIndicator(`${a} inbounders`, `${held(ctx, s, a)} ball${held(ctx, s, a) === 1 ? '' : 's'}`);
      }
    }

    for (const r of robots) {
      // G16: in Hybrid no robot may touch the carpet on its own Alliance Station end (blue: x < center).
      if (ctx.phase === 'auto') {
        const x = r.alliance === 'blue' ? r.x : L - r.x;
        if (x < BRIDGE_X0 - 0.5) call(ctx, s, r, 'G16', 'minor', 'on its own end in Hybrid');
      }
      // G25: no contact with the opponent's Alliance Bridge (a Technical-Foul).
      if (ctx.phase === 'auto' || ctx.phase === 'teleop') {
        const p = r.alliance === 'blue' ? r : { x: L - r.x, y: W - r.y };
        if (inRect(p, RED_BRIDGE_BOX, TOUCH))
          call(ctx, s, r, 'G25', 'major', "touching the opponent's Alliance Bridge");
      }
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

  botEndgameValue(ctx, alliance, actionId, robotId) {
    const s = state(ctx);
    const coop = actionId === `coop.${alliance}`;
    if (coop && !s.coop) return 0;
    if (!coop && actionId !== `balance.${alliance}`) return 0;
    if (s.robotsAt !== ctx.time) {
      s.robots = ctx.robots();
      s.robotsAt = ctx.time;
    }
    const mine = balanceChance(s.robots[robotId]?.archetype ?? '');
    let partner = 0;
    let surer = false;
    let coopDone = false;
    for (const r of s.robots) {
      if (r.alliance !== alliance || r.id === robotId) continue;
      if (!coop && r.endgameAction === `unbalanced.${alliance}`) return -10; // the Bridge is already tipped
      if (r.endgameAction === `balance.${alliance}`) partner++;
      else if (r.endgameAction?.startsWith('coop')) coopDone = true;
      else if (r.endgameAction === null && balanceChance(r.archetype) > mine) surer = true;
    }
    // The alliance sends its surest balancer to the Coopertition Bridge (brief I), and a teammate
    // that balances more surely and hasn't gone yet gets the Alliance Bridge first: tipping it would
    // spoil that teammate's 10 points.
    if (coop) return surer ? COOP_VALUE * mine - COOP_VALUE : COOP_VALUE;
    if (s.coop && !coopDone && !surer) return -20; // kept for the Coopertition Bridge
    return -(partner ? JOIN_RISK : 0) - (surer ? (1 - mine) * 10 : 0);
  },
};

function feedOut(
  ctx: RulesContext,
  s: State,
  a: Alliance,
  at: { x: number; y: number; z: number },
  v: { x: number; y: number; z: number },
) {
  ctx.spawnPiece('ball', at, v);
  s.added[a]--;
  ctx.addStationSupply(`inbound.${a}`, a, -1);
}

function robotNear(robots: readonly RobotInfo[], a: Alliance, p: { x: number; y: number }, d: number) {
  return robots.some((r) => r.alliance === a && Math.hypot(r.x - p.x, r.y - p.y) < d);
}

void BRIDGE_X1;
void CX;
