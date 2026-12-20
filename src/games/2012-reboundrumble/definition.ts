import { IN, LB, cite, rect } from '../../engine/sim/authoring.ts';
import { GEARINGS, MOTORS, driveFor, onFieldMass, tank } from '../../engine/sim/drivetrain.ts';
import type {
  AllianceSummary,
  EndgameAction,
  GameDefinition,
  HumanPlayerStation,
  RobotArchetype,
  ScoringTarget,
} from '../../engine/sim/types.ts';
import {
  ALLEY_REGION,
  BALL_R,
  BLUE_BRIDGE_Y,
  BRIDGE_REGION,
  CX,
  CY,
  D,
  ELEMENTS,
  FENDER_FRONT_X,
  HOOPS,
  HOOP_X,
  INBOUND_ZONE,
  L,
  M,
  ON_BRIDGE_Z,
  RIM_R,
  W,
  balanceSlots,
  bridgeEndZone,
  keyRegion,
} from './layout.ts';
import { BALANCE_SUCCESS, rules } from './rules.ts';

/**
 * 2012 REBOUND RUMBLE: generated from the 2012 FRC Manual (archived final compilation, 2012-08-07;
 * sections 2-4 at rev B, 2012-01-13), drawing FE-00035 and the 2012 rehearsal strategy brief (rev 2).
 * Built as a kickoff-day dress rehearsal: no 2012 match data. Unofficial approximation for practice;
 * see SOURCES.md for every value's citation and the list of simplifications.
 *
 * Coordinates: WPILib field frame, meters. BLUE half authored; red is the 180° rotation.
 */

const B = cite('Brief'); // the 2012 rehearsal strategy brief, rev 2: B('K tier 7')
const BASE = cite('robot-baselines.md');
const KOP = cite('2012 KOP checklist rev A');

// ---------------------------------------------------------------- pieces

const BALL = ['ball'];

// ---------------------------------------------------------------- scoring

const SRC_PTS = `${M(35, 'G38 Top 3 / Middle 2 / Bottom 1')}; ${M(35, 'G39 Hybrid +3')}`;

const targets: ScoringTarget[] = HOOPS.map((h) => {
  const pts = h.level === 'top' ? 3 : h.level === 'middle' ? 2 : 1;
  const t: ScoringTarget = {
    id: h.id,
    name: `${h.level === 'top' ? 'Top' : h.level === 'middle' ? 'Middle' : 'Bottom'} Hoop${h.level === 'middle' ? (h.y > CY ? ' (left)' : ' (right)') : ''}`,
    side: 'blue',
    accepts: BALL,
    points: { auto: pts + 3, teleop: pts },
    tags: [h.level],
    // A ball counts once its center drops through the rim with room to clear it (18 in rim, 8 in ball):
    // "passes completely through" (G38) is the net below, which the ball always does from here.
    aperture: {
      center: { x: HOOP_X, y: h.y, z: h.rimTop - 0.12 },
      size: { x: 2 * (RIM_R - BALL_R) + 0.02, y: 2 * (RIM_R - BALL_R) + 0.02, z: 0.08 },
      entry: 'down',
    },
    aimPoint: { x: HOOP_X, y: h.y, z: h.rimTop + 0.02 },
    arc: 'high',
    source: `${SRC_PTS}; ${M(20, '2.2.4 rim tops 28 / 61 / 98 in')}`,
  };
  // The Bottom Hoop sits just above the Fender: robots against the Fender roll balls in (a "dump").
  if (h.level === 'bottom')
    t.place = {
      zone: rect(FENDER_FRONT_X - 0.8, CY - 0.55, FENDER_FRONT_X - 0.6, CY + 0.55),
      facePoint: { x: L + 3, y: CY },
      faceToleranceRad: 0.5,
    };
  return t;
});

// ---------------------------------------------------------------- human players and staged balls

