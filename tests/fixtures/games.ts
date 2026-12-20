import { GAMES } from '../../src/games/index.ts';

/**
 * The games the per-game tests (`games`, `audit`, `symmetry`) run for: every registered game, or
 * only those named in `GAME=<id>[,<id>]` while one is being built (`npm run check -- --game <id>`
 * sets it). A name that matches no game is an error, not an empty run.
 */
export function gamesUnderTest() {
  const only = process.env.GAME?.split(',').filter(Boolean) ?? [];
  const list = only.length ? GAMES.filter((g) => only.includes(g.definition.id)) : GAMES;
  if (only.length && list.length !== only.length) {
    const known = GAMES.map((g) => g.definition.id).join(', ');
    throw new Error(`GAME=${process.env.GAME}: unknown game id. Registered: ${known}`);
  }
  return list.map((g) => [g.definition.id, g.definition] as const);
}
