---
name: frc-game-from-manual
description: Generate a playable OutlierSim game module from an FRC game manual (PDF) and reveal video, plus a strategy brief, real match data or any other source that helps. Use when the user provides a manual and/or game reveal video, asks to "make the game for <year>", or to add, update, tune or calibrate a season.
---

# FRC game from manual

Turn an FRC game manual (plus the reveal video) into `src/games/<year>-<slug>/`. That folder holds a typed `GameDefinition`, an optional `rules.ts` and `SOURCES.md`. The generic engine does the rest.

At kickoff the owner hands the result to students within hours or days, so **get to a playable, honest game first, then refine**. Every number must be traceable to its source (the manual, a Team Update, the strategy brief, real matches) or marked as an assumption.

**Use any source, from any time period** (ADR 0016). The manual, the video and general FRC engineering knowledge come first, because at kickoff that's all there is. Once a season has matches, use them too:

- The Blue Alliance, Statbotics, match13, scouting and match video;
- Chief Delphi threads, build blogs and robot reveals;
- what you remember of how a season played out.

Compare with real matches and tune to them whenever a season has any ("Compare with real matches and tune" below). Cite where every value came from, and say in `SOURCES.md` which values come from the season's own play.

**The robot baselines in `robot-baselines.md` are general knowledge.** They were calibrated on the 2023 season (ADR 0009), the 2024 season (ADR 0012) and the 2025 season (ADR 0014): how real drive teams, autos, endgames and breakdowns perform, tier by tier, and what carried over from one season to the next ("Lessons from 2024", "Lessons from 2025"). Use them for any season.

**A strategy brief, when the owner supplies one, is an input like the manual** (ADR 0015). The kickoff strategy analysis writes it to the format in `strategy-brief.md` (in this skill folder): game facts, the robot-to-robot rules quoted, the design space, cycle math, the robot population in seven tiers, roles, lineups, hidden levers and hypotheses to test. It may use any source, the season's own matches, Chief Delphi threads and build blogs included. Every value from the season's own play is labeled `[SEASON <source>]`, and the header says what season data was used and how recent it is. Use the brief for the judgment calls (what robots, jobs and strategies the game will have). Drive limits, line-ups and reliability come from `drivetrain.ts` and `robot-baselines.md`. Cite `[SEASON]` values as such in `SOURCES.md`. Its forecasts (`[MODEL]`, `[JUDGMENT]`) are checks. Its measured `[SEASON]` outputs and RP rates can be tuning targets, like real matches ("Compare with real matches and tune" below).

Read `CLAUDE.md` first if it isn't already in context. The schema source of truth is `src/engine/sim/types.ts`, so read it fully before writing a definition. `src/games/0000-reference/` exercises every engine feature; `src/games/2023-chargedup/` is a full real-season build (node grid, shelf stations, a shared platform, declared fouls).

## Inputs

