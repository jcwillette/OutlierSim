import { IN, cite, feet, poly, rect } from '../../engine/sim/authoring.ts';
import type { FieldElement, Region2D, Vec2, Vec3 } from '../../engine/sim/types.ts';

/**
 * 2012 REBOUND RUMBLE court geometry, shared by `definition.ts` and `rules.ts`.
 *
 * WPILib frame, BLUE half authored (red is the 180° rotation, `field.symmetry: 'rotational'`). Blue
 * scores in the four Hoops on the RED Alliance Wall (x = L): "There is one Key for each Alliance,
 * located in front of their opponent's Alliance Wall" (Manual p.19). Blue's Alley, Inbound Station and
 * Alliance Bridge are along the low-y guardrail (+y is left as seen from the blue drivers), red's along
 * the high-y one (drawing FE-00035 sheet 2).
 */

export const M = cite('Manual');
/** Drawing FE-00035 "2012 Arena Layout and Marking", rev A (2012-01-04). */
export const D = cite('FE-00035');

/** Court: "27 by 54 ft" (p.17); the drawing gives the inside width between guardrails as 320.8 in. */
export const L = feet(54);
export const W = 320.8 * IN;
export const CY = W / 2;
export const CX = L / 2;

// ---------------------------------------------------------------- hoops (on the opponent's wall)

/** Rim top heights (p.20): bottom 28 in, middle 61 in, top 98 in. */
export const RIM_TOP = { bottom: 28 * IN, middle: 61 * IN, top: 98 * IN } as const;
/** Rim inner diameter 18 in (p.20). */
export const RIM_R = 9 * IN;
/** Backboard 1/2 in polycarbonate on the wall; the rim's inside edge is 6 in from it (p.20). */
export const BACKBOARD_T = 0.5 * IN;
/** Rim center, distance from the wall it hangs on: 1/2 in backboard + 6 in + 9 in radius. */
export const RIM_OFFSET = BACKBOARD_T + 6 * IN + RIM_R;
/** Blue's hoops hang on the red wall: rim center x. */
export const HOOP_X = L - RIM_OFFSET;
/** Middle hoops are centered 27-3/8 in either side of the wall's center (p.20). */
export const MID_DY = 27.375 * IN;
/** Backboard 44 x 31-1/2 in (p.20), centered on the Vision Target whose lowest edge is 2 in above the rim and 18 in tall. */
export const BACKBOARD = { w: 44 * IN, h: 31.5 * IN, aboveRim: (2 + 18 / 2) * IN };

export interface HoopSpec {
  id: 'top' | 'middle-left' | 'middle-right' | 'bottom';
  level: 'top' | 'middle' | 'bottom';
  y: number;
  rimTop: number;
}
/** "left" / "right" as seen from the blue drivers looking at red's wall (+y is left). */
export const HOOPS: HoopSpec[] = [
  { id: 'top', level: 'top', y: CY, rimTop: RIM_TOP.top },
  { id: 'middle-left', level: 'middle', y: CY + MID_DY, rimTop: RIM_TOP.middle },
  { id: 'middle-right', level: 'middle', y: CY - MID_DY, rimTop: RIM_TOP.middle },
  { id: 'bottom', level: 'bottom', y: CY, rimTop: RIM_TOP.bottom },
];

// ---------------------------------------------------------------- floor elements

/** Fender (p.20): 38-3/4 in deep, 101 in wide, 8-1/4 in tall at the front, 10-1/4 in at the wall. */
export const FENDER = { depth: 38.75 * IN, width: 101 * IN, front: 8.25 * IN, back: 10.25 * IN };
export const FENDER_FRONT_X = L - FENDER.depth;

/** Key (p.19): "an elongated semicircle that is 101 in. wide and 48 in. deep. The flat edge ... 144 in. from the Alliance Wall"; the drawing shows the round side toward center. */
export const KEY = { flat: L - 144 * IN, depth: 48 * IN, halfWidth: (101 / 2) * IN };

/** Bridges (p.21): 48 in wide, 88 in long, platform 12 in up when level; the drawing puts their long side along x, centered on the center line. */
export const BRIDGE = { length: 88 * IN, width: 48 * IN, height: 12 * IN };
/** Blue's Alliance Bridge against the low-y guardrail, the white Coopertition Bridge in the middle. */
export const BLUE_BRIDGE_Y = BRIDGE.width / 2;
export const BRIDGE_X0 = CX - BRIDGE.length / 2;
export const BRIDGE_X1 = CX + BRIDGE.length / 2;
/**
 * Flat top of the modeled bridge (a level platform with its two ends tipped down to the carpet): 8 in
 * each side of the pivot, so each ramp rises 12 in over 36 in (18.4 deg; the real tipped plank is
 * 12 in over 44 in, 15.8 deg). The flat top is what a balanced robot rests on (`balanceSlots`).
 */
const BRIDGE_TOP_HALF = 8 * IN;

