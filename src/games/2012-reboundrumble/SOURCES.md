# Sources: 2012 REBOUND RUMBLE

**A kickoff-day dress rehearsal** (owner's request, 19 December 2026): built as if 2012 were the coming season, from the 2012 manual, the official field drawings, the strategy brief from the kickoff strategy analysis (ADR 0015) and this repository's general knowledge (`robot-baselines.md`, the 2023-2025 builds). **No 2012 match data was used.** ADR 0016 would allow it; comparing with real 2012 events (`npm run calibrate`) is the natural follow-up, with this build's numbers kept on record.

**Quarantined (ADR 0017):** this game uses only engine features that existed before it, and nothing from it may be used as a worked example, a baseline or a lesson for any other season. What 2012 needs and the engine can't express is listed under Simplifications.

This is an unofficial simulation for team practice. **Confidence**: high (stated in the manual or drawings), med (derived from drawings or figures), low (estimated or assumed). "p.N" = page of the manual below; "FE-00035" = the 2012 Arena Layout and Marking drawing; "Brief X" = section X of the strategy brief.

## What was read

- **Manual**: `firstfrc.blob.core.windows.net/frcarchive/2012/2012-game-manual.pdf`, found through FIRST's [archived game documentation](https://www.firstinspires.org/resource-library/frc/archived-game-documentation). It is the archived final compilation (PDF dated 2012-08-07, 91 pages): sections 2-4 at rev B (2012-01-13), sections 1 and 5 at the initial release (2012-01-03). SHA-256 `e1a06c471e423e3ac1ad8cdf5e1e2a21c92b9265509649e3fb76d449c325321d`, the same file the brief was written from. Team Updates were not read (a kickoff-day build has none).
- **Field drawings**: `.../frcarchive/2012/2012-layout-markings.pdf` (FE-00035 rev A, 2012-01-04) for the positions of the Key, Bridges, Barriers, Alleys and Inbound Stations, and `2012-game-specific-dwg.pdf` for the Hoops, Fender and Bridge. `2012-one-page.pdf` (the one-page summary) as a cross-check.
- **Strategy brief**: `2012-reboundrumble-strategy-brief.md`, **revision 2** (both drops, sections A-P), written 2026-12-19, data as of 2012-01-13 (manual rev B, treated as kickoff day), **season data used: none**. SHA-256 `6b7d7e945a909f45174ee952dc433c85010193c6b501b00d59bfc0f12cbd0b1d`. Its values marked **[POSSIBLE LEAK]** (the ~43-point average alliance) are used only as checks.
- **Reveal video**: not used (YouTube refuses downloads from the cloud container). If the owner uploads it, repeat the visual check against it.
- **KitBot documentation**: none exists for 2012 (Brief D). The Kit of Parts drive base (AndyMark kit, 6 in wheels, 2 CIM; KOP checklist rev A p.5) is the floor of the field.
- **Archive**: `work/` is git-ignored. Keep the PDFs above if this build is ever re-checked.

### Cross-check against the brief (sections B-D)

The brief's facts agree with the extraction except one, settled by the drawing:

| Item                                               | Brief                                           | Manual / drawing                                                                                                                                                        | Sim                                                                                                      |
| -------------------------------------------------- | ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Key orientation and distance (Brief O, first item) | assumed the Key spans 8-12 ft from the far wall | p.19: "an elongated semicircle ... 101 in. wide and 48 in. deep. The flat edge ... 144 in. from the Alliance Wall"; FE-00035 sheet 2 shows the round side toward center | the Key spans **12-16 ft** from the wall; Key shots are 3.3-4.5 m to the rim. The brief's side was wrong |

## Values

| Value                | Used in sim                                                                                                                                                                                                                                                                         | Source                                 | Confidence      |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | --------------- |
| Match                | 2:15: 15 s Hybrid, 120 s Teleop, no pause between them                                                                                                                                                                                                                              | p.26 G06                               | high            |
| "Endgame"            | the last 30 s (the final period of G32b, when Inbounders may throw); the Bridges count only at the end of the match (G37, G40), so bots may start balancing from 60 s left                                                                                                          | p.34 G32b, p.36 G40                    | high / judgment |
| Court                | 54 ft × 320.8 in (27 ft nominal; the drawing's inside width between guardrails) = 16.459 × 8.148 m; guardrail 20 in                                                                                                                                                                 | p.17 2.2.1; FE-00035 sheet 2           | high            |
| Symmetry             | **rotational**: red's Alley, Inbound Station and Alliance Bridge are blue's rotated 180° about the field center                                                                                                                                                                     | FE-00035 sheet 2                       | high            |
| Hoops                | 4 per wall, **on the opponents' Alliance Wall** ("one Key for each Alliance, located in front of their opponent's Alliance Wall", p.19). Rim tops 28 / 61 / 98 in; inside diameter 18 in; rim's inside edge 6 in from the ½ in backboard; Middle Hoops 27⅜ in either side of center | p.19-20 2.2.4; game-specific drawing   | high            |
| Backboards           | 44 × 31½ in, centered on the vision target (2 in above the rim, 18 in tall)                                                                                                                                                                                                         | p.20                                   | high            |
| Fender               | 38¾ in deep, 101 in wide, 8¼ in tall at the front, 10¼ in at the wall                                                                                                                                                                                                               | p.20 2.2.3                             | high            |
| Key                  | semi-ellipse 101 in wide, 48 in deep, flat edge 144 in from the wall, round side toward center                                                                                                                                                                                      | p.19; FE-00035                         | high            |
| Bridges              | 48 × 88 in, platform 12 in up when level, long side along the court, centered on the center line; blue's against the low-y guardrail, the white Coopertition Bridge in the middle                                                                                                   | p.21 2.2.5; FE-00035                   | high            |
| Barriers             | 4 in tall, 6 in wide steel between the Bridges                                                                                                                                                                                                                                      | p.21                                   | high            |
| Alley                | ~51 in wide along the guardrail, from the Alliance Wall to the Bridge                                                                                                                                                                                                               | p.19; FE-00035                         | high / med      |
| Inbound Station      | 4 ft 3 in wide at the end of the Alley; slot 13 in tall, its bottom 37 in up                                                                                                                                                                                                        | p.22 2.2.7                             | high            |
| Alliance Wall        | 6½ ft, netting above it except over the Inbound Station (netting height not given: 4 m assumed)                                                                                                                                                                                     | p.18, p.22                             | high / low      |
| Balls                | size 4 foam basketball, 25 in circumference (r = 3.98 in), 11.2 oz; restitution 0.55 and friction 0.8 assumed                                                                                                                                                                       | p.23 2.2.11                            | high / low      |
| Ball count           | 18 per match: 2 preloads per robot at most (G01), 2 preset on each Bridge, allotted balls robots don't carry on the Coopertition Bridge (G05)                                                                                                                                       | p.26 G01, G05                          | high            |
| Scoring              | Top 3, Middle 2, Bottom 1; +3 per ball in Hybrid                                                                                                                                                                                                                                    | p.35 G38, G39                          | high            |
| Bridges              | 10 for one Balanced robot, 20 for two (Qualifications; 3 robots = 40 in elims is not modeled); Balanced = within 5° of level, every robot on it fully supported                                                                                                                     | p.36 G40; p.21 2.2.5                   | high            |
| Coopertition         | one robot of each alliance Balanced on the white Bridge: +2 Qualification Points to every team; supported but not Balanced: +1                                                                                                                                                      | p.36 G41; p.78 5.3.3                   | high            |
| Qualification Points | win 2, tie 1, plus Coopertition                                                                                                                                                                                                                                                     | p.78 5.3.3                             | high            |
| Fouls                | Foul 3, Technical-Foul 9 points to the other alliance                                                                                                                                                                                                                               | p.36 G42, G43                          | high            |
| Robots               | 120 lb (R03); 28 × 38 in frame (R02 A); bumpers ~3¼ in a side (R28); 60 in tall at the start and on the robot's own Alliance Station end, 84 in elsewhere (R02, G20: not modeled)                                                                                                   | p.40 R02, p.41 R03, p.53 R28, p.29 G20 | high            |

## Fouls (quoted)

- **G28** (Foul): "Robots may not touch an opponent Robot in contact with its Key, Alley, or Bridge" ... "no matter who initiates the contact" (p.32). Declared as `fouls.contact` with `inside: 'protected'` on the Key, Alley and Alliance-Bridge zones. The sim protects a robot whose **center** is in the zone, not "any part in contact" (Brief O's second item assumes a bumper over the line counts): lenient, listed below.
- **G29** (Technical-Foul): pinning for more than 5 s; the pinning robot must back off 6 ft and wait 3 s (pp.32-33). Declared as `fouls.pinning`.
- **G25** (Technical-Foul): "Robots may not contact or otherwise interfere with the opposing Alliance Bridge" (p.31). Called in `rules.ts` when a robot's center comes within 0.4 m of the opposing Bridge's footprint. The bots don't plan around it (no engine feature for a wall only the other alliance sees); the declared G28 zone on the Bridge keeps most of them off. The Red Card and the victim's maximum Bridge credit are not modeled.
- **G16** (Foul): in Hybrid, robots may not touch the carpet on their own Alliance Station end of the court (p.29). Called in `rules.ts` when a robot's center is more than 0.5 m past its back-court Bridge ends.

## Mechanics in `rules.ts`

- **Unused preloads** (G05) are put as loose balls on the carpet just past each alliance's front-court end of the Coopertition Bridge (only robots with a floor intake can take them).
- **Bridge balance** (G40): a Bridge counts only if every robot on it is Balanced, so a failed attempt (`unbalanced`) spoils a teammate's balance, and two robots balance together less often than either alone (Brief G: × 0.6).
- **G16 and G25** are called here (below).

## Robot types (Brief K, seven tiers)

Drive limits and mass come from `drivetrain.ts` (tank, CIM motors, 6 in wheels; 2012 had no swerve modules on the market). Line-ups (`alignSec`), auto success and reliability start from `robot-baselines.md`'s tiers, scaled for 2012's slower, less precise robots; the brief sets the designs, capacities, targets, auto routines and balance rates.

| Type                       | Brief tier                 | Drive                               | Scoring                                                                                                                                               | Auto          | Balance (s, success) | Line-up | Reliability |
| -------------------------- | -------------------------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | -------------------- | ------- | ----------- |
| Key sniper                 | 7                          | 4 CIM, 8.45:1, 120 lb, wide frame   | floor + slot intake, 3 balls; shooter 11 m/s, 1.3° spread, Top and Middle from the Key                                                                | 2 balls, 85 % | 8 s, 85 %            | 2.5 s   | 0.97        |
| Fixed shooter              | 6                          | 4 CIM, 10.71:1, 120 lb              | slot (mostly) + floor, 3 balls; fixed 55-62° hood, 2.2° spread, Top / Middle; passes                                                                  | 2 balls, 70 % | 10 s, 70 %           | 4.5 s   | 0.95        |
| Fender shooter             | 5                          | 4 CIM, 115 lb                       | slot only, 3 balls; short arcs into the Middle Hoops from the Fender (5.4 m/s exit, too slow for the Top Hoop; range 2.8 m), or rolls into the Bottom | 2 balls, 50 % | 11 s, 55 %           | 5.5 s   | 0.92        |
| Dumper + balancer          | 4                          | 4 CIM, 110 lb                       | slot only; Bottom Hoop dump at the Fender                                                                                                             | 1 ball, 30 %  | 10 s, 50 %           | 7 s     | 0.90        |
| Kit chassis + hopper       | 3                          | KOP base: 2 CIM, 100 lb, long frame | slot only, 2 balls; Bottom dump                                                                                                                       | 1 ball, 15 %  | 13 s, 40 %           | 11 s    | 0.88        |
| Kit chassis, simple scorer | 2                          | KOP base, 90 lb                     | slot only, 2 balls; Bottom dump                                                                                                                       | none          | 16 s, 15 %           | 20 s    | 0.80        |
| Drive-only defender        | 1 (and tier 2's defenders) | KOP base, 80 lb                     | none; plays defense                                                                                                                                   | none          | —                    | —       | 0.72        |

The brief's tier 2 is "drive-only / defender, ~1 bottom ball"; the sim splits it between the simple scorer and the defender, and gives tier 1 (broken robots) to the defender's low reliability. The brief's Kinect operator (Hybrid steering by a human, ~20 % of alliances) is not modeled.

## Simplifications

- **Bridges are static**: a level 12 in platform with both ends permanently tipped down (a hull). The flat top is 16 in long, so each ramp rises 12 in over 36 in (18.4°, against the real tipped plank's 15.8°). Robots don't tip a Bridge to lower it, and Balancing is a timed action (ADR 0003) on the robot's half of the flat top, with a success roll per robot type. The bots reach a Bridge by their ordinary paths, which treat a ramp as drivable from any side, so they sometimes try its 12 in side, which box robots can't climb, and lose time or miss the balance.
- **The Barrier** is modeled 30 in wide at its base (a 16° hump) so the sim's box robots can drive over its 4 in step, as most real robots did on their wheels.
- **Bridge balls** are one-at-a-time stations at each Bridge's front-court end (2 on the Alliance Bridge, 1 per alliance on the Coopertition Bridge), not loose balls on the platform. Tipping a Bridge to spill them is the station's 1.5 s handoff (Brief E).
- **No ball loop.** In 2012 a scored ball drops into the opponents' Corral and their Inbounders feed it back (p.22 2.2.8, G31-G32). The engine's station supply can't grow during a match, so the **Inbound Slot is an unlimited station**: the Inbounders always have a ball, fed one per second (Brief H) to a robot docked under it, from Teleop on (G18). Scored balls leave play. The Inbounders' 6-ball limit and overflow, their final-30-s throws (G32b), and holding balls back to starve stealers (Brief J, H5) aren't modeled.
- **Stealing** at the opponent's Alley end (Brief J, H4) isn't a bot strategy: bots stay out of the opponent's protected zones.
- **G28** protects a robot whose center is in its Key, Alley or Bridge zone, not any part touching the line. G16 and G25 are approximations (above). G20's 84 in height in the scoring half, shot blocking and the Red Card aren't modeled.
- **Three-robot Bridges** (40 points, elims) and the Championship's Bridge values aren't modeled: the sim plays qualification matches.
- **Coopertition** isn't agreed per match, and the bots don't value its Qualification Points: a balance on the white Bridge is worth 0 match points to them, so a robot goes there only when the Alliance Bridge's two spots are taken. Who balances where is decided by the bots' ordinary endgame choice (points × success, minus travel); they don't leave the Alliance Bridge to a surer teammate.
- **Shooter limits** are physical: the Fender shooter's exit speed keeps it out of the Top Hoop, and every shooter may aim at any Hoop its arc can reach (the bots' planner doesn't read shooter `tags`).
- **No Kinect**, no seeding tiebreakers (Hybrid points), no robot height changes.
- The vision target and backboard are drawn but not used by the bots, who always know where the Hoops are.

## Open questions

- Brief O: whether a bumper over the Key line puts a robot "in contact with its Key" (the sim uses the robot's center); whether a robot touching an opponent while on the Coopertition Bridge is "fully supported"; how long Inbounders may hold balls ("immediately", G31); stealing at the opponent's Alley; the Championship's Bridge values (G40 note); Kinect use.
- The two-robot balance factor (× 0.6) is the brief's [MODEL] value.

## Plausibility

`npm run plausibility -- --game 2012-reboundrumble --matches 20` (0 validation errors, 0 audit errors; 2 warnings: the defender holds no ball):

360 matches: each lineup against itself, easy / normal / hard bots, breakdowns on. Means per alliance per match.

| Lineup            | Difficulty | Total | Auto | Teleop | Endgame | Fouls drawn | Pieces | coop-balanced RP | coop-supported RP | Broke down | Mech failed |
| ----------------- | ---------- | ----- | ---- | ------ | ------- | ----------- | ------ | ---------------- | ----------------- | ---------- | ----------- |
| Powerhouse        | easy       | 45    | 13   | 21     | 8       | 3           | 10.9   | 10%              | 0%                | 1%         | 5%          |
| Powerhouse        | normal     | 60    | 15   | 31     | 8       | 7           | 14.2   | 0%               | 0%                | 3%         | 3%          |
| Powerhouse        | hard       | 77    | 16   | 45     | 8       | 9           | 19.1   | 0%               | 0%                | 1%         | 6%          |
| Typical in-season | easy       | 15    | 4    | 7      | 3       | 0           | 5.1    | 10%              | 10%               | 6%         | 17%         |
| Typical in-season | normal     | 23    | 5    | 13     | 4       | 1           | 8.4    | 0%               | 0%                | 3%         | 16%         |
| Typical in-season | hard       | 27    | 6    | 19     | 1       | 2           | 12.5   | 0%               | 0%                | 5%         | 14%         |
| Defense-heavy     | easy       | 28    | 6    | 12     | 6       | 4           | 6.2    | 0%               | 0%                | 9%         | 18%         |
| Defense-heavy     | normal     | 33    | 6    | 20     | 5       | 3           | 9.4    | 0%               | 0%                | 8%         | 21%         |
| Defense-heavy     | hard       | 48    | 7    | 28     | 4       | 9           | 13.4   | 0%               | 0%                | 11%        | 18%         |
| Bridge first      | easy       | 12    | 4    | 4      | 4       | 0           | 3.4    | 5%               | 25%               | 3%         | 11%         |
| Bridge first      | normal     | 11    | 2    | 6      | 3       | 1           | 5.2    | 0%               | 0%                | 3%         | 13%         |
| Bridge first      | hard       | 15    | 2    | 8      | 4       | 1           | 8.4    | 0%               | 5%                | 7%         | 7%          |
| Rookie alliance   | easy       | 8     | 1    | 0      | 3       | 5           | 0.2    | 0%               | 0%                | 8%         | 31%         |
| Rookie alliance   | normal     | 7     | 1    | 2      | 2       | 2           | 2.3    | 0%               | 0%                | 13%        | 21%         |
| Rookie alliance   | hard       | 17    | 0    | 3      | 2       | 11          | 3.0    | 0%               | 0%                | 9%         | 31%         |
| Feeder + sniper   | easy       | 31    | 10   | 17     | 4       | 1           | 9.2    | 0%               | 5%                | 2%         | 8%          |
| Feeder + sniper   | normal     | 41    | 11   | 24     | 3       | 2           | 11.7   | 10%              | 5%                | 4%         | 5%          |
| Feeder + sniper   | hard       | 57    | 10   | 34     | 5       | 8           | 16.4   | 0%               | 5%                | 3%         | 10%         |

Endgame actions completed per alliance per match:

| Lineup            | Difficulty | balance | unbalanced | coop | coop-supported |
| ----------------- | ---------- | ------- | ---------- | ---- | -------------- |
| Powerhouse        | easy       | 1.10    | 0.00       | 0.00 | 0.00           |
| Powerhouse        | normal     | 1.23    | 0.00       | 0.00 | 0.00           |
| Powerhouse        | hard       | 1.27    | 0.00       | 0.00 | 0.00           |
| Typical in-season | easy       | 0.60    | 0.00       | 0.00 | 0.00           |
| Typical in-season | normal     | 0.47    | 0.00       | 0.00 | 0.00           |
| Typical in-season | hard       | 0.45    | 0.00       | 0.00 | 0.00           |
| Defense-heavy     | easy       | 0.85    | 0.00       | 0.00 | 0.00           |
| Defense-heavy     | normal     | 0.78    | 0.00       | 0.00 | 0.00           |
| Defense-heavy     | hard       | 0.57    | 0.00       | 0.00 | 0.00           |
| Bridge first      | easy       | 0.68    | 0.00       | 0.00 | 0.00           |
| Bridge first      | normal     | 0.60    | 0.00       | 0.00 | 0.00           |
| Bridge first      | hard       | 0.80    | 0.00       | 0.00 | 0.00           |
| Rookie alliance   | easy       | 0.33    | 0.00       | 0.00 | 0.00           |
| Rookie alliance   | normal     | 0.25    | 0.00       | 0.00 | 0.00           |
| Rookie alliance   | hard       | 0.28    | 0.00       | 0.00 | 0.00           |
| Feeder + sniper   | easy       | 0.75    | 0.00       | 0.00 | 0.00           |
| Feeder + sniper   | normal     | 0.75    | 0.00       | 0.00 | 0.00           |
| Feeder + sniper   | hard       | 0.95    | 0.00       | 0.00 | 0.00           |

The `unbalanced`, `coop` and `coop-supported` columns read 0 because the tool counts endgame actions from the score ledger, which skips 0-point actions; the Coopertition RP columns above and the random-robot run below show they happen.

Head-to-head against _Typical in-season_ (`--against typical --difficulties normal`, 12 matches per row):

72 matches, breakdowns on; blue plays each lineup, red plays Typical in-season. Means per match.

| Blue lineup       | Difficulty | Blue score | Red score | Blue wins | Blue coop-balanced RP | Blue coop-supported RP | Red teleop | Fouls on blue / red |
| ----------------- | ---------- | ---------- | --------- | --------- | --------------------- | ---------------------- | ---------- | ------------------- |
| Powerhouse        | normal     | 57         | 22        | 100%      | 0%                    | 0%                     | 11         | 1.0 / 0.9           |
| Typical in-season | normal     | 22         | 19        | 42%       | 0%                    | 0%                     | 10         | 0.5 / 0.3           |
| Defense-heavy     | normal     | 28         | 23        | 67%       | 0%                    | 0%                     | 12         | 1.1 / 0.2           |
| Bridge first      | normal     | 11         | 20        | 0%        | 0%                    | 0%                     | 13         | 0.4 / 0.3           |
| Rookie alliance   | normal     | 7          | 22        | 0%        | 0%                    | 0%                     | 11         | 1.0 / 0.1           |
| Feeder + sniper   | normal     | 35         | 24        | 75%       | 0%                    | 17%                    | 14         | 0.9 / 0.3           |

Checks: difficulty ordering passes for every lineup but _Bridge first_ (easy 12, normal 11, hard 15) and _Rookie alliance_ (easy 8, normal 7, hard 17: hard bots draw more fouls, 11 of the 17 points). Blue vs red with identical setups: 183 : 163 wins of 360 (z 1.1), mean 31.5 : 30.3; _Typical in-season_ mirrored over 200 seeds: blue 44.5 %, red 52.0 %. The "coop never completed" warning is the ledger limit above. The defender never scores, by design.

## Against the strategy brief

Random alliances (`npm run sim -- --random --matches 200`, normal, breakdowns on), per alliance per match, against the brief's forecasts (all [MODEL] or [JUDGMENT], low):

| Quantity                       | Sim                                                  | Brief                        | Note                                                                  |
| ------------------------------ | ---------------------------------------------------- | ---------------------------- | --------------------------------------------------------------------- |
| Total (incl. fouls)            | 26.6 (SD 14.4)                                       | ~43 (SD ~13) [POSSIBLE LEAK] |                                                                       |
| Hoop points (Hybrid + Teleop)  | 18.6 (5.3 + 13.3)                                    | 32.2                         | the main gap, below                                                   |
| Bridge points                  | 4.1                                                  | 7.4                          | failed balances spoil partners'                                       |
| Foul points drawn              | 3.9                                                  | ~3                           | mostly G28 at the Keys and Alleys                                     |
| Coopertition Balanced (+2 QP)  | 0.5 %                                                | 23 %                         | not agreed per match, and the bots value it at 0 (Simplifications)    |
| Coopertition supported (+1 QP) | 1 %                                                  | 19 %                         |                                                                       |
| Wins blue / red                | 57.5 % / 40.0 % (another 200 seeds: 45.5 % / 53.0 %) |                              | random robot deals differ per side; the mirrored runs above are level |

Points per robot per match (plausibility run) against Brief K:

| Type (tier)              | Sim points | Brief points |
| ------------------------ | ---------- | ------------ |
| Key sniper (7)           | 24.3       | ~41          |
| Fixed shooter (6)        | 13.6       | ~27          |
| Fender shooter (5)       | 5.8        | ~18          |
| Dumper (4)               | 6.2        | ~11          |
| Kit chassis + hopper (3) | 5.1        | ~7           |
| Kit chassis, simple (2)  | 1.6        | ~2.5         |
| Defender (1)             | 0          | ~0.5         |

Why the sim is lower, as far as it can tell:

- **Accuracy and line-ups.** The sniper makes about 60 % of its shots against the brief's 65 %, and every robot pays the line-up times of `robot-baselines.md`'s tiers.
- **Travel.** Station-only robots (tiers 3-5) load at the Inbound Slot, at the far end of the court from their Hoops, every cycle.
- **Bridge credit.** The brief credits each robot with its solo balance rate; in the sim two robots share a Bridge, a partner's failure spoils it, and bots sometimes try a Bridge's side.
- **Coopertition.** Without a per-match agreement or a bot valuation, a robot goes to the white Bridge only when its Alliance Bridge is full, and both alliances must do so in the same match.

Neither side is known to be right without real 2012 matches. Because of the quarantine (ADR 0017), none of these numbers are evidence for any other season.
