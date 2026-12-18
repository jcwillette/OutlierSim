import { DEFAULT_METRICS, num, simCount, type CalibrationSpec } from '../../engine/sim/calibration.ts';

/**
 * Add this to a game once its season has real matches (ADR 0016).
 * Compare sim vs real for <YEAR>. Field names come from `npm run calibrate -- --game <id> --dump`.
 * Register in src/games/index.ts: { definition, calibration }.
 */
export const calibration: CalibrationSpec = {
  // early district event, strong district championship / regional, championship division
  events: ['<yyyy><event>', '<yyyy><event>'],
  // or every official event of the season (its average match): season: <yyyy>, events: [],
  // 2023-chargedup/calibration.ts is the worked example.
  metrics: [
    ...DEFAULT_METRICS,
    // {
    //   name: 'Teleop <piece> in <target>',
    //   real: (b) => num(b, 'teleop<Target>Count'),
    //   sim: (s) => simCount(s, '<target base id>', 'teleop'),
    // },
    // { name: 'Endgame points', real: (b) => num(b, 'endGame...Points'), sim: (s) => s.breakdown.endgame },
  ],
  notes: 'What was tuned to match, and the known gaps.',
};

void num;
void simCount;