/** Barriers (p.21): "4 in. tall by 6 in. wide, smooth steel", between the Bridges on the center line. */
export const BARRIER = { height: 4 * IN, width: 6 * IN };
/**
 * Modeled base width: 30 in, a 16 deg hump the sim's box robots can drive over (real robots climbed the
 * 4 in step on their wheels; see SOURCES.md).
 */
const BARRIER_BASE = 30 * IN;

/** Alley (p.19): ~51 in wide along the side, from the Inbound Station to the Bridge. */
export const ALLEY_W = 51 * IN;

/** Inbound Station (p.22): ~4 ft 3 in wide at the end of the Alley; slot 13 in tall, its bottom 37 in up. */
export const INBOUND = { width: feet(4, 3), slotLow: 37 * IN, slotH: 13 * IN };

/** Alliance Wall (p.18): 6-1/2 ft high, with netting above it except over the Inbound Station (p.22). */
export const ALLIANCE_WALL_H = feet(6, 6);
/** Netting height: not dimensioned in the manual; modeled to 4 m so missed high shots drop back in. */
const NETTING_TOP = 4.0;

export const BALL_R = (25 / (2 * Math.PI)) * IN; // 25 in circumference (p.23) -> 3.98 in

// ---------------------------------------------------------------- zones

/** Semi-elliptical Key polygon, flat edge toward the wall, round side toward center. */
export function keyRegion(): Region2D {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= 12; i++) {
    const th = -Math.PI / 2 + (i * Math.PI) / 12;
    pts.push([KEY.flat - KEY.depth * Math.cos(th), CY + KEY.halfWidth * Math.sin(th)]);
  }
  return poly(...pts);
}
export const ALLEY_REGION = rect(0, 0, BRIDGE_X0, ALLEY_W);
export const BRIDGE_REGION = rect(BRIDGE_X0, 0, BRIDGE_X1, BRIDGE.width);
/** Red's Alliance Bridge (the rotation of blue's), off limits to blue (G25): its footprint's corners. */
export const RED_BRIDGE_BOX = { min: { x: BRIDGE_X0, y: W - BRIDGE.width }, max: { x: BRIDGE_X1, y: W } };

// ---------------------------------------------------------------- elements

/** Eight short boxes around the rim (a solid ring the ball can bounce off). */
function rimSegments(h: HoopSpec): FieldElement[] {
  const ring = RIM_R + 0.25 * IN;
  const seg = 2 * ring * Math.tan(Math.PI / 8);
  return Array.from({ length: 8 }, (_, k) => {
    const th = (k * Math.PI) / 4;
    return {
      id: `rim-${h.id}-${k}`,
      side: 'blue',
      shape: { kind: 'box', size: { x: 0.5 * IN, y: seg, z: 0.5 * IN } },
      position: { x: HOOP_X + ring * Math.cos(th), y: h.y + ring * Math.sin(th), z: h.rimTop - 0.25 * IN },
      rotation: { yaw: th },
      color: '#e0421b',
      source: M(20, '2.2.4: 18 in ID rim, inside edge 6 in from the backboard'),
    };
  });
}

function backboard(h: HoopSpec): FieldElement {
  return {
    id: `backboard-${h.id}`,
    side: 'blue',
    shape: { kind: 'box', size: { x: BACKBOARD_T, y: BACKBOARD.w, z: BACKBOARD.h } },
    position: { x: L - BACKBOARD_T / 2, y: h.y, z: h.rimTop + BACKBOARD.aboveRim },
    color: '#9fb0c0',
    opacity: 0.45,
    source: M(20, '2.2.4: backboard 44 x 31-1/2 in, 1/2 in thick, centered on the Vision Target'),
  };
}

