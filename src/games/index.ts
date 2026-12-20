import type { CalibrationSpec } from '../engine/sim/calibration.ts';
import type { GameDefinition } from '../engine/sim/types.ts';
import { definition as reference } from './0000-reference/definition.ts';
import { calibration as chargedUp2023Calibration } from './2023-chargedup/calibration.ts';
import { definition as chargedUp2023 } from './2023-chargedup/definition.ts';
import { definition as reboundRumble2012 } from './2012-reboundrumble/definition.ts';
import { calibration as crescendo2024Calibration } from './2024-crescendo/calibration.ts';
import { definition as crescendo2024 } from './2024-crescendo/definition.ts';
import { calibration as reefscape2025Calibration } from './2025-reefscape/calibration.ts';
import { definition as reefscape2025 } from './2025-reefscape/definition.ts';

/**
 * Every playable game. Add new seasons here (newest first). `hidden` games are left out of the
 * student-facing menu unless ?dev=1 is set.
 */
export interface GameEntry {
  definition: GameDefinition;
  hidden?: boolean;
  /** How to compare against real matches (see tools/calibrate.ts, ADR 0016). */
  calibration?: CalibrationSpec;
}

export const GAMES: GameEntry[] = [
  // Built blind from the official 2025 materials as of January 2025 (manual, field drawings), with
  // only the 2023 and 2024 builds as reference models, then calibrated to the real 2025 season on the
  // owner's request: see its SOURCES.md and CALIBRATION.md.
  { definition: reefscape2025, calibration: reefscape2025Calibration },
  // Built blind from the kickoff manual (6 Jan 2024), then calibrated to the real 2024 season on the
  // owner's request: see its SOURCES.md and CALIBRATION.md.
  { definition: crescendo2024, calibration: crescendo2024Calibration },
  // The owner asked for a real-match comparison of 2023 (ADR 0004): see its CALIBRATION.md.
  { definition: chargedUp2023, calibration: chargedUp2023Calibration },
  // A kickoff-day dress rehearsal (2026-12): built from the 2012 manual, field drawing FE-00035 and a
  // rehearsal strategy brief only, as if 2012 were the coming season. See its SOURCES.md.
  { definition: reboundRumble2012 },
  { definition: reference, hidden: false },
];

export function findGame(id: string): GameDefinition | undefined {
  return GAMES.find((g) => g.definition.id === id)?.definition;
}
