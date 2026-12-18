# 0016: Any source, any time period

- Status: accepted
- Date: 2026-12-18
- Supersedes: ADR 0004; the source limits in ADR 0009, 0012, 0014 and 0015

## Context

ADR 0004 kept every build blind: the manual, the reveal video and general FRC knowledge only. Real matches could be consulted only when the owner explicitly asked. Later ADRs added "later seasons only" limits on the calibrated baselines (0009, 0012, 0014) and a kickoff cutoff on the strategy brief (0015).

The blind rule existed to stress-test the pipeline: a past season built without its own results shows how a kickoff build of a new season would turn out. The 2023, 2024 and 2025 stress tests are done and recorded, each with the blind build's error in its `CALIBRATION.md`.

On 2026-12-18 the owner said blindness had only been needed for testing. They asked to remove every limitation on sources, so that any time period can be looked at from now on.

## Decision

- **Any source may be used, from any time period.** That includes:
  - the current manual and every Team Update;
  - the season's own matches: The Blue Alliance, Statbotics, match13, scouting, match video;
  - Chief Delphi threads, build blogs, robot reveals and remembered results;
  - the strategy brief, whatever its sources;
  - every calibrated season's baselines, for any season, earlier ones included.
- **Real-match comparison is a normal step, not an opt-in.** `npm run calibrate` and per-game `calibration.ts` may be added and run whenever a season has matches. Tuning a game toward its real season is allowed without a separate request. The tuning still records each changed value with its earlier value in `CALIBRATION.md`, as 2023-2025 do.
- **Provenance stays.** Every value is still cited in `SOURCES.md`, with what it came from: the manual page, a Team Update, the brief (with its `[SEASON]` labels), real matches (`CALIBRATION.md`), or an estimate. A build that uses a season's own data says so; "blind" is now a description, not a requirement.
- **At kickoff nothing changes in practice.** A new season has no matches, so its first build still comes from the manual, the video, the brief and the baselines. Real data comes in as the season produces it.

## Consequences

- A past-season build no longer measures how a kickoff build would do. The stress tests already did that: their blind numbers and errors are recorded, and git history keeps the blind builds. A new stress test would need a blind rule for that test alone.
- The checks derived from the manual (`npm run plausibility`: piece ceiling, cycle math, bonus-RP thresholds, difficulty order) stay. They catch definition errors whatever the sources. Real-match comparison sits beside them instead of being gated.
- Copyright and IP hygiene are unchanged: manuals, videos and frames stay out of git, and the field and robots use generic primitives without FIRST logos.
- What the skill, `CLAUDE.md`, the baselines, the tools' comments and the templates say was changed to match. The calibrated games' records of what was blind and when are history and stay as written.