export const ELEMENTS: FieldElement[] = [
  // Blue's wall (red's is its rotation), behind x = 0.
  {
    id: 'alliance-wall',
    name: 'Alliance Wall',
    side: 'blue',
    shape: { kind: 'box', size: { x: 0.2, y: W, z: ALLIANCE_WALL_H } },
    position: { x: -0.1, y: CY, z: ALLIANCE_WALL_H / 2 },
    color: '#b8c2cc',
    opacity: 0.35,
    source: M(18, '2.2.1: 6-1/2 ft high, 27 ft wide'),
  },
  {
    id: 'netting',
    name: 'Netting',
    side: 'blue',
    shape: { kind: 'box', size: { x: 0.05, y: W - INBOUND.width, z: NETTING_TOP - ALLIANCE_WALL_H } },
    position: { x: -0.03, y: (INBOUND.width + W) / 2, z: (ALLIANCE_WALL_H + NETTING_TOP) / 2 },
    color: '#ffffff',
    opacity: 0.06,
    source: `${M(22, '2.2.6: netting above the wall, except over the Inbound Station')}; height assumed`,
  },
  ...HOOPS.map(backboard),
  ...HOOPS.flatMap(rimSegments),
  {
    id: 'fender',
    name: 'Fender',
    side: 'blue',
    shape: {
      kind: 'hull',
      vertices: [-1, 1].flatMap((sy) => [
        { x: -FENDER.depth / 2, y: (sy * FENDER.width) / 2, z: 0 },
        { x: FENDER.depth / 2, y: (sy * FENDER.width) / 2, z: 0 },
        { x: -FENDER.depth / 2, y: (sy * FENDER.width) / 2, z: FENDER.front },
        { x: FENDER.depth / 2, y: (sy * FENDER.width) / 2, z: FENDER.back },
      ]),
    },
    position: { x: L - FENDER.depth / 2, y: CY, z: 0 },
    color: 'alliance',
    nav: 'wall',
    source: M(20, '2.2.4 Fender: 38-3/4 x 101 in, 8-1/4 in front, 10-1/4 in back'),
  },
  // Bridges: a level platform 12 in up whose ends tip to the carpet. Modeled as a fixed hull, a 24 in
  // flat top with 32 in ramps (20.6°), close to the slope a robot climbs as a real Bridge tips.
  ...(
    [
      { id: 'bridge', name: 'Alliance Bridge', side: 'blue', y: BLUE_BRIDGE_Y, color: 'alliance' },
      { id: 'coop-bridge', name: 'Coopertition Bridge', side: 'neutral', y: CY, color: '#f2f2f2' },
    ] as const
  ).map((b): FieldElement => ({
    id: b.id,
    name: b.name,
    side: b.side,
    shape: {
      kind: 'hull',
      vertices: [-1, 1].flatMap((sy) => [
        { x: -BRIDGE.length / 2, y: (sy * BRIDGE.width) / 2, z: 0 },
        { x: BRIDGE.length / 2, y: (sy * BRIDGE.width) / 2, z: 0 },
        { x: -BRIDGE_TOP_HALF, y: (sy * BRIDGE.width) / 2, z: BRIDGE.height },
        { x: BRIDGE_TOP_HALF, y: (sy * BRIDGE.width) / 2, z: BRIDGE.height },
      ]),
    },
    position: { x: CX, y: b.y, z: 0 },
    color: b.color,
    friction: 1.0,
    nav: 'ramp',
    // G25: "Robots may not contact or otherwise interfere with the opposing Alliance Bridge."
    ...(b.side === 'blue' ? { navOpponent: 'wall' as const } : {}),
    source: `${M(21, '2.2.5: 48 x 88 in, 12 in up when level, double hinge')}; ${D(2, 'centered on the center line, long side along the court')}`,
  })),
  // One Barrier between blue's Bridge and the Coopertition Bridge; its rotation is the other one.
  {
    id: 'barrier',
    name: 'Barrier',
    side: 'blue',
    shape: {
      kind: 'hull',
      vertices: [-1, 1].flatMap((sy) => {
        const hy = (CY - BRIDGE.width / 2 - BRIDGE.width) / 2;
        return [
          { x: -BARRIER_BASE / 2, y: sy * hy, z: 0 },
          { x: BARRIER_BASE / 2, y: sy * hy, z: 0 },
          { x: -1 * IN, y: sy * hy, z: BARRIER.height },
          { x: 1 * IN, y: sy * hy, z: BARRIER.height },
        ];
      }),
    },
    position: { x: CX, y: (BRIDGE.width + CY - BRIDGE.width / 2) / 2, z: 0 },
    color: '#8d949c',
    nav: 'ramp',
    source: `${M(21, '2.2.5: 4 in tall, 6 in wide steel Barriers between the Bridges')}; base widened to 30 in`,
  },
];

// ---------------------------------------------------------------- pickups and spots

/** A ball's center resting on a level Bridge top. */
export const ON_BRIDGE_Z = BRIDGE.height + BALL_R;
/** Where the robot's center waits to tip a Bridge's front-court end toward itself (blue: x > center). */
export function bridgeEndZone(y: number): Region2D {
  return rect(BRIDGE_X1 + 0.3, y - 0.45, BRIDGE_X1 + 1.1, y + 0.45);
}
/** The Inbound Slot's mouth, where overflow balls roll out onto blue's Alley. */
export const SLOT_EXIT: Vec3 = { x: 0.15, y: INBOUND.width / 2, z: INBOUND.slotLow + BALL_R };
/** Robot center docked under the slot (backed up against the wall). */
export const INBOUND_ZONE = rect(0.45, 0.4, 1.1, 1.2);
/**
 * Balance spots on a Bridge: two robots, one on each half (`BRIDGE` length 88 in), each driven on from
 * its own end. A robot centered in a spot rests on the flat top (`BRIDGE_TOP_HALF`) rather than on a
 * ramp, so it doesn't slide off while it balances; the balancing itself is the timed endgame action
 * (ADR 0003). Two 34.5 in deep robots at 0.98 m apart fit; two 44.5 in long ones jostle.
 */
export function balanceSlots(x: number, y: number, dy = 0.35): Region2D[] {
  return [-1, 1].map((k) => rect(x + k * 0.49 - 0.09, y - dy, x + k * 0.49 + 0.09, y + dy));
}
/** Where bots line up before driving onto each `balanceSlots` spot: on the center line, past the ramp's foot. */
export function bridgeApproach(y: number): Vec2[] {
  return [
    { x: BRIDGE_X0 - 0.8, y },
    { x: BRIDGE_X1 + 0.8, y },
  ];
}