const stations: HumanPlayerStation[] = [
  {
    id: 'inbound',
    name: 'Inbound Slot',
    side: 'blue',
    zone: INBOUND_ZONE,
    pieceTypes: BALL,
    mode: 'direct',
    // Unlimited: the Inbounders always have a ball to feed (the real Corral-to-Inbounder loop, G31,
    // needs a supply that grows during the match, which the engine doesn't have; SOURCES.md).
    feedIntervalSec: 1.0,
    handoffSec: 0.6,
    source: `${M(22, '2.2.7-2.2.8 Inbound Slot and Corral')}; ${M(34, 'G31-G32')}; feed rate ${B('H')}`,
  },
  // Two balls preset on each Bridge (G05). A robot at the Bridge's front-court end tips it and takes
  // them (`auto`: the usual Hybrid routine), one at a time.
  {
    id: 'bridge-balls',
    name: 'Alliance Bridge balls',
    side: 'blue',
    zone: bridgeEndZone(BLUE_BRIDGE_Y + 0.15),
    pieceTypes: BALL,
    mode: 'direct',
    supply: 2,
    feedIntervalSec: 1.0,
    handoffSec: 1.5,
    auto: true,
    lane: false,
    display: { x: CX, y: BLUE_BRIDGE_Y, z: ON_BRIDGE_Z },
    source: `${M(26, 'G05 two Basketballs preset on each Bridge')}; tipping time ${B('E')}`,
  },
  // The Coopertition Bridge's two balls, one reachable from each alliance's front-court end. Each
  // alliance's unused preload allotment (G05) is put on the carpet beside it by rules.ts.
  {
    id: 'coop-balls',
    name: 'Coopertition Bridge balls',
    side: 'blue',
    zone: bridgeEndZone(CY),
    pieceTypes: BALL,
    mode: 'direct',
    supply: 1,
    feedIntervalSec: 1.0,
    handoffSec: 1.5,
    auto: true,
    lane: false,
    display: { x: CX + 0.4, y: CY, z: ON_BRIDGE_Z },
    source: `${M(26, 'G05')}; split between the two ends (SOURCES.md)`,
  },
];

// ---------------------------------------------------------------- bridges (endgame)

const SRC_BRIDGE = `${M(36, 'G40 Balanced Alliance Bridge 10 / 20 / 20 in Qualifications')}; ${M(21, '2.2.5 Balanced: within 5° of level, all Robots touching it fully supported')}`;
const SRC_COOP = `${M(36, 'G41 Coopertition: 2 points each, 1 if supported but not Balanced')}; ${M(78, '5.3.3 added to the Qualification Score')}`;

/**
 * Bridges count only at the end (G37, G40), so robots may balance any time; the bots start when their
 * time needed says (the brief's alliances start with 20-35 s left, L), and idle robots go early.
 */
const BRIDGE_OPEN_SEC = 60;

const bridgeAction = (
  id: string,
  name: string,
  points: number,
  extra: Partial<EndgameAction>,
): EndgameAction => ({
  id,
  name,
  side: 'blue',
  zones: balanceSlots(CX, BLUE_BRIDGE_Y),
  maxRobotsPerZone: 1,
  oneAtATime: true,
  points,
  availableAtRemainingSec: BRIDGE_OPEN_SEC,
  ...extra,
  source: SRC_BRIDGE,
});

const endgame: EndgameAction[] = [
  bridgeAction('balance', 'Balance on Alliance Bridge', 10, { fallback: 'unbalanced' }),
  // A failed balance: the robot sits on its tipped Bridge (0 points, and it spoils a partner's
  // balance: rules.ts).
  bridgeAction('unbalanced', 'On Alliance Bridge, not Balanced', 0, {}),
  {
    id: 'coop',
    name: 'Balance on Coopertition Bridge',
    side: 'blue',
    // One robot per alliance, each on its own front-court half of the white Bridge.
    zones: [balanceSlots(CX, CY)[1]!],
    maxRobotsPerZone: 1,
    points: 0,
    availableAtRemainingSec: BRIDGE_OPEN_SEC,
    fallback: 'coop-supported',
    source: SRC_COOP,
  },
  {
    id: 'coop-supported',
    name: 'On Coopertition Bridge, not Balanced',
    side: 'blue',
    zones: [balanceSlots(CX, CY)[1]!],
    maxRobotsPerZone: 1,
    points: 0,
    availableAtRemainingSec: BRIDGE_OPEN_SEC,
    source: SRC_COOP,
  },
];

// ---------------------------------------------------------------- ranking (Qualification Points)

