# 0017: 2012 Rebound Rumble, a kickoff-day dress rehearsal with a strategy brief

- Status: accepted
- Date: 2026-12-19

## Context

The owner ran a dress rehearsal of kickoff day: the kickoff strategy analysis wrote a full brief (ADR 0015, both drops) for 2012 REBOUND RUMBLE as if 2012 were the coming season, and asked for the simulation. It is the first build to use a strategy brief, and the first game whose pieces go round in a loop: a ball scored on a wall drops into the opponents' Corral, and their Inbounders feed it back into play.

Three things the engine couldn't express:

1. **A human-player supply that grows during the match.** Station `supply` was a fixed number. 2012's Inbound Slot starts empty and gains a ball each time the opponents score.
2. **A sided element only the other alliance must avoid.** G25 forbids contact with the opposing Alliance Bridge, but the alliance's own robots drive on it.
3. **Endgame actions whose worth depends on teammates.** A 2012 Bridge counts only if every robot on it balances, so a weak balancer that tips it spoils a partner's 10 points; Coopertition is worth 2 QP (about a win) for 0 match points, and the alliance sends its surest balancer.

Building it also exposed three bot-planning gaps that no earlier game had hit:

- Bots planned shots at targets their shooter's `tags` don't allow (the engine refused the shot, so the bot waited forever).
- A short-range shooter's outer shot spots sit within 0.4 m of its range limit, and bots stop 0.4 m short of a spot. 2012's Fender shooter stopped out of range for good. (2024's short-range shooters happen to have spots further inside their range.)
- A narrow drive-on platform (a 48 in wide Bridge) can only be mounted from its ends, but the nav grid lets bots approach a ramp from any side.

## Decision

Engine additions, all opt-in; 2023, 2024, 2025 and the reference game are bit-identical (`npm run bench -- --compare`):

- `RulesContext.addStationSupply(stationId, alliance, n)`: a station's supply can grow (or shrink) per alliance during the match. `Match.stationLeft` / `stationSupply` read it; the bots and the renderer use them.
- `FieldElement.navOpponent: 'wall'`: the other alliance's bots plan around a sided element (physics unchanged).
- `GameRules.botEndgameValue(ctx, alliance, actionId, robotId)`: extra worth of an endgame action to a bot, like `botValue` for targets. With the hook defined, bots skip actions whose expected worth is 0 or less. `RobotInfo.archetype` lets the rules tell robot types apart.
- `EndgameAction.approach`: a point per zone that bots drive through first (the foot of a narrow ramp).
- Bots plan shots only at targets their shooter's `tags` allow (the same test as `Match.shotOption`).

The game, `src/games/2012-reboundrumble/`:

- Built from the 2012 manual (archived final compilation, SHA-256 recorded), drawing FE-00035 and the brief (rev 2). No 2012 match data, by choice: this is a rehearsal of kickoff day.
- The ball loop, unused preloads, Bridge balance logic, Coopertition and G16 / G25 calls are in `rules.ts`.
- Seven robot types from the brief's tiers; drive limits from `drivetrain.ts` (tank, CIM), line-ups and reliability from `robot-baselines.md`.
- The short-range shooter problem is handled in the game (the Fender shooter's range is 2.8 m) rather than by changing where bots stop, which would change 2024's matches.

## Consequences

- The brief went through a build: sections B-D cross-checked the extraction (one disagreement, the Key's distance from the wall, settled by the drawing in the manual's favor), K set the robot types, G / I the bots' endgame valuation, L / M the roles and lineups. `work/2012-reboundrumble/strategy-results.md` goes back to the specialist.
- The sim's average alliance scores about 29 points against the brief's ~43 forecast ([MODEL], low, possible leak). The gap is in Hoop points (supply and cycle length) and Coopertition (6 % against 23 %); see `SOURCES.md`. Comparing with real 2012 events (`npm run calibrate`) is the follow-up.
- A static Bridge can't be tipped; balancing is a timed action on the robot's half of the flat top (ADR 0003).
