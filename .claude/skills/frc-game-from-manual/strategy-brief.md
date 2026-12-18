# Strategy brief: what OutlierSim needs from the strategy analysis

This file is for the **strategy specialist**: the kickoff analysis that runs alongside the OutlierSim build. It sets out what a season's **strategy brief** must contain and why, so the specialist can build a skill that writes one. The `frc-game-from-manual` skill reads the brief when it builds the season's game (`SKILL.md`, "Strategy brief"), and ADR 0015 records the decision.

The specialist delivers one markdown file per season, `<year>-<slug>-strategy-brief.md`, with the sections in "The brief, section by section" below, in that order and under those headings.

**Spec revision 3** (2026-12-18): the kickoff cutoff is dropped. A brief may use any source, the season's own matches, Chief Delphi threads and build blogs included, as long as every value from the season's own play is labeled `[SEASON <source>]` and the header says what season data was used and how recent it is (ground rule 1, section A).

**Spec revision 2** (2026-12-18), after the 2026 REBUILT dry run:

- **Ranking points (section I)**: each forecast rate is now derived from section K's robot outputs, with the arithmetic shown. The 2026 brief forecast ENERGIZED at 55 %, while its own tiers implied about 75 %.
- **KitBot (sections D and K)**: the KitBot is described from its documentation in drop 1, its own block in section D, then placed in a tier in section K. The 2026 brief left it as a guess. New label `[KIT]`.

## What OutlierSim is, and why it wants the brief

OutlierSim turns an FRC game manual into a 3D browser game. A student drives one robot in a 3v3 match. The other five robots are bots, dealt from **seven robot types, one per seventh of the real robots at an average in-season event**, best to worst. A random alliance should play like a typical qualification match, not a district championship. Students can also pick alliance presets (lineups), give bots jobs (roles) and watch bot-only matches with win probabilities.

The engine handles physics, scoring, fouls and bot driving. What a new game needs from people is **judgment about how the game will be played**: what robots will be built, what jobs they'll take, what strategies the rules allow, and where the traps are. Past builds made without that judgment were wrong in exactly those places:

- 2024: no passing, no SOURCE defense, bots that never held a shot for the AMP multiplier. Those were the strategies teams talked about all season.
- 2024: climbs at 2023's platform rates, 1.5× too many.
- 2025: the PROCESSOR looked free because the human player's NET accuracy was guessed at 35 % (real: 86 %), so bots processed 4.7× too much ALGAE.
- 2025: 25× too many shallow climbs (real teams built for the deep CAGE or no climb), and only a third of the real AUTO RP (real low-tier robots drove forward in auto even when they scored nothing).

The brief is where those calls get made, by the analysis that is already making them.

## Ground rules (hard)

### 1. Sources: anything, labeled by where it came from

Any source is allowed:

- the manual (the current revision when the brief is written) and Team Updates;
- the reveal video, field drawings and KitBot documentation;
- earlier seasons;
- **the season's own play**: match results (TBA, Statbotics, match13), scouting, match video, Chief Delphi threads, build blogs, robot reveals, and the specialist's own notes on the season.

The owner dropped the kickoff cutoff on 2026-12-18. Blind briefs were needed only for testing the pipeline on past seasons.

What the sim still needs is to **know which claims are kickoff reasoning and which are observed**:

- label every value that comes from the season's own play `[SEASON <source>]`;
- say in the header what season data was used, and how recent it is.

At kickoff there is none. Later revisions can replace forecasts with what the season shows, which is welcome: each revision should say which forecasts it replaced.

### 2. Describe the whole field, not our robot

OutlierSim needs **every kind of robot at an average in-season event**, from the best to a rookie team's robot. The kickoff analysis aims at one robot that can win NE DCMP. Its 100% robot and DCMP target are useful as the top of the range, but most of the brief is about the other six sevenths.

Timing works the same way: forecast **in-season qualification play** (weeks 1-5 plus district championships, weighted by how many matches each has). Note where DCMP or playoffs differ, but don't make DCMP the default.

### 3. Label every claim

Each number and each forecast carries one label:

| Label           | Meaning                                                                                                           |
| --------------- | ----------------------------------------------------------------------------------------------------------------- |
| `[M p.N]`       | Stated in the manual, page N (add the rule, table or figure: `[M p.34 T6-2]`)                                     |
| `[TU nn]`       | Stated or changed by a Team Update                                                                                |
| `[V m:ss]`      | Seen in the reveal video at that time                                                                             |
| `[DWG]`         | Field drawings or AprilTag table                                                                                  |
| `[KIT]`         | The KitBot documentation (name the document and its date)                                                         |
| `[MODEL]`       | Computed: show the arithmetic or the inputs                                                                       |
| `[ANALOG yyyy]` | Carried over from a named earlier season, with what it was there                                                  |
| `[JUDGMENT]`    | The specialist's call, with a one-line reason                                                                     |
| `[SEASON src]`  | Observed in the season's own play: name the source and its date (`[SEASON TBA wk 1-3]`, `[SEASON CD 2027-02-10]`) |

Give a confidence of high, med or low wherever the value is not stated in the manual.

### 4. Give components, not only totals

The sim adds its own drive-team time (line-up, misses, re-grabs: `alignSec`, fitted on real seasons) on top of mechanism times and travel. Cycle math therefore needs its parts: distance, mechanism time and how precise the alignment must be. Totals alone don't help.

**Don't pre-discount** cycle numbers for real-world slowness; the sim does that once. Don't convert drive speeds into m/s either: give drivetrain choices (swerve or tank, motor family, gearing class, weight class), and the sim derives speeds from them.

### 5. The manual's own terms

Use the manual's names in CAPS (ALLIANCE ZONE, CORAL STATION) and rule numbers (G4xx), so every item can be found in the manual. Keep a glossary for any shorthand the brief introduces (CONTESTED NOTE, SOURCE SPOT).

### 6. Leave out what the sim doesn't use

Leave out:

- our team's own robot choice, requirements list, prototype plans and schedule;
- names or scouting of specific teams;
- mechanism CAD and software detail;
- long verbatim manual passages. Quote only the exact wording of rules that robot-to-robot play depends on: those quotes are wanted.

The brief must make sense to someone with the manual and no other context.

## Delivery

- **File**: `<year>-<slug>-strategy-brief.md`, markdown, the headings below in order, tables where shown. Units as the manual prints them (ft/in, lb) with the page. The sim converts them once, itself.
- **Drop 1, kickoff day, as early as possible**: sections A-D (header, game facts, robot-to-robot rules, design space with the KitBot). The sim's first playable build ships within hours, and drop 1 is an independent second read of the manual to check its extraction against.
- **Drop 2, kickoff day 3-5**: every section.
- **Revisions**: each Team Update or Q&A answer that changes anything, and each batch of season data worth using, gets a new revision: bump `Revision` in the header and list what changed under "Changes since last revision".
- **How it gets to OutlierSim**: the owner uploads the file into the build session (it goes in the git-ignored `work/<id>/`). The two projects share no memory or files, so the brief must be complete in itself.

## The brief, section by section

Each section says what to write, in what shape, and what the sim does with it.

### A. Header

```markdown
# <YEAR> <GAME NAME> strategy brief

- Revision: 2 (drop 2) · Written: 2027-01-12 · Data as of: 2027-01-12
- Manual: rev <X>, <date from the footer>, SHA-256 <if known>
- Team Updates / Q&A read: TU00 (2027-01-09), TU01 (2027-01-11)
- Reveal video: <title, length> | not seen
- Other sources: field drawings rev <X>; KitBot docs <date>; earlier seasons used as analogues: 2022-2026
- Season data used: none | <sources, e.g. TBA weeks 1-3 (to 2027-03-23), Chief Delphi threads, scouting>
- Changes since last revision: ...
```

**Sim use**: recorded in the game's `SOURCES.md`, season data included.

### B. Game facts (a second read of the manual)

Tables, with labels:

- **Match timeline**: auto, transition, teleop, endgame window, and any timed state (a goal that opens or closes, an alliance that can't score in some period).
- **Scoring table**: every way to score, points by period.
- **Ranking points**: each RP's condition and threshold **per event level** (district event, district championship, Championship), and any cooperative bonus that changes a threshold.
- **Game pieces**: type, size, mass, how many, where each is staged at match start, preloads, how pieces come back into play.
- **Field elements**: name, shape, footprint, height, position from the blue alliance wall, which side, and whether robots drive over, under (clearance), through or around it.
- **Field symmetry**: mirror or rotational, with the evidence (which figure or AprilTag pair).
- **Human player stations**: where, what they do, how fast pieces can go in, limits.

**Sim use**: checked row by row against the build's own extraction checklist. Disagreements get resolved from the manual, and the manual wins. The sim plays in-season thresholds unless told otherwise.

### C. Rules that shape robot-to-robot play

One row per rule that changes how robots interact, with **the rule's exact wording quoted**:

| Rule | Quoted wording | Who it protects, where, when | Penalty | How teams will play around it |
| ---- | -------------- | ---------------------------- | ------- | ----------------------------- |

Cover at least:

- protected zones: whose contact counts (the intruder's, the protected robot's, either robot's), all match or late only, "any part of" vs "fully contained";
- pinning: count and release distance;
- limits on how many robots may be in an area or across a line;
- launching, passing and possession limits;
- contact inside the frame perimeter;
- entering the opponent's areas;
- anything that awards points or RP to the opponent instead of a plain foul.

**Sim use**: these become declared fouls the referee calls (`fouls.contact`, `fouls.pinning`) and zones the bots keep out of. The wording decides the model, which is why it must be quoted.

### D. Design space: what robots can be built

1. **Limits that split designs**: frame perimeter, height (start and extended), extension, weight, and every field clearance or opening that some robots will fit and others won't. Say what each split means ("under 26 in: drives under the STAGE; taller: can't").
2. **Ways to do each action**, one row per option:

| Action | Option | Mechanism time estimate (s) | Build difficulty (low/med/high) | Who builds it (which tiers) | Label |
| ------ | ------ | --------------------------- | ------------------------------- | --------------------------- | ----- |

Cover:

- collect: floor intake (touch-it-own-it or precise), station-only, both;
- score: each target by place or shoot, turret or fixed, shot range and positions;
- capacity: how many pieces a robot can hold;
- endgame: each option;
- anything else a robot does: stealing, knocking pieces off, feeding.

3. **The KitBot**, from FIRST's KitBot documentation (published at kickoff), labeled `[KIT]`:
   - drivetrain: type, motors, gearing, wheels and the free speed the docs give;
   - frame size, start and extended height (which clearances it fits under), weight with and without bumpers and battery;
   - how it collects: floor or station only, and how many pieces it holds;
   - how it scores: which targets, place or shoot, from where;
   - endgame, if any, and what its documented auto does;
   - the upgrades teams commonly add in the first weeks `[JUDGMENT]`.

   If the documentation isn't out by drop 1, say so and add it in drop 2. Don't guess the KitBot from the manual.

**Sim use**: each robot type's intake (`timeSec`, floor or station only, reach and height), `place` times, `shooter` (exit speed, spread, reload, range, turret), capacity and endgame times. Mechanism times are hardware only; the drive team's time is added separately.

### E. Scoring actions and cycle math

For every scoring action:

| Action | From → to (field terms) | Distance (ft) | Collect (s) | Score (s) | Alignment precision | Points | Model cycle (s) | Points/s | Label |
| ------ | ----------------------- | ------------- | ----------- | --------- | ------------------- | ------ | --------------- | -------- | ----- |

- **Alignment precision**: how exact the robot must be. Rate it against earlier games:
  - 2023 cone on a pole: hard;
  - 2025 L4 BRANCH: hard;
  - 2025 trough: easy;
  - 2024 SPEAKER from the SUBWOOFER: easy;
  - 2024 AMP: medium.

  Name the one it is most like.

- Give the half-legs too (collect → score, score → collect), so cycles can be combined, and note any target much wider or much more exact than the rest.
- Where an earlier game had a similar cycle, name it with its real cycles per match at an average event `[ANALOG yyyy]`.

**Sim use**: the sim's own cycle check, how much line-up time each target costs (`alignSec`, `ScoringTarget.alignScale`), and which targets bots prefer.

### F. Autonomous

1. Every auto worth running: start, pieces collected and scored, points, model time, what it needs (floor intake, a center-line piece), risks (collisions, center-line rules).
2. **Expected auto by tier**: the share of robots at an average event that score 0, 1, 2, 3+ pieces, and the share that only drive out of the starting zone.
3. Auto-only scoring, LEAVE rules, and any RP that needs every robot to do something in auto.

**Sim use**: each robot type's `auto` routine: pieces, whether it leaves, how often it runs, how often a failed one still drives out.

### G. Endgame

For each endgame option:

| Option | Points | Time (s) | Mechanism cost | Shared structure / one at a time | Tiebreaker? | Expected success by tier | Analogue |
| ------ | ------ | -------- | -------------- | -------------------------------- | ----------- | ------------------------ | -------- |

- The most similar earlier endgame: a drive-on platform (2023) or a hanging climb (2024 chain, 2025 deep CAGE). Real hanging climbs succeed far less often than platform docks.
- Where there's an easy and a hard option: which tiers build for the hard one, which build none, and whether anyone builds only for the easy one. In 2025, 1 % of robots used the shallow CAGE; teams built for the deep one or nothing.
- What robots that can't climb do (park, keep scoring).

**Sim use**: which robot types carry which endgame actions, their times, and `endgameSuccess`.

### H. Human players

- Everything a human player does that changes the score: feeding, throwing, timing a multiplier, pressing a cooperative button.
- **Accuracy sized by the target** for anything thrown, with the analogue: 2024 HIGH NOTE on a small post ~8 %, 2025 NET (big, close) 86 %.
- Decisions the human player makes, and how often a real one would make each: hold a multiplier for two robots, press Coopertition.

**Sim use**: human player station timing, throw accuracy, and the rules for the human player's decisions.

### I. Ranking points and bonuses

One row per RP and per bonus:

| RP / bonus | Condition | Threshold (district / DCMP / Champs) | One robot? Two average? Full alliance? | Cooperative mechanics | Can fouls hand it over? | Forecast rate at an average in-season event | Label |
| ---------- | --------- | ------------------------------------ | -------------------------------------- | --------------------- | ----------------------- | ------------------------------------------- | ----- |

- For a cooperative bonus both alliances must work for (Coopertition): how often both alliances will agree, and what each gives up to get it.
- For a set bonus (links, a full bank): whether teams will build toward it on purpose, and when they give up on it in a match.

**Derive every forecast rate from section K**, and show the arithmetic under the table:

1. **The alliance's mean.** Take the quantity the RP counts (pieces, endgame points, total points) per tier from section K. Average it over the seven tiers, times three robots, plus the human player's share. That is what a random alliance of three different robots gets. This is the same arithmetic as section K's average-alliance check.
2. **The spread.** Within one event, alliance scores spread with a standard deviation of about a third of the mean (2023, 2024 and 2025 alike) `[ANALOG 2023-2025]`. For a threshold on a sum, the rate is the share of a normal distribution with that mean and spread at or above the threshold.
3. **Conditions on robot counts.** For a condition that needs several robots to each do something (two climbs, every robot leaving), count it from the per-tier rates instead: the chance that enough of three randomly dealt robots succeed.
4. **Judgment calls.** If the forecast differs from the derivation (defense, alliances giving up on the RP), give both numbers and the reason.

Worked example, from the 2026 brief's own tiers: the mean alliance scores 3 × (7.8 AUTO + 33.7 TELEOP) + 8 human-player FUEL ≈ 133 FUEL, with a spread of ≈ 44. ENERGIZED (100 FUEL) then comes out at about 77 %, not the brief's 55 %. Either the rate or the tiers had to change.

**Sim use**: how bots value bonuses (`botValue`, `botHold`, whether to push for an RP while it's in reach), and **a check, not a target**: the sim's bonus-RP rates are compared with the forecast, and big gaps get investigated.

### J. Hidden levers

One row each. Say "none" rather than leave a lever out:

| Lever | Finding | Rule | How teams will exploit it | When it appears (wk 1-2 / wk 3-5 / DCMP) | Share of alliances doing it at an average event | Label |
| ----- | ------- | ---- | ------------------------- | ---------------------------------------- | ----------------------------------------------- | ----- |

Levers:

- **supply and choke points**: where pieces come from, how scarce they are, which loading area can be defended;
- **passing and feeding**: legal? from where? which zones are forbidden?
- **saturation**: can the main goal fill up, and what decides matches then?
- **bonus pricing and traps**: is each bonus worth more than one extra cycle?
- **neutral pieces, stealing, knocking pieces off**;
- **asymmetric periods**: what an alliance does while it can't score;
- **field geometry**: which clearances split robot types, and what beats each type;
- **defense rules**: how to defend, how to survive defense;
- **gaming the system**: cooperative bonuses, giving away fouls, ranking tiebreakers.

**Sim use**: roles (feeder, source defender), `passing`, bot valuation rules, `rules.ts` mechanics for timed periods, field clearances. A lever the engine can't model yet goes in the game's Simplifications and the roadmap.

### K. The robot population: seven tiers

**This is the section the sim depends on most.** Describe the robots at an average in-season event, cut into sevenths by contribution, best first. The real KitBot and a low-resource robot belong near the bottom. Where one tier holds two distinct designs (2024's top tier: robots that drive under the STAGE and full-size turret shooters), list both with their share of the tier.

One block per tier:

```markdown
#### Tier 7 (top seventh): <short name, e.g. "under-STAGE all-rounder">

- Share of tier: 100 % | <design A 60 %, design B 40 %>
- Drivetrain: swerve | tank; motor family; gearing class (L2 / L3); weight class (full ~125 lb | light ~100 lb)
- Height class: <fits under X | full height>, start and extended
- Collect: floor (touch-it-own-it | precise) | station only | both; capacity N
- Scores: <target: place | shoot (fixed | turret), from where>; skips: <targets it doesn't do, and why>
- Auto: <routine> runs ~N % of matches; when it fails: <sits | drives out>
- Endgame: <option>, ~N s, success ~N % per attempt | parks
- Reliability: <how often such robots break or do nothing: low | med | high risk>
- Forecast output per match at an average event: auto N pieces, teleop N (by target), endgame N points [MODEL / ANALOG yyyy]
- Basis: <the reasoning, the analogues used>
```

Also list:

- the **KitBot**: which tier it belongs in, built as documented, and where teams that upgrade it land, with each one's share of its tier (the design itself is in section D);
- a **dedicated defender**, if any real team would build one (the menu offers it, the random deal doesn't);
- what a **rookie** or low-resource team's robot can do.

**Sim use**: the seven `RobotArchetype`s. Design choices become the robot's hardware (drive limits via `drivetrain.ts`, intake, shooter, capacity, endgame). Auto and endgame forecasts become its `auto` and `endgameSuccess`. The forecast output is the check the sim's per-type piece counts are compared with. Drive-team line-ups and reliability start from the sim's own fitted tier baselines, scaled by the alignment precision in section E.

### L. Roles and alliance strategies

**Roles**: jobs one robot takes in an alliance:

| Role | What it does in teleop | Target preference (relative weights by target) | Where it waits / works | When it switches jobs | Who plays it (tiers) |
| ---- | ---------------------- | ---------------------------------------------- | ---------------------- | --------------------- | -------------------- |

Examples:

- a feeder that passes pieces from the loading end;
- a cleanup robot that scores what a feeder drops;
- a loading-area defender (source defense);
- a goal-side defender;
- a specialist on one target.

**Alliance strategies**: how a whole alliance plays the clock. The sim already has:

- max cycles;
- early endgame;
- aggressive (defense-heavy);
- close-out (play balanced until the lead is safe, then climb early).

Say which ones fit this game, and describe any new one precisely enough to code. A strategy that can't be coded becomes an open item rather than a vague hint.

**Sim use**: `GameDefinition.roles` (teleop target weights, feeding, defense post), the alliance strategies, defense share. A role the engine can't play yet goes to the roadmap.

### M. Lineups (alliance presets for students)

4-7 alliances students can pick from the menu:

| Name | Robot 1 (tier, role) | Robot 2 | Robot 3 | Strategy | When you'd see it |
| ---- | -------------------- | ------- | ------- | -------- | ----------------- |

Include:

- a powerhouse;
- a typical in-season alliance;
- a defense-heavy one;
- an endgame-first one;
- a rookie or low-resource alliance;
- one per forecast meta structure, such as feeder + cleanup + flex.

**Sim use**: `lineups`. Every lineup is played against itself and against the typical alliance in the plausibility check.

### N. Hypotheses to test in the sim

Meta claims the sim can measure by playing many matches with the same seeds. Each must be specific enough to run:

```markdown
- H1: An alliance of <tier 7 feeder> + <tier 6 cleanup> + <tier 4 scorer> wins more often than <three scorers of the same tiers> against a random in-season alliance. [JUDGMENT: supply is the bottleneck]
- H2: Loading-area defense by a tier 3 robot costs the opponents more points than the tier 3 robot scores. [ANALOG 2024: it didn't]
```

**Sim use**: run with `npm run alliances` once the game is built. The results go back to the specialist (see "What comes back").

### O. Open questions

- Rule wording that could be read two ways, with both readings and which one the brief assumed.
- What to watch in Team Updates and Q&A.
- Anything the specialist couldn't determine.

**Sim use**: the game's `SOURCES.md` Open questions. Assumptions get flagged to the owner.

### P. Glossary

The manual's terms the brief relies on, plus any shorthand the brief introduces, one line each.

## How the sim uses the brief, and what it never takes from it

- **Takes**: design choices, capability sets, tier structure and shares, roles, strategies, lineups, levers, alignment-precision ratings, human player accuracy, auto and endgame expectations, rule readings, hypotheses.
- **Always derives itself**: drive speeds and accelerations (from the drivetrain choice), the drive team's line-up time (the fitted tier baselines, scaled by precision), reliability numbers, physics, positions (from the manual and drawings).
- **Uses forecasts as checks, not targets**: per-tier output, RP rates and cycle counts are compared with what the bots do. A gap gets investigated and explained in `SOURCES.md`; the sim isn't forced to match.
- **Cites the brief**: values that come from it are cited in `SOURCES.md` as the brief's section and label, e.g. `Brief K tier 5 [ANALOG 2024]`.
- **Cites season data as such**: `[SEASON]` values are marked in `SOURCES.md`. Measured per-tier outputs and RP rates stay checks by default. The sim tunes toward them when the owner asks to tune to the real season, recording each tuned value with its earlier value, as the 2023-2025 calibrations did.

## What comes back

After each build, the sim's session can return a short results file for the specialist's next revision:

- the plausibility table: every lineup against itself at easy, normal and hard, with bonus-RP rates;
- each robot type's pieces per match against the brief's per-tier forecast;
- each hypothesis's result: win share, margin and RP, with intervals;
- the Simplifications: brief items the engine can't model yet.

## Checklist before sending

- [ ] Header complete: revision, data-as-of date, manual revision, Team Updates, analogue seasons, season data used.
- [ ] Every value from the season's own play labeled `[SEASON <source>]`; a revision says which forecasts it replaced.
- [ ] Every number labeled; every non-manual value has a confidence.
- [ ] Robot-to-robot rules quoted word for word, with rule numbers.
- [ ] Seven tiers plus KitBot, defender (or "none") and rookie robot, describing an average in-season event, not DCMP.
- [ ] KitBot described from its documentation in section D (or "not out yet"), and placed in a tier in section K.
- [ ] Every RP forecast in section I derived from section K's outputs, with the arithmetic shown; any judgment override gives both numbers.
- [ ] Cycle math gives distances, mechanism times and alignment precision, not only totals, and isn't pre-discounted.
- [ ] Every hidden lever answered, "none" included.
- [ ] No team-private plans, no named teams, no long manual passages.
- [ ] Headings A-P in order, so the sim's reader can find each section.