const onCoop = (s: AllianceSummary) => (s.endgame.coop ?? 0) + (s.endgame['coop-supported'] ?? 0) > 0;
const balancedCoop = (s: AllianceSummary) => (s.endgame.coop ?? 0) > 0;

// ---------------------------------------------------------------- robots

/** 2012 robots: tank drives on CIM motors, 120 lb (R03), 28 x 38 in frames (R02) plus bumpers. */
const WIDE = { length: (28 + 6.5) * IN, width: (38 + 6.5) * IN }; // bumpers ~3-1/4 in a side (R28)
const LONG = { length: (38 + 6.5) * IN, width: (28 + 6.5) * IN };

/** A shooter launches from the top of its frame. */
const shooter = (
  frameHeight: number,
  s: {
    exitSpeed: number;
    spreadDeg: number;
    reloadSec: number;
    maxRange: number;
    pitchRangeDeg: [number, number];
    passRange?: number;
  },
) => ({ pieceTypes: BALL, height: frameHeight, ...s });

const archetypes: RobotArchetype[] = [
  {
    id: 'sniper',
    name: 'Key sniper',
    description:
      'Top seventh: a wide, 4-CIM six-wheel drive with a floor intake, a 3-ball hopper and a flywheel shooter tuned for the Top Hoop from the Key, where opponents may not touch it (G28). Two-ball Hybrid; balances on either Bridge.',
    frame: { ...WIDE, height: 1.2 },
    mass: onFieldMass(120),
    drive: driveFor(tank(MOTORS.cim, 4, GEARINGS.tank845, 120, { traction: 1.2 }), 6),
    capacity: { ball: 3 },
    intake: { pieceTypes: BALL, timeSec: 0.35, reach: 0.2, maxHeight: 0.3 },
    shooter: shooter(1.2, {
      exitSpeed: 11,
      spreadDeg: 1.3,
      reloadSec: 0.45,
      maxRange: 5.5,
      pitchRangeDeg: [45, 70],
    }),
    alignSec: 2.5,
    auto: { pieces: 2, leave: false, success: 0.85 },
    endgame: { balance: 8, coop: 9 },
    endgameSuccess: { balance: BALANCE_SUCCESS.sniper, coop: BALANCE_SUCCESS.sniper },
    reliability: 0.97,
    source: `${B('K tier 7, D')}; drive: 4 CIM on 8.45:1, 6 in wheels; line-up, reliability: ${BASE('tier 7, scaled for a 3-ball hopper')}`,
  },
  {
    id: 'shooter',
    name: 'Fixed shooter',
    description:
      'Second seventh: a fixed-angle shooter that scores the Top and Middle Hoops from the Key or the Fender, loads mostly at the Inbound Slot, shoots two in Hybrid more often than not and balances. Can lob a ball to a partner.',
    frame: { ...WIDE, height: 1.1 },
    mass: onFieldMass(120),
    drive: driveFor(tank(MOTORS.cim, 4, GEARINGS.tank1071, 120, { traction: 1.2 }), 6),
    capacity: { ball: 3 },
    intake: { pieceTypes: BALL, timeSec: 0.5, reach: 0.15, maxHeight: 0.3 },
    shooter: shooter(1.1, {
      exitSpeed: 10,
      spreadDeg: 2.2,
      reloadSec: 0.6,
      maxRange: 4.6,
      pitchRangeDeg: [55, 62],
      passRange: 9,
    }),
    alignSec: 4.5,
    auto: { pieces: 2, leave: false, success: 0.7 },
    endgame: { balance: 10, coop: 11 },
    endgameSuccess: { balance: BALANCE_SUCCESS.shooter, coop: BALANCE_SUCCESS.shooter },
    reliability: 0.95,
    source: `${B('K tier 6, D')}; drive: 4 CIM on 10.71:1; ${BASE('tier 6')}`,
  },
  {
    id: 'fender',
    name: 'Fender shooter',
    description:
      'Third seventh: loads at the Inbound Slot only, drives up to the Fender and shoots short arcs into the Middle Hoops (or rolls into the Bottom one). Opponents may push it there: the Fender is not protected. Balances about half the time.',
    frame: { ...WIDE, height: 1.0 },
    mass: onFieldMass(115),
    drive: driveFor(tank(MOTORS.cim, 4, GEARINGS.tank1071, 115), 6),
    capacity: { ball: 3 },
    intake: { pieceTypes: BALL, timeSec: 0.5, reach: 0.15, maxHeight: 0.3, floor: false },
    shooter: shooter(1.0, {
      // Too slow for the Top Hoop: from 1.0 m at 80 deg the ball rises at most (5.4 sin 80)^2 / 2g =
      // 1.44 m, short of the 2.49 m Top rim plus the ball's radius; the Middle rim is 1.55 m up.
      exitSpeed: 5.4,
      spreadDeg: 3,
      reloadSec: 0.8,
      maxRange: 2.8, // key-to-fender shots: bots stand up to 0.4 m behind a spot kept inside 0.9 x range
      pitchRangeDeg: [60, 80],
    }),
    place: { bottom: 1.0 },
    alignSec: 5.5,
    auto: { pieces: 2, leave: false, success: 0.5 },
    endgame: { balance: 11, coop: 12 },
    endgameSuccess: { balance: BALANCE_SUCCESS.fender, coop: BALANCE_SUCCESS.fender },
    reliability: 0.92,
    source: `${B('K tier 5, D')}; ${BASE('tier 5')}`,
  },
  {
    id: 'dumper',
    name: 'Dumper + balancer',
    description:
      'Fourth seventh: a hopper filled at the Inbound Slot that rolls balls into the Bottom Hoop from the Fender. Its real value is the Bridge: it lowers it and balances, often with a partner.',
    frame: { ...WIDE, height: 0.9 },
    mass: onFieldMass(110),
    drive: driveFor(tank(MOTORS.cim, 4, GEARINGS.tank1071, 110), 6),
    capacity: { ball: 3 },
    intake: { pieceTypes: BALL, timeSec: 0.6, reach: 0.15, maxHeight: 0.3, floor: false },
    place: { bottom: 0.8 },
    alignSec: 7,
    auto: { pieces: 1, leave: false, success: 0.3 },
    endgame: { balance: 10, coop: 11 },
    endgameSuccess: { balance: BALANCE_SUCCESS.dumper, coop: BALANCE_SUCCESS.dumper },
    reliability: 0.9,
    source: `${B('K tier 4')}; ${BASE('tier 4')}`,
  },
  {
    id: 'bridgebot',
    name: 'Kit chassis + hopper',
    description:
      'Fifth seventh: the Kit of Parts drive base (6 in wheels, 2 CIMs) with a 2-ball hopper under the Inbound Slot and a Bottom Hoop dump. Crosses the Barrier slowly; balances sometimes, often on a Bridge a partner lowered.',
    frame: { ...LONG, height: 0.8 },
    mass: onFieldMass(100),
    drive: driveFor(tank(MOTORS.cim, 2, GEARINGS.tank1071, 100), 5),
    capacity: { ball: 2 },
    intake: { pieceTypes: BALL, timeSec: 0.6, reach: 0.15, maxHeight: 0.3, floor: false },
    place: { bottom: 1.2 },
    alignSec: 11,
    auto: { pieces: 1, leave: false, success: 0.15 },
    endgame: { balance: 13, coop: 14 },
    endgameSuccess: { balance: BALANCE_SUCCESS.bridgebot, coop: BALANCE_SUCCESS.bridgebot },
    reliability: 0.88,
    source: `${B('K tier 3')}; ${KOP(5, 'AndyMark Drive Base Kit, 6 in wheels, 2 CIM')}; ${BASE('tier 3')}`,
  },
  {
    id: 'kitbot',
    name: 'Kit chassis, simple scorer',
    description:
      'Sixth seventh: the Kit of Parts drive base with a small hopper. Scores about one ball a match in the Bottom Hoop, herds balls, and rarely balances.',
    frame: { ...LONG, height: 0.7 },
    mass: onFieldMass(90),
    drive: driveFor(tank(MOTORS.cim, 2, GEARINGS.tank1071, 90), 5),
    capacity: { ball: 2 },
    intake: { pieceTypes: BALL, timeSec: 0.8, reach: 0.15, maxHeight: 0.3, floor: false },
    place: { bottom: 1.5 },
    alignSec: 20,
    auto: { pieces: 0, leave: false, success: 0 },
    endgame: { balance: 16 },
    endgameSuccess: { balance: BALANCE_SUCCESS.kitbot },
    reliability: 0.8,
    source: `${B('K tier 2')}; ${KOP(5)}; ${BASE('tier 2')}`,
  },
  {
    id: 'defender',
    name: 'Drive-only defender',
    description:
      'Bottom seventh: a Kit of Parts drive base with no working mechanism. Plays defense in the open court (never on robots touching their Key, Alley or Bridge) and is often broken.',
    frame: { ...LONG, height: 0.6 },
    mass: onFieldMass(80),
    drive: driveFor(tank(MOTORS.cim, 2, GEARINGS.tank1071, 80), 5),
    capacity: {},
    defaultRole: 'defense',
    auto: { pieces: 0, leave: false, success: 0 },
    reliability: 0.72,
    source: `${B('K tiers 1-2: drive-only / defender, broken')}; ${KOP(5)}; ${BASE('tier 1')}`,
  },
];