- **Manual PDF** (required). If the user gives a URL, `curl -L -o work/<id>/manual.pdf <url>`. FIRST's blob storage is reachable from the cloud container.
- **Archive what you built from.** FIRST replaces the file behind the manual URL with each revision (the 2023 URL now serves the April copy, so the January build can't be re-checked). Record the revision and date from the manual's footer and the SHA-256 (`work/<id>/manual/meta.txt` after ingest) in `SOURCES.md`, and the Team Updates you read. `work/` is git-ignored, so tell the owner to keep a copy of the kickoff PDF.
- **Reveal or animation video** (strongly recommended). YouTube's bot check refuses downloads from the cloud container ("Sign in to confirm you're not a bot", tested 2026-11 and 2026-12-28 with the network open). Never pass cookies or otherwise get round it. Try, in this order:
  1. `pip install yt-dlp`, then `tools/ingest-video.sh <youtube-URL> <id> 3`. It looks for the Internet Archive's mirror first (`archive.org/details/youtube-<id>`, saved by volunteers: the 2025 animation was there about 90 minutes after it went up, in 1080p with captions; 2023's and 2024's never were), then tries yt-dlp once. On kickoff day, rerun it every hour or so while you work from the manual.
  2. **The owner's built-in browser**, when the session is linked to their computer (the `Claude_Browser__*` tools). Open the watch page with `preview_start`, skip any ad (the "Skip" button), then paste `tools/browser-video.js` into `javascript_tool` and run `await osSetup()` and `await osTranscript()` (the narration with timestamps; save it to a file). For each time you want, `await osGrab(t)` paints the 1080p frame over the window; take a `computer` screenshot at scale 1, whose file lands in the container (the tool prints its path). Then `tools/ingest-browser-frames.sh <id> --source <URL> --captions transcript.txt 15=<shot.jpg> 40=<shot.jpg> ...` writes `video/frames/`, `sheets/` and `captions.txt` as `ingest-video.sh` does. A frame every 5 s of a 150 s animation is 30 screenshots; add frames where the narration names an element or a scoring action. Nothing is downloaded onto the owner's computer. Tested on the 2023 and 2024 animations (2026-12-28).
  3. Ask the owner to upload the video file, and run `ingest-video.sh` on it (scene changes need the file).
- **Strategy brief** (optional, `strategy-brief.md` format): `<year>-<slug>-strategy-brief.md`, uploaded by the owner into `work/<id>/`. It arrives in two drops: sections A-D on kickoff day, the rest by day 3-5, then revisions after Team Updates. Don't wait for it: the playable build ships without it, and the brief feeds the next PR. Record its revision, data-as-of date, season data used and SHA-256 in `SOURCES.md`.
- Optional: WPILib's AprilTag field layout JSON for the season (exact field size and element poses), and the official field drawings PDF.
- **Never commit manuals, videos or frames** (copyright, size).

Pick the id `<year>-<slug>` (lowercase game name, e.g. `2027-<name>`) and create a branch `game/<id>`.

## Step 1: Ingest

```bash
tools/ingest-manual.sh work/<id>/manual.pdf <id>
tools/ingest-video.sh work/<id>/video.mp4 <id> 3
```

Then **read, don't skim**:

1. `work/<id>/manual/headings.txt` and `index.md` map out the manual; `rules.md` lists every rule (G/H/R/...) with its page and first line; `meta.txt` has the SHA-256 and dates for `SOURCES.md`.
2. Read in full the text pages for: Game Overview, Arena/Field (every element), Game Pieces, Match timing and periods, Scoring (the points table), Ranking Points, Human Player rules, the robot construction limits that affect play (frame perimeter, height, extension, weight, motors), and the **robot-to-robot G-rules** (pinning, protected zones, "right of way", endgame protection). The exact wording of those rules decides the model ("any part of", "regardless of who initiates", "fully contained", how far apart ends a pin), so quote it in `SOURCES.md`.
3. Look at the contact sheets in `manual/sheets/`, then the high-res figure pages in `manual/hi/`. Dimensioned field drawings matter most. Render any page in more detail with `tools/ingest-manual.sh <pdf> <id> --page N`.
4. Look at the video sheets in `video/sheets/` for layout, element shapes, and how pieces move and get scored. Use `captions.txt` if present. **The manual wins every conflict with the video.**

## Step 2: Extract to a checklist (before writing code)

Copy `extraction-checklist.md` (in this skill folder) to `work/<id>/checklist.md` and fill in every row with a value, a citation (`Manual p.34, Table 6-2`), and a confidence (high / med / low). Convert all imperial units to meters and kilograms here, once, showing the arithmetic (`src/engine/sim/authoring.ts`: `IN`, `FT`, `LB`, `feet(ft, in)`).

Use `mapping-cookbook.md` to decide how each mechanic maps onto the schema, `rules.ts` or a simplification. List anything the engine can't represent under **Simplifications**. Tell the user about these. Don't silently drop rules.

If a strategy brief is in `work/<id>/`, check the checklist against its sections B-D row by row (timeline, scoring, RP thresholds, pieces, elements, symmetry, the quoted robot-to-robot rules, the design limits). It is an independent read of the same manual, so every disagreement is a likely extraction mistake on one side: settle it from the manual page, which wins, and note in the checklist which side was wrong.

## Step 3: Write the module

1. `npm run new-game -- <id> "<Game Name>"` copies the template to `src/games/<id>/` with the id, year and name filled in, registers it first in `src/games/index.ts`, and puts the extraction checklist in `work/<id>/` if Step 2 hasn't. The template is typechecked in CI, so it always matches the schema. Fill in `definition.ts` from the checklist. Remember:
   - **Coordinates**: WPILib frame (meters, origin at the blue alliance wall corner, +X toward red, +Y left as seen from blue). Author **only the blue half**. Set `field.symmetry` to `'rotational'` or `'mirror'` to match the real field, and check the drawings rather than assuming by season. Ask which side of the field each alliance's scoring structures and loading zones sit on. 2023 (Charged Up) is **mirrored**: both alliances' grids are on the scoring-table side. 2024-style fields are mirrored too.
   - Mark anything that exists once (center-line pieces, shared elements) as `side: 'neutral'`.
   - Use the authoring helpers (`rect`, `poly`, `circle`, `cite`, `feet`, `IN`, `LB`) and keep the manual's own figures in the expressions (`feet(18, 0.5)`, `14.25 * IN`) so a reviewer can check them against the page.
   - Every `source` field cites the manual (`const M = cite('Manual')`, then `M(47, 'Table 6-2')`).
   - Model field geometry with the minimum set of boxes, cylinders and hulls that gives the right _driving_ feel: footprints, chokepoints, things to drive around or under, and scoring heights. **Keep heights true to the manual** and tell the bots' navigation how to treat an element with `nav`: `'ramp'` for platforms and ramps they drive over, `'wall'` for guards and curbs they must not cross, `'none'` for structures they fit under. Elements robots drive under, such as a high stage, need `solid: false` on the overhead part and separate solid legs.
   - Make apertures generous enough to reflect real scoring success, but no bigger than the real opening.
   - When one structure has many similar targets (a node grid, reef branches, shelves), generate them in a `layout.ts` that both `definition.ts` and `rules.ts` import (2023's grid is the pattern).
   - Start poses face the structure the preload goes to, inside the starting zone.
2. **Fouls**: declare the season's protected-zone contact rules as `fouls.contact` and its pin count as `fouls.pinning` (see the cookbook). The engine calls them on bumper contact, and the bots read the same zones, so they play clean around them. A rule whose penalty isn't a foul (2023 G209 awards points) goes to `botHints.endgameProtectedZones` plus Simplifications.
3. **Ranking points**: use the declarative kinds first (`piecesAtLeast`, `endgamePointsAtLeast`, `pointsAtLeast` with `sources`, `scoreAtLeast`); `custom` only for adjacency or coopertition logic.
4. **Robot archetypes** (7 is best): design them from what the reveal and manual imply competitive robots will do, one per seventh of real robots, best to worst (`robot-baselines.md` has the tiers): a "full-field" all-rounder (top seventh), then robots that do every kind of scoring at falling rates (in 2024 every real tier put ~30 % of its pieces in the low goal; in 2025 real tiers 3-5 put most of their CORAL on the top level, so build middle tiers as weaker versions of the top design, not as robots that skip the hardest goal), a mid-tier robot, a weak scorer, the Kit of Parts robot as the kit documents it, and a low-resource robot. Then the menu's random preset plays like an average event. Where a field structure has a clearance that matters, split the top tier into a short and a full-size build (`FieldElement.clearance`, `dealWeight`). A dedicated defender can be offered with `dealWeight: 0`; real defense was mostly played by capable robots given the job. Use real-world numbers:
   - Drive and weight: don't type m/s numbers. Pick each archetype's COTS drivetrain and weighed robot weight, and derive the limits with `src/engine/sim/drivetrain.ts`: `mass: onFieldMass(lb)`, `drive: driveFor(swerve(MOTORS.krakenX60, GEARINGS.mk4L2, lb), maxOmega)`. Use `tank(...)` for kitbots and pushers, and `{ tipping }` for tall robots. That gives swerve 12.5-15.5 ft/s (3.8-4.7 m/s) and 23-31 ft/s², tank 10-13 ft/s. Weight comes from the manual's limit (125 lb excluding bumpers and battery through 2024; check the current rule): ~125 lb for full-weight robots, 90-110 lb for light or simple ones, plus ~13 lb battery and 12-15 lb bumpers. Use the season's legal motors (Kraken X60 / X44, NEO Vortex, Falcon 500, NEO). `maxOmega` 5-10 rad/s (driver comfort).
   - Mechanism times (the hardware; programmed autos use these alone): intake 0.25-0.6 s (the robot stops that long to grab), placing 0.6-3 s by height and precision, shooter spread 1-3° for good robots and 4-6° for basic ones, climb 3-8 s.
   - The drive team, per tier, from `robot-baselines.md`: `alignSec` (teleop line-up per pickup and placement: 2.6 s for the top seventh up to 17-20 s for the bottom two in 2023, scaled to how precise the new game's scoring is), the `auto` routine (`pieces`, `leave`, `success`, and `driveOut`: real robots that don't score in auto still drive forward, 73-99 % by tier in 2025), `endgameSuccess` and endgame times, and `reliability` (0.75-0.97, which drives breakdowns, power losses and bot lapses). Without them, bots play like perfect drivers: the 2023 blind build scored 140 points per alliance against a real 85. Take the endgame from the season whose endgame is most like the new one: a hanging climb from 2024's rates (61 % ONSTAGE at the top, 5 % at the bottom; they fit 2025's deep CAGE too), a drive-on platform from 2023's; the 2024 blind build used 2023's for a chain climb and climbed 1.5× too often. With a hard and an easy climb, real robots build for the hard one or none (2025: 1 % hung from the shallow CAGE). Where one target is much wider or much more precise than the rest, scale its line-up (`ScoringTarget.alignScale`; 2025: the trough 0.9, L4 1.2).
   - Frame and bumper size from the robot rules, typically 0.8-0.95 m square with bumpers.
   - **With a strategy brief**, its section D describes the KitBot from its documentation (build that robot type from it), and its section K is the tier structure: take each tier's design choices (drivetrain, weight and height class, intake, targets and how it scores them, capacity, endgame, split designs with their shares as `dealWeight`) and its auto and endgame expectations. Section D gives mechanism times, section E each target's alignment precision (scale `alignSec` and `alignScale` from the baselines by it), section H human-player accuracy. Drive limits, line-ups and reliability still come from `drivetrain.ts` and `robot-baselines.md`. Its per-tier output forecasts are checks for step 4, not targets. Cite brief values as `Brief K tier 5 [ANALOG 2024]`.
   - Then add 4-7 `lineups`: alliance presets students can pick (a powerhouse, a typical alliance, specialists, a defense lineup, an endgame-first lineup, rookies), each with an optional `strategy`. A brief's section M lists them. `npm run plausibility` plays every one of them.
5. `rules.ts` holds only the mechanics the schema can't express (see the cookbook). Keep the rules state in `ctx.vars`. Use `ctx.setIndicator` so players can see the mechanic's state on the HUD. Recompute expensive state only when it can have changed (set a flag in `onScore`, act on it in `onTick`), take one `ctx.robots()` snapshot per tick, and never prefer a fixed direction or alliance order: blue and red must play the same game (ADR 0007).
6. `botHints` is optional. Use `targetWeights` to stop bots wasting time on low-value targets, `endgamePreference`, `endgameOrder` (boarding order on a shared platform), `protectedZones` / `endgameProtectedZones` only to override what the declared fouls give the bots, `endgamePathZones` for a zone protected only late in the match (keep it out of `protectedZones`, or bots lose routes real teams used), and a `defenseShare` (0-0.34) if defense is a big part of the game. For a set bonus real teams build on purpose (2023 links, a level that lowers an RP threshold for both alliances), give `rules.ts` a `botValue` that tells bots what a target is worth right now (2023's is the pattern); value the piece that completes a bank more than the first, and only in teleop if autos wouldn't bother. For a timed multiplier, add a `botHold` so bots wait for it (2024's AMPLIFICATION is the pattern).
   - A piece that blocks a goal until a robot clears it (2025 REEF ALGAE) gets `knockOff` and a `botStationValue` for what clearing it opens: real robots knocked most of them to the floor rather than scoring them.
   - A goal that feeds the opponent (2025's PROCESSOR fed the opposing HUMAN PLAYER's NET) gets a `botValue` of its net worth, the opponent's expected points included. A shared bonus both alliances must work for (Coopertition) is agreed per match, not always on; a set-bonus push (`botValue` toward an RP) should switch off when the alliance can't finish it in the time left.
   - **Real strategies the rules allow** get a role or a hint at kickoff: if pieces may be passed (check the launching rules), declare `passing` and a feeder role (`feeds: true`); if a loading area can be choked, a `defense: 'source'` role; offer them in lineups. 2024's blind build had none of these, and they were the strategies teams talked about all season. A strategy brief's sections J (hidden levers) and L (roles and alliance strategies) are the list to work through: model each lever and role, or name it under Simplifications and in `docs/ROADMAP.md`. Its section I says how bots should value each bonus (`botValue`, `botHold`, a per-match cooperation chance).
7. The scaffolder registered the game in `src/games/index.ts`, newest first; check the comment above its entry says what it was built from.
8. Fill in `SOURCES.md` with the manual revision and SHA-256 (and the strategy brief's revision, data-as-of date, season data used and SHA-256, if one was used), every value with its citation and confidence, the fouls with their quoted wording, Simplifications and Open questions (a brief's section O included). Say what each archetype number is based on: manual constraints, typical mechanism speeds, the tier baselines, the brief, or the season's real matches.

## Step 4: Verify

```bash
npm run check -- --game <id> --static      # while the definition takes shape: typecheck, lint, this game's tests (~7 s)
npm run check -- --game <id> --quick       # while iterating: the same plus 6 matches at normal (~20 s)
npm run check -- --game <id> --e2e         # before shipping: the full plausibility matrix too, then a build and the browser smoke test for this game
```

Then `npm run shots -- --game <id>` for the visual check below. `check` is these steps, which can also be run one at a time: `npm run typecheck && npm run lint`, `GAME=<id> npx vitest run tests/games.test.ts tests/audit.test.ts tests/symmetry.test.ts`, `npm run plausibility -- --game <id> --md work/<id>/plausibility.md`, `npm run build && node tests/e2e/smoke.cjs --game <id>` (no errors in a browser, screenshot in `test-results/<id>.png`). Before the PR, run the whole suite once (`npm test`, `npm run test:e2e`): CI runs every game.

- The per-game tests (for this game alone with `GAME=<id>`, otherwise for every registered game): valid definition, an idle match, bots score, every robot type drives, red's navigation is blue's mirror image, and **the audit**: every target, shot, station, endgame zone and staged piece can be used by a robot type that has the mechanism, from the start poses. An audit error names what the bots can't use and why (a place zone smaller than the robot, a shot no hood can make, a zone walled off, a piece inside an element). Fix the definition, not the bots.
- **Validation warnings** (missing citations, odd sizes) usually point to extraction mistakes. Resolve them or justify them in SOURCES.md.
- **`npm run plausibility`** runs validation, the audit, a piece ceiling from the definition, and every lineup against itself at easy / normal / hard in parallel workers (~1-2 min for 7 lineups on 4 cores; `--matches 6 --difficulties normal`, which `check --quick` uses, for a quick look). Paste its table into `SOURCES.md`, plus the head-to-head table from `--against <typical lineup id> --difficulties normal` (how each preset fares against an ordinary alliance, which is what students pick lineups by). Read every WARN:
  - **Difficulty ordering**: easy < normal < hard on total score.
  - **Bonus-RP rates**: the GDC sets the thresholds as stretch goals. If `normal` bots reach one in most matches, the archetypes are probably too strong or the threshold was misread. 2023's real rates were 14 % and 52 % at in-season events. Report the rates; once the season has real matches, compare them with the real rates.
  - **Piece ceiling**: pieces available (preload, staged, human player supply) against target capacity. Counts must be above 0 and well below it.
  - **Never used**: a target, endgame action or robot type the bots never score with. Unreachable, an impossible shot, never worth it, or a bot-planning gap (2023: kitbots never auto-dock).
  - **Blue vs red** with identical setups: wins and mean score should match within noise (ADR 0007). The tool gives every cell its own seeds; to confirm a suspicious split, run one lineup mirrored over a few hundred seeds.
- **Cycle math** by hand: divide teleop length by an estimated cycle time (travel distance ÷ speed + intake + score action + twice the archetype's `alignSec`) for each archetype. Bot piece counts should be near that, allowing for traffic, and near the tier table in `robot-baselines.md` once scaled for the new game's cycle (`npm run sim -- --game <id> --random --matches 200` prints them per robot type).
- **Physics check of anything robots drive on**: drive each robot type onto ramps and platforms from a slow approach (the bots slow to 1.5 m/s on ramps), as `tests/chargedup.test.ts` does for the Charge Station. A sloped `hull` with `nav: 'ramp'` works at any speed; a box step only with a run-up.
- **Visual check**: `npm run build && npm run shots -- --game <id>` writes `test-results/shots/<id>/`: the student's first driver view, then the overhead, sideline, chase and driver cameras at 1, 20, 80 and 140 s of a bot match (`--times` picks others). Compare them side by side with the field drawings and video frames of the same area: element positions, relative sizes, colors and where pieces are staged. Fix anything that looks wrong. For other views, drive the app with Playwright (flags in CLAUDE.md).
- **Against a strategy brief**, if there is one: compare each robot type's pieces per match (`npm run sim -- --game <id> --random --matches 200`) with section K's forecast, and the bonus-RP rates with section I's. Explain each big gap in `SOURCES.md` (a brief that's too optimistic, a sim gap, a misread) rather than tuning to the forecast. Run each section N hypothesis with `npm run alliances` (common seeds against the random field). Then write `work/<id>/strategy-results.md` for the specialist's next revision: the plausibility table, pieces per type against the forecast, each hypothesis's win share, margin and RP with intervals, and the brief items listed under Simplifications (`strategy-brief.md`, "What comes back").
- Play-test the student's experience: drive with the keyboard, score each target type, do the endgame action, and read the results screen.

## Step 5: Ship

- Update `CHANGELOG.md` and `docs/ROADMAP.md`.
- Commit on `game/<id>` with `feat(games): add <year> <name>` and open a PR. Its body should summarize the simplifications and open questions, show a screenshot, and include the plausibility table.
- After merge, Pages redeploys. Give the owner the student link: `https://<owner>.github.io/<repo>/?game=<id>`.
- Team Updates during the season change rules. Edit the definition, cite the update in SOURCES.md (`cite('TU07')`), and open a PR.

## Kickoff-day fast path

When time matters most, build in this order and ship after step 4, then iterate:

1. Timing, field size and symmetry, the scoring table, pieces and staging (an hour with the manual open).
2. Zones, scoring targets (place zones and apertures), stations, the main endgame action, start poses.
3. One all-rounder archetype and one kitbot, each from `drivetrain.ts`.
4. `npm run check -- --game <id> --quick` (typecheck, lint, this game's tests, 6 matches at normal). Fix audit errors first. Ship.
5. Then: declared fouls, `rules.ts` mechanics (list the skipped ones under Simplifications), the remaining archetypes, lineups, the full plausibility run, the visual check.
6. When the strategy brief's drop 1 (sections A-D) arrives, cross-check the extraction against it. When drop 2 arrives (day 3-5), rebuild the archetypes, roles, lineups and bot valuation from it in a follow-up PR, run its hypotheses, and send back `strategy-results.md`.

## Pitfalls from the stress tests

What the 2023, 2024 and 2025 blind builds ran into, so the next one doesn't:

- **Symmetry**: check the drawings. 2023 is mirrored with both grids on one side, and each alliance's loading zone sits at the opponent's end next to the opponent's community, which makes it a contact-foul hot spot.
- **Heights vs navigation**: the first 2023 build lowered the Charge Station top from 0.23 m to 0.18 m so the bots would treat it as drivable, and its robots could only get on with a run-up (from the bots' 1.5 m/s ramp speed every robot type stalled at the ramp base). Use `nav: 'ramp'` on a sloped hull and keep the manual's height.
- **Rule wording**: G207 said "any part of itself" and "regardless of who initiates contact"; the first version used the robot's center and excused contact the zone's owner caused. Quote the rule, model what it says, and list any leniency under Simplifications.
- **Piece choice at a station**: a station that hands out several piece types gives the first one the robot can hold, unless it has `choice: true` (players switch with F / X, bots ask for what they plan to score). 2023 was built before that existed and still models its double substation as one shelf per piece type.
- **Shared platforms**: `oneAtATime` actions plus `botHints.endgameOrder` (dock-only robots first, the balancer last); auto-only actions use `allowInAuto` and `availableAtRemainingSec: -1`; per-alliance auto limits ("1 robot max") go in `rules.ts`.
- **Perfect drivers**: the 2023 blind build had no drive-team line-up, auto routines or failing endgames, and its random alliances scored 140 against a real 85. Start from `robot-baselines.md`.
- **Thresholds by event level**: a later manual revision can carry a rule meant for one event. 2023's April manual says Sustainability needs 6 links (5 with coopertition); every in-season event used 5 (4), and only the Championship used 6. 2024 raised MELODY for district championships and the Championship too. Read Team Updates for which events a change applies to.
- **Optimistic human players and bonuses** (2024): always pressing Coopertition, landing 25 % of HIGH NOTES and pairing robots on a chain for HARMONY were all several times the real rates (60 %, ~8 %, 7 % of alliances). Estimate human-player feats low.
- **Bots that never wait** (2024): a multiplier the human player triggers is worth little if bots shoot the moment they arrive. Real drive teams held their shots (see `botHold`).
- **The manual URL changes**: record the revision and SHA-256 at build time.
- **The field drawings' AprilTag table is the best position source** (2025): every structure carries tags, with x / y / z and facing in inches. It settled the REEF, PROCESSOR, CORAL STATION and BARGE poses, and the symmetry (rotational in 2025: compare a sided element's tag with its opposite's). Use the welded-field table, and check the drawing's revision block for post-kickoff edits.
- **Pieces that rest on a structure** (2025 REEF ALGAE) are `supply: 1` stations with `display`, `auto: true` if robots take them in AUTO, and `lane: false`. Without `lane: false` they move the defenders' idea of the loading area into the scoring structure, and the defender parks on a scoring spot.
- **A scoring structure protected all round** (2025 G427: any part of a robot in the REEF ZONE) needs grown bot zones, or defenders wait where scorers bump into them.
- **Human-player throws are real pieces** (2025 NET): aim misses where they can't pass through the goal's volume on the way down, or a "miss" scores.
- **"One robot across" rules** (2025 G421): bots chase loose pieces in pairs unless `botHints.oneAcrossLine` tells them.
- **Human players at big, close targets are good** (2025): the blind build guessed 35 % for NET throws from 2024's 8 % at a tiny post; real HUMAN PLAYERS netted 86 %. Size the hit chance by the target. The low guess made the PROCESSOR look free, and bots processed 4.7× too many ALGAE.
- **Bots sweep up pieces beside goals** (2025): bots keep their intake up, so a pickup zone in front of a scoring spot hands them pieces they didn't plan for (the blind build "processed" REEF ALGAE in AUTO this way). `knockOff` stations load only on purpose (`RobotCommand.loadFrom`).
- **Ranking points that need every robot** (2025's AUTO RP: all three LEAVE): real low-tier robots drove forward even when they scored nothing. Without `driveOut` the blind build's AUTO RP came out at a third of real.

## Compare with real matches and tune

Do this whenever the season has real matches: during the season as events finish, or for a past season at any time. Do it as its own commit or PR after the first build, so the earlier values stay on record.

`src/games/2023-chargedup/calibration.ts` and its `CALIBRATION.md` are the worked example: a whole season, random robots, every tuned value with its earlier value. 2024's and 2025's add Chief Delphi's strategies, real robot designs per tier, and the blind build's error table.

1. `cp src/games/_template-calibration/calibration.ts src/games/<id>/` and register `calibration` next to the definition in `src/games/index.ts`.
2. Use the events the user names. Otherwise, for the season's average match, set `season: <year>`: every official event so far (regionals, districts, district championships, the Championship), all qualification matches.
3. Run `npm run calibrate -- --game <id> --dump` to see that year's `score_breakdown` fields. Write metrics for auto, teleop and endgame points plus the key piece counts, mobility, endgame states and RP rates. Check what TBA's counts include (2023's `teleopGamePieceCount` counts the auto pieces too; 2025's `teleopReef` is the end state with AUTO CORAL on it, `teleopCoralCount` changed meaning at the Championship, `autoPoints` leaves ALGAE out, and `coopertitionCriteriaMet` is per alliance). A metric's `real` gets the opponent's breakdown and `sim` the opponent's result, for conditions both alliances must meet. For robot tiers, fit each event's matches by least squares, component by component (OPR), rank robot-events by contribution and cut the season into sevenths.
4. Run the comparison. It plays random robot types (the menu's random preset) at normal difficulty; `--lineups a,b` plays presets instead:

   ```bash
   npm run calibrate -- --game <id> --matches 200 --write   # refreshes only the generated table in CALIBRATION.md
   ```

5. Report the gaps plainly. Compare within-event spread, not the season's pooled spread (week 1 and the Championship differ by 2x). Read the real data for rule changes, too: thresholds that differed by event level, or point values.
6. Tune the robot types, rules as played and strategies toward the real season, and note each change, with its earlier value, in `CALIBRATION.md`. Record gaps caused by missing engine capability in `docs/ROADMAP.md` under Known gaps.
7. Carry what generalizes into `robot-baselines.md`, which is what the next season's build starts from.
