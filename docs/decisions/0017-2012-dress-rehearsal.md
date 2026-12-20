# 0017: 2012 Rebound Rumble, an isolated dress rehearsal

- Status: accepted
- Date: 2026-12-20

## Context

The owner ran a dress rehearsal of kickoff day: the kickoff strategy analysis wrote a strategy brief (ADR 0015) for 2012 REBOUND RUMBLE as if 2012 were the coming season, and asked for the simulation (`src/games/2012-reboundrumble/`).

The engine, the bot AI, the `frc-game-from-manual` skill and its robot baselines are tuned on the 2023, 2024 and 2025 seasons on purpose, to be accurate for the next season. The owner does not want anything from 2012 to change them. A first version of this build added six engine features for 2012 (a station supply that grows during a match, an opponent-only nav wall, per-bot endgame valuation, endgame approach points, a shooter-tag filter in the bot planner, a plausibility counting change) and lessons to the skill's cookbook. They were taken out before merge.

## Decision

2012 is quarantined:

- **No engine, AI, tool or skill changes for 2012.** The game uses only what the engine already had. What 2012 needs and the engine can't express is listed as a simplification in its `SOURCES.md`, not added to the engine.
- **2012 is not a lesson.** Future builds and calibrations must not use the 2012 module, its numbers, its plausibility results or its comparison with the brief as a worked example, a baseline or evidence for any other season. `robot-baselines.md`, `mapping-cookbook.md`, `strategy-brief.md` and the skill's pitfalls stay as they were.
- **The game stays playable** in the menu, like any other season, and is checked by the per-game tests (validation, audit, bots score, symmetry).

## Consequences

- The 2012 game is simpler than the rules: the Inbound Slot is an unlimited station (no Corral-to-Inbounder ball loop), Bridges are reached by the bots' ordinary paths (they sometimes try a Bridge's side), bots don't avoid the opposing Alliance Bridge in their plans (G25 is still called), Coopertition is not agreed per match, and the bots value an endgame action only by its points. See `src/games/2012-reboundrumble/SOURCES.md`.
- `CLAUDE.md` carries one line telling future sessions to ignore 2012.
- If a later season needs one of the capabilities 2012 lacked, it is designed for that season, from that season's sources.