// ---------------------------------------------------------------- the definition

export const definition: GameDefinition = {
  id: '2012-reboundrumble',
  year: 2012,
  name: 'Rebound Rumble',
  summary:
    'Basketball: shoot foam balls into your four Hoops on the far wall (Top 3, Middle 2, Bottom 1; +3 each in the 15 s Hybrid). Your Inbounders feed balls through the slot at your end of the Alley. End balanced on your Bridge (10 per robot, 20 max) or, in qualifications, balance one robot on the white Coopertition Bridge with an opponent for +2 ranking points each.',
  timing: {
    autoSec: 15,
    transitionSec: 0,
    teleopSec: 120,
    endgameSec: 30,
    source: `${M(26, 'G06 2:15 match, 15 s Hybrid')}; endgame window: last 30 s (G32b), see SOURCES.md`,
  },
  field: {
    length: L,
    width: W,
    wallHeight: 20 * IN,
    symmetry: 'rotational',
    carpetColor: '#5f646b',
    source: `${M(17, '2.2.1')}; ${D(2)}`,
    elements: ELEMENTS,
    zones: [
      { id: 'key', name: 'Key', side: 'blue', region: keyRegion(), source: M(19, '2.2.2 Key') },
      {
        id: 'alley',
        name: 'Alley',
        side: 'blue',
        region: ALLEY_REGION,
        source: `${M(19, '2.2.2 Alley ~51 in')}; ${D(2)}`,
      },
      {
        id: 'bridge-zone',
        name: 'Alliance Bridge',
        side: 'blue',
        region: BRIDGE_REGION,
        visible: false,
        source: M(21),
      },
    ],
  },
  pieces: [
    {
      id: 'ball',
      name: 'Basketball',
      shape: { kind: 'sphere', radius: BALL_R },
      mass: (11.2 / 16) * LB,
      color: '#ef7d1a',
      friction: 0.8,
      restitution: 0.55,
      source: `${M(23, '2.2.11 Size 4 foam basketball, 25 in circumference, 11.2 oz')}; restitution assumed`,
    },
  ],
  staging: [],
  // Each Robot may start with up to two (G01); rules.ts puts unused ones on the Coopertition Bridge (G05).
  preload: { ball: 2 },
  // All three start touching their Key (G01), aimed at the Top Hoop: the middle one at its round
  // end, the others at its corners, far enough apart not to touch as they turn.
  startPoses: [
    { x: L - 162 * IN, y: CY + 50 * IN, yaw: Math.atan2(-50 * IN, HOOP_X - (L - 162 * IN)) },
    { x: L - 190 * IN, y: CY, yaw: 0 },
    { x: L - 162 * IN, y: CY - 50 * IN, yaw: Math.atan2(50 * IN, HOOP_X - (L - 162 * IN)) },
  ],
  targets,
  stations,
  endgame,
  awards: [],
  rankingPoints: {
    // 2012 has Qualification Points, not ranking points: a win 2, a tie 1, plus Coopertition Points.
    win: 2,
    tie: 1,
    bonuses: [
      {
        id: 'coop-balanced',
        name: 'Coopertition Bridge Balanced (+2 QP)',
        rp: 2,
        kind: 'custom',
        check: (own, opp) => balancedCoop(own) && balancedCoop(opp),
        source: SRC_COOP,
      },
      {
        id: 'coop-supported',
        name: 'Coopertition Bridge supported (+1 QP)',
        rp: 1,
        kind: 'custom',
        check: (own, opp) => onCoop(own) && onCoop(opp) && !(balancedCoop(own) && balancedCoop(opp)),
        source: SRC_COOP,
      },
    ],
  },
  fouls: {
    minor: 3,
    major: 9,
    contact: [
      {
        id: 'G28',
        name: 'touching an opponent on its Key, Alley or Bridge',
        zones: ['key', 'alley', 'bridge-zone'],
        inside: 'protected',
        severity: 'minor',
        repeatSec: 3,
        source: `${M(32, 'G28 "Robots may not touch an opponent Robot in contact with its Key, Alley, or Bridge." "no matter who initiates the contact"')}`,
      },
    ],
    pinning: {
      id: 'G29',
      countSec: 5,
      severity: 'major',
      repeatSeverity: 'major',
      releaseGap: 6 * 12 * IN,
      repinSec: 3,
      source: M('32-33', 'G29 5 s, separated by 6 ft, wait 3 s; Technical-Foul'),
    },
    source: M(36, 'G42 Foul 3, G43 Technical-Foul 9'),
  },
  archetypes,
  defaultArchetype: 'sniper',
  roles: [
    {
      id: 'feeder',
      name: 'Feeder',
      description:
        'Collects in the backcourt and lobs balls over the center line toward a partner shooting from the Key.',
      targetWeights: {},
      feeds: true,
      source: B('J passing and feeding, M "Feeder + shooter + flex"'),
    },
  ],
  passing: {
    // Lobbed balls land in front of the alliance's own Key (blue's front court).
    landing: [
      { x: L - 5.6, y: CY + 1.2 },
      { x: L - 5.6, y: CY - 1.2 },
    ],
    minDistance: 7,
    source: 'No 2012 rule limits where balls may be shot from (Manual pp.29-35); landing spots assumed',
  },
  lineups: [
    {
      id: 'powerhouse',
      name: 'Powerhouse',
      description:
        'Two Key snipers and a fixed shooter: maximum cycles, then a double balance and Coopertition.',
      robots: [{ archetype: 'sniper' }, { archetype: 'sniper' }, { archetype: 'shooter' }],
    },
    {
      id: 'typical',
      name: 'Typical in-season',
      description: 'A shooter, a dumper that balances, and a kit robot.',
      robots: [{ archetype: 'shooter' }, { archetype: 'dumper' }, { archetype: 'kitbot' }],
    },
    {
      id: 'defense',
      name: 'Defense-heavy',
      description:
        'One sniper, a kit robot and a defender that holds up opposing carriers in the open court.',
      robots: [{ archetype: 'sniper' }, { archetype: 'bridgebot' }, { archetype: 'defender' }],
      strategy: 'aggressive',
    },
    {
      id: 'endgame-first',
      name: 'Bridge first',
      description:
        'Three modest scorers that head for the Bridges early to make sure of the 20 points and Coopertition.',
      robots: [{ archetype: 'fender' }, { archetype: 'dumper' }, { archetype: 'bridgebot' }],
      strategy: 'early-endgame',
    },
    {
      id: 'rookies',
      name: 'Rookie alliance',
      description: 'Kit-of-Parts robots: a few Bottom Hoop dumps, one balance attempt and defense.',
      robots: [{ archetype: 'bridgebot' }, { archetype: 'kitbot' }, { archetype: 'defender' }],
    },
    {
      id: 'feeder',
      name: 'Feeder + sniper',
      description:
        'A fixed shooter collects in the backcourt and lobs balls to the Key sniper; a kit robot balances.',
      robots: [{ archetype: 'sniper' }, { archetype: 'shooter', role: 'feeder' }, { archetype: 'bridgebot' }],
    },
  ],
  rules,
  botHints: {
    // Balance as the brief's cycle math says (E): bridges beat shooting per second late in the match.
    endgameLeadSec: 4,
  },
};
