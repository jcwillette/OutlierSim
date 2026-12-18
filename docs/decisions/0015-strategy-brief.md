# 0015: A strategy brief from the kickoff analysis feeds the blind build

- Status: accepted; amended 2026-12-18 (sources); source limits superseded by ADR 0016
- Date: 2026-12-18

## Context

The blind builds got the physics and the scoring table about right. What they got wrong was how the game would be played:

- 2024 had no passing, no SOURCE defense and no held shots for the AMP multiplier.
- 2024 climbed at 2023's platform rates.
- 2025 priced the PROCESSOR off a human-player accuracy guessed at 35 % (real: 86 %), built for a shallow climb nobody used, and left out drive-forward autos.

Each was a strategy call, not an engineering one.

The owner runs a separate kickoff strategy analysis that makes those calls in the first week of the season: archetypes, cycle and RP math, hidden levers, a meta forecast. It is written from the manual, before any match is played. The owner asked for a way to hand its results to the game build.

Two problems stand in the way:

- **It uses real data from earlier seasons** (benchmarks, season studies). That is fine for a later season, the same way `robot-baselines.md` is, but not for a stress test of the season itself.
- **It aims at one robot that can win a district championship.** The sim needs every kind of robot at an average in-season event.

## Decision

- **The format.** `.claude/skills/frc-game-from-manual/strategy-brief.md` defines the brief, section by section, with what the sim does with each section. It doubles as the requirements document the specialist builds its skill from.
- **The sources.** The brief is written from the build's own allowed sources (the manual, Team Updates up to a stated cutoff, the reveal video, field drawings, KitBot docs) plus knowledge from **earlier** seasons only. Nothing comes from the season's own matches, Chief Delphi threads or build blogs. For a stress test, nothing comes from that season or later. Every claim is labeled: manual page, model, analogue season or judgment.
- **The scope.** The brief describes the whole field at an average in-season event, in seven tiers, plus roles, alliance strategies, lineups, hidden levers and testable hypotheses.
- **What the build takes.** It uses the brief for judgment calls: designs, tier shares, roles, strategies, lineups, levers, alignment precision, human-player accuracy, and auto and endgame expectations. It still derives drive limits, line-ups and reliability itself, from `drivetrain.ts` and the fitted tier baselines. The brief's forecasts are checks, not targets.
- **Two drops.** Drop 1 (kickoff day) cross-checks the extraction. Drop 2 (day 3-5) feeds a follow-up PR. The first playable build never waits for the brief.
- **What goes back.** The build returns `work/<id>/strategy-results.md`: the plausibility numbers, pieces per robot type against the forecast, the hypotheses' results and the brief items the engine can't model.
- **The gate.** A brief whose cutoff is past kickoff, or that draws on the season's own play, is used only in the parts that don't, unless the owner lifted the rule for that season (ADR 0004).

## Consequences

- Strategy judgment enters the build days earlier, from the analysis that makes it anyway, and every brief value is cited in `SOURCES.md`.
- **The blind-build test gets weaker if the brief leaks.** A stress test with a brief measures the pipeline plus the analysis, which is what kickoff will look like. That holds only if the brief keeps its cutoff, which is why the header states it and the build checks it.
- Both projects use the same model on the same manual, so drop 1's cross-check is not fully independent. It still catches misreads, because the two read for different purposes.
- No engine, schema or game changes. Brief items the engine can't play yet go to Simplifications and the roadmap.

## Amendment (2026-12-18): the brief may use any source

After the 2026 dry-run brief, the owner said blind builds were only needed for testing and asked to relax the brief's cutoff rules.

- **Sources.** A brief may use any source, including the season's own matches, scouting, Chief Delphi threads, build blogs and the specialist's own season notes. "The sources" and "the gate" above no longer apply.
- **Labels.** Every value from the season's own play is labeled `[SEASON <source>]`, and the header says what season data was used and how recent it is (`Data as of`, `Season data used`). In-season revisions may replace forecasts with observed values.
- **What the build does with it.** The build cites `[SEASON]` values as such in `SOURCES.md` and says the build isn't blind. Measured outputs and RP rates stay checks unless the owner asks to tune to the real season. Then the calibration workflow applies (ADR 0004's opt-in comparison, recording each tuned value with its earlier value).
- **What doesn't change.** ADR 0004 still governs what the build itself looks up: the build doesn't query TBA or other match data on its own; season data reaches it only through the brief or an owner-requested calibration.
- **Consequence.** A build from a brief with season data no longer measures how a kickoff build would do. The 2023-2025 stress tests already did that.
