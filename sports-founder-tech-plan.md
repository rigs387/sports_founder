# Sports Founder — Technical & Production Plan
*Version 1.0 | September 12, 2026*

---

## 0. About This Document

**What this is:** The technical and production companion to `sports-founder-gdd.md`. The GDD is the
design contract (what the game is). This plan covers how it gets built: stack, architecture,
phasing, estimates, guardrails, risks, and commercial approach.

**What this is not:** Build tickets. Those come later, per phase.

**Who reads it:** The developer, and every AI coding session. The rules in Section 10 are intended to
be copied into the project's `CLAUDE.md` when the codebase is created.

**Development model:** Solo developer who does not write code directly and instead designs and
steers AI implementation. Every decision below is weighed by how it plays out under that model:
can the AI do the work through text files, can it run and verify its own work, and do mistakes
surface before playtesting or during it.

---

## 1. Decision Log

| Date | Decision | Status |
|---|---|---|
| 2026-09-12 | Stack: **TypeScript + Electron** | Decided |
| 2026-09-12 | Rendering: **PixiJS v8** for the world map and animation | Decided |
| 2026-09-23 | Pixi map reaffirmed after SVG visual studies: PixiJS + pixi-viewport + @pixi/react for the live map; React/CSS for the main screen and cards. Use Natural Earth v5.1.2 map-units with explicit sporting-market assignments instead of world-atlas's sovereign-country boundaries. Offline projected geometry is committed; session history supplies country trends. See `docs/world-map/production.md`. | Decided |
| 2026-09-12 | Architecture: **pure, deterministic, headless simulation core** separate from the UI | Decided |
| 2026-09-12 | Add a **Phase 0 vertical slice** ahead of GDD Phase 1 | Recommended |
| 2026-09-12 | Supporting libraries per Section 6 | Recommended; confirm at project setup |
| 2026-09-12 | Electron/Steam version policy per Section 8 | Decided |
| 2026-09-13 | GDD design questions resolved through Phase 2 systems (GDD v1.1+) | Decided |
| 2026-09-13 | Steam integration deferred until the game is playable | Decided |
| 2026-09-13 | Genome trait list, option-level lever modifiers, identity/rule split, similarity measure (GDD v1.3) | Decided |
| 2026-09-13 | Country attribute definitions, neighbors, continents (GDD v1.3) | Decided |
| 2026-09-13 | Real-world data: salient FIFA markets, World Bank sources, survey-based fan buckets, rival genomes (GDD v1.3) | Decided |
| 2026-09-13 | Differentiation exit criterion ranks top-10 countries by Fandom Score ÷ population | Decided |
| 2026-09-13 | Hardcore poaching between sports: slow, two-way demotion to casual, then normal conversion (GDD v1.4) | Decided |
| 2026-09-13 | Phase 0 growth tree: 20 Grassroots/Media nodes, 4 forks, buying by current tier, conditions never flip sign (GDD v1.5) | Decided |
| 2026-09-13 | Generational turnover: player and rivals age out to casual, rivals recruit replacements, "other sports" exempt; minimum league running cost per tier (GDD v1.5) | Decided |
| 2026-09-13 | Holistic design rule "choose pain": the harsher answer wins open design questions (GDD v1.5) | Decided |
| 2026-09-13 | Pacing targets apply to typical-size anchors; big anchors are slower by design (GDD v1.5) | Decided |
| 2026-09-13 | Differentiation overlap on the placeholder world accepted; re-judge on real data | Decided |
| 2026-09-14 | Campaign turn budget: Backyard Game ~40 turns, Local Curiosity ~10 (GDD v1.5) | Decided |
| 2026-09-14 | Genome balance: options checked against real countries; numeric conditions relative to the world's average country; dominance judged on global Fandom Score (GDD v1.5) | Decided |
| 2026-09-14 | No-dominant-genome check: 250 genomes per anchor, flagged only beyond sampling noise | Decided |
| 2026-09-15 | Real-world dataset: 213 markets (FIFA members minus Kosovo and Palestine, plus Tuvalu, Jersey, Guernsey and the Isle of Man); World Bank 2024 population, GNI per capita (Atlas) and urban share; GeoNames land borders; `content/sources.yaml` validated at load | Decided |
| 2026-09-15 | Experiments that sweep anchors use a deterministic sample of `balanceTargets.experimentAnchors` markets (12) spread across the population range; `--anchors all` still plays every market | Decided |
| 2026-09-15 | The hard-anchor criterion runs on `balanceTargets.hardAnchor` (Tuvalu), not the smallest market | Decided |
| 2026-09-15 | Content validation rejects a market whose hardcore shares exceed `worldChecks.maxSportCulture` (0.75) | Decided |
| 2026-09-16 | Rebalanced for the real world: language and media spread weights cut (65 language links per market against 5 neighbours), tier 4 and tier 5 Fandom Score thresholds raised to the GDD turn budget | Decided |
| 2026-09-18 | Win condition built: #1 held 36 turns at PP tier 5 (GDD v1.7); winning never ends a campaign; save format 6 | Decided |
| 2026-09-18 | Rivals hold their ground: real starting shares are each rival's home level (GDD v1.7) | Decided |
| 2026-09-18 | The hard-anchor criterion counts wins, with the builder bot in the default bot list; pacing adds the first win (target turn 180) | Decided |
| 2026-09-18 | Genome condition deltas scaled ×1.75 (base deltas untouched): steeper geography restores differentiation to 6/6 after rivals stopped filling rival-thin markets | Tuning |
| 2026-09-19 | The win hold is a real contest: about half the campaigns that take #1 lose it before winning (GDD v1.8); near-top rival defense rebuilt to reach it, win hold 36 → 30 turns | Decided |
| 2026-09-19 | Growth node prices scale with the sport's Fandom Score (GDD v1.9): a campaign owns ~half the tree (median 9 of 16) instead of all of it, and strategies own different halves. Base node costs ×0.5, effect amounts ×1.6, player casual/hardcore conversion 0.25→0.3 and 0.012→0.015 to hold the GDD turn budget | Decided |
| 2026-09-19 | Genome condition deltas ×1.25 again (×2.19 in all; ice is at the lever ceiling): the contested hold's late-game defense had eroded differentiation to 5/6. Tier-3 score gate 600k → 400k; grass and moderate-rules deltas trimmed (options: stop-start and short now marginal, lower bound 42%) | Tuning |
| 2026-09-26 | The player is commissioner of the flagship league (GDD v1.11), after playtesting found the slice thin. The seat starts at the anchor and moves only in a seasonal window at a purist cost. League and business depth (system 4 teams/standings/stars, system 7 deals with demands) is built for the flagship only; other leagues keep the Phase 0 model. Hired per-country delegates are renamed league directors | Decided |
| 2026-09-26 | Culture, founding character and stars (GDD v1.12), drawing on God of Sport's v1.9 lesson that bought culture isn't felt. Traditions emerge from sim facts (closed type vocabulary), help and constrain; the Culture tree category nurtures them. Founding character (birthplace, ethos, colors/emblem, terms) seeds culture, not affinity. Backed stars ("faces of the sport") with Champions-style commitment; full squads at the flagship, lazy named standouts elsewhere. Suggested build order: stars, creation color, then culture | Decided |
| 2026-09-26 | Artifacts are tradition types (GDD v1.12): famous venues (earned from facts, founding ground named at creation, help and constrain, can be lost), named trophy, chants/anthems, homegrown gear brand (small demand-free flagship sponsor); films/books later as flavor. Fame is never bought | Decided |
| 2026-10-02 | Commissioner's seat rules (GDD v1.13): only Professional or Elite leagues can take the seat (the anchor holds it from turn 1 at any tier); a folded non-anchor flagship returns the seat to the anchor at once, free, outside the seasonal window | Decided |
| 2026-10-02 | Flagship season (GDD v1.14): 8/12/16/20 clubs by league tier, expansion clubs on promotion; European (table) or American (playoffs) format chosen at creation; club ratings drift and pull toward league finances; moving the seat demotes hardcore fans in the country left behind, more at the anchor | Decided |
| 2026-10-03 | Flagship season as event cards (GDD v1.15): a champion moment every season (tier-scaled PP, no moment slot); at most one story decision per season (dynasty, underdog, first title, close finish, repeat final), offered first and counted against the decision cap; runaway or fourth-straight champions raise pressure cards; new `clubRating` effect valid only on flagship season cards; effects stay in the flagship country | Decided |
| 2026-10-03 | Season card list (GDD v1.15): champion, dynasty, underdog, first title, close finish, repeat final, runaway and foregone-league cards with config starting values; pressure drains land on arrival and paying never cancels them; fixed priority (pressure, then rarest); season-card cooldowns counted in seasons; American runaway needs the playoff champion to top the table; bot weights for every card, then remeasure the win contest | Decided |
| 2026-10-03 | Testing is time-boxed: concise tests whose results we see over thorough ones that never finish. Unit tests have a 30 s timeout (suite ~30 s); the runner states its plan, prints progress and stops early when projected past `--max-minutes` (default 5). Experiment defaults cut to finish in minutes (12 sampled anchors with 5 seeds each, 40 genomes per anchor, 15 naive-bot seeds, 3 bots); `--anchors all` removed. A 5-anchor sample was tried and misread the win contest (19% vs 36%): spread beats repetition. Replaces the 250-genome size above | Decided |
| 2026-10-03 | Flagship stars (GDD v1.16): one named leading player per club (born in real places, invented per-language-sphere names, hidden skill on a career curve; full squads deferred); every score credited to the leading player or the squad; a score is the sport's one scoring unit and the scoring frequency trait sets match chances; a season's top scorer becomes a star by taking a config share of their club's scores when a star place is open (1/2/3/4 by league tier); stars add club strength, backed stars add casual conversion at home and media reach out of the flagship; careers peak, decline and announce retirement a season ahead; stars move up within the flagship; backing slots by PP tier, window only, one-time PP price, influence over seasons, honorable endings and a cash price to keep a backed star; star cards; save format 10. Build plan: 2.6 | Decided |
| 2026-10-04 | Culture, first build (GDD v1.22): six types from recorded facts (derby, club rite, star legacy, national name, famous venue, trophy); strength renews and decays, loss by facts or betrayal, landmarks both ways; weight cuts the player's hardcore turnover and rival poaching/reclaim; venue pilgrimage and champion PP; each tradition remembers its rulebook and offending amendments multiply backlash and wear it; seat moves and trophy renames cost more where traditions are held; birthplace biases births, ethos betrayals, balanced near 1; rivals carry flavor-only content traditions; Culture tree category (strength, reach, protection, hold; Heritage trust / Living game fork). Save format 18. Build plan: 2.11 | Decided |
| 2026-10-05 | Flagship broadcast (GDD v1.23): the seat league multiplies media reach out of its country by (1 + tier ceiling × season interest × health); interest is read from the last season summary (gripping, ordinary, dynasty, runaway/foregone); a season-end pulse on the same channel, none after runaways; a Near-Collapse flagship drains casual fans where its reach lands; stacks with backed stars; balance target 5–15% of world media exposure and one win-contest remeasure. Talent pull parked until other leagues have named players. Build plan: 2.12 | Decided |
| 2026-10-05 | Broadcast revised after measuring (GDD v1.27): the flagship lifts all media reach into the markets its seat's media reaches (× link ÷ strongest), not only the seat's own outbound media, which measured 0–5% and faded to 0.1% late. Ceilings 0.05 / 0.07 / 0.1 / 0.16; 9–12% for seats in large media markets | Decided |
| 2026-10-05 | Flagship deals, topic 1 (GDD v1.28): flagship only; without deals a share of today's media line; a deal locks a value set at signing (PP-tier cap) for 1–5 seasons; one TV slot, sponsor slots by league tier (main first, gear brand an option), naming rights per founding or famous ground; 2–3 offers per open slot each offseason on the flagship's stream; renewal at market value with a loyalty edge; no early exit but a broken demand. Demands, links and guard still to decide; no build plan yet | Decided |
| 2026-10-05 | Flagship deals, topic 2 (GDD v1.28): demands are rule change, tier floor, seat lock and TV exclusivity; they never block, doing the thing (or a forced breach) breaks the deal: remaining value lost, ~one season's value in cash, the partner shuns you for a few seasons; demands raise offers, the gear brand is demand-free and smallest; naming rights on a famous or founding ground is a betrayal on signing | Decided |
| 2026-10-05 | Flagship deals, topic 3 (GDD v1.28): signed deals survive countermoves; a seat-country lockout shrinks new sponsor offers and blocks renewals, a rival broadcast deal leaves no TV offers; the TV fork shapes TV offers (Pay-TV bigger and often exclusive, Free-to-Air smaller, never exclusive); no new cash spend, a full ordinary slate ≈ 100–120% of today's media line; rule demands one step by partner kind, Rulebook shows the due season; bots take the best offer per slot, runner reports signings, demands met and breaches | Decided |
| 2026-10-05 | Flagship deals, topic 4 (GDD v1.28): Deals section on the offseason screen, read-only card on the Flagship tab; a breach is a big moment, due rule demands flagged, renewals marked, term endings toasts; invented partner names; save format 20 (format 19 migrates with none, baseline cut from its next offseason); guard: a full ordinary slate 100–120% of the replaced media line by tier, pacing and contest, Near-Collapse rate reported. Rule demands rare and never required: every slot always has an offer without one, at most one per offseason, none while one is due. Build plan: 2.15 | Decided |
| 2026-10-06 | Deal clauses (GDD v1.29): rule demands measured a bust (bots broke 97%), kept at half the chance; partners want the product through soft clauses: competitive balance for TV (no runaway or foregone season), a star at the seat for sponsors, fans not falling for any partner; judged each season end: met = bonus and a bigger renewal edge, two misses in a row = the partner walks without penalty; a chance and a premium per offer, a clause-free offer always available. Build plan: 2.16 | Decided |
| 2026-10-05 | Living time and the offseason (GDD v1.24), after the first playtest: Play / Pause with three speeds over End Turn, the date ticking quarter by quarter, auto-pause on the interrupt list and decisions with resume after answering; cards revealed at their fact's quarter as event windows over the map (presentation only; a mid-turn sim stop is parked); the seasonal window renamed the offseason, opening on the first turn after the season ends, with one screen for the season review and all league business, prices against PP on hand; backing stays 60 PP. Build plan: 2.13 | Decided |
| 2026-10-05 | Moments have weight (GDD v1.26): minor (toast), big (back-page window) and headline (front page over a dimmed map) per card in content; big flagship moments become headlines at Professional and Elite; card families look different; big moments come first and cannot be skipped (Next Turn waits); auto-collect for minor moments parked. Build plan: 2.14 | Decided |
| 2026-10-05 | The clock is dropped after playtest (GDD v1.25): built as step 3 and played, the quarter-by-quarter replay was choppy and the self-pauses jarring; reverted the same day. Next Turn stays with tier-scaled lengths, the date heads the bottom bar, and cards pop up over the map after each turn in the order they happened. Build plan 2.13 revised | Decided |
| 2026-10-07 | What the sport remembers, topic 1 (GDD v1.31): Hall of Fame with Players and Moments wings; players inducted on points from retained records (star seasons, titles, top-scorer seasons, scoring record), eligible a few seasons after retiring, capped per class; Moments are a closed list of firsts, one a class; player inductees add permanent shrine weight at home inside the weight cap and renew their legacy; a class each offseason; a new Almanac tab (Hall of Fame and Records, the future home of all-time leaderboards) | Decided |
| 2026-10-07 | What the sport remembers, topic 2 (GDD v1.31): chants are a new club tradition type (derby and rite unchanged); born from an underdog title or a first title in a close finish; the first is the anthem (stronger, headline); the only tradition with natural reach (one linked country a year, capped, dropped below the hardcore floor); renewed by titles; modernizing grounds betrays them | Decided |
| 2026-10-07 | What the sport remembers, topic 3 (GDD v1.31): the homegrown gear brand is not a tradition; it stays the deals' demand-free main-sponsor option, always offered | Decided |
| 2026-10-07 | What the sport remembers, topic 4 (GDD v1.31): one induction card per class (no moment slot, big; headline for the first class or the record holder; PP per inductee by wing, tier-scaled); chants reuse the tradition cards (anthem headline, first follower abroad a toast); save format 23, no retroactive inductions; Almanac with plaques, Waiting list and Records; inductees on the country card | Decided |
| 2026-10-07 | Playtest follow-ups (GDD v1.32): no deal offer below `minOfferValue`; minor moments auto-collect (option, on by default); front pages only for rare stories (champion: first title, underdog, dynasty, foregone; stars: the first star; Hall: the first class or the current record holder); the first record crowd needs a Professional league; card PP rewards and choice costs scale by the node price factor; the offseason shows last season's scores | Decided |
| 2026-10-08 | Card PP scaling reverted (GDD v1.32): scaling card PP like node prices made bots buy out the tree and never lose #1 before the win (0/36; size^0.5 25%, tier only 39%, before 53%). Rewards stay unscaled, costs scale by tier; late rewards in scarce currencies parked | Decided |
| 2026-10-08 | Awards and press, topic 1 (GDD v1.33): flagship Player of the Season (composite of scores, club finish, playoff and final scores) and the top scorer as a named prize; Hall of Fame points, no other effect; named after the first Hall of Fame player, fixed; lines on existing screens, the first award a toast; Player of the Year parked | Decided |
| 2026-10-08 | Awards and press, topic 2 (GDD v1.33): an invented outlet per country (biggest place + sports-paper word) once its league forms, the sport's paper before; outlet mastheads with family sections; 2–3 headline variants for frequent cards by stable hash; the offseason's season in review becomes the seat outlet's front page; presentation only, nothing saved | Decided |
| 2026-11-01 | Parked items, topic 1 (GDD v1.40): league directors only in focus countries' leagues (not the seat's), drawn when focus lands, gone when it leaves; one trait bending the simple model, salary from league cash, replaced in the offseason for severance; one proposal card a year from a director or a deal partner (no PP price, counts toward the limit; declining a partner is a clause miss); a Builders wing in the Hall; standing policies cut | Decided |
| 2026-11-22 | Youth program sizes (GDD v1.42): levels 0–5 capped by tier (Amateur 0, Semi-Pro 2, Professional 4, Elite 5); price 2/3/5/8/12 quarters of the league's running cost, upkeep 2.5% per level; a level lost when the offseason closes with cash under a year's upkeep (build cancelled, later draws only); a tier drop trims to the cap; a granted community drive sets up the next level free in place of its conversion year; only the builder buys, above two reserves; one Youth card and a country card line. Conversion +1% a level after measuring | Decided |
| 2026-11-21 | Club relocation (GDD v1.41): a flagship club in the bottom two for about 3 seasons running, with a bigger real town at the seat without a club, has its owners ask to move (a decision card, one an offseason); moving keeps nickname and record, lifts the club's rating and a year of casual conversion, betrays the old town's traditions and demotes some hardcore fans; declining costs the league the owners' losses and the ask returns after the next bad season | Decided |
| 2026-11-21 | Directors' asks (GDD v1.41): directors no longer propose rules; one ask an offseason across all directors from a content list by trait (promotion push, hold the money, community drive, keep our star, host something); patience: two declines in a row and the director resigns with a health hit; rule proposals from deal partners only, one in about 8 seasons, one step, never a recently amended trait; scandals stay | Decided |
| 2026-11-01 | Parked items, topic 2 (GDD v1.40): only the flagship ever signs deals; when the anchor league folds after the win, a decision card moves the seat free to an eligible league (default: most hardcore fans); a seat league abroad stepping down below Professional loses the seat at the offseason's close with the purist cost; the playtest-thinness question closed | Decided |
| 2026-12-04 | The remaining rival sports (GDD v1.45): six rivals built together and measured in a sweep; fan data from surveys, then named proxies, then neighbors, a 1% casual floor, reviewed before balance runs; genomes, championships (none for American football and combat sports), combat sports a full rival without rule copying; "other" shrinks by subtraction above floors; one quarter per turn at every tier; a parallel runner and a 4 s per 100 turns ceiling; balance bands in years; glyphs for every sport (tech plan 2.36) | Decided |
| 2026-12-04 | The rivals' end state (GDD v1.46): rival-to-rival competition, sports growing beyond their home markets, and rival leagues by the simple league model. Rival commissioners running a flagship as the player does are ruled out. Direction only: staged as (a) rival-to-rival pulls and countermoves and (b) one fan model for every sport, calibrated to the real 2026 world, designed together with the hold contest, then (c) rival leagues; each a build entry of its own | Direction |
| 2026-12-04 | Rival stars and culture (GDD v1.46): built with stage (c) of the rivals' end state, never before. Invented rival stars on the standouts model (careers, born where the sport has fans, never real players), an MVP named at each rival world championship; rival traditions born and lost from rival facts in the player's types, capped per rival, today's flavor list as the starting set; an Almanac "Rival sports" wing, the country card, and a few capped minor toasts in the rival's voice in the player's markets; no crossovers to the player's sport. A small effect (rival tradition weight shelters its hardcore fans from the player's poaching) is switched on only after stages (a)–(c) are built and measured, zero in config until then; stars have no effect | Decided |
| 2026-11-01 | Parked items, topic 3 (GDD v1.40): youth programs at the seat and in focus countries; a small conversion boost and better homegrown players, raising only players drawn after a level opens; bought with league cash in the offseason, opening after a season, upkeep that runs after focus leaves (no upgrades then), a level lost a year when unpaid | Decided |
| 2026-11-01 | Parked items, topic 4 (GDD v1.40): flagship ticket pricing, three stances at the seat set in the offseason; gate per seated fan against seat conversion; each step up demotes a share of the seat's hardcore fans, heavier with tradition weight; lowering is free | Decided |
| 2026-11-01 | Parked items, topic 6 (GDD v1.40): the founding family as flavor; the founder named at setup, heirs keep the family name; the torch passes every ~30 years in the offseason (minor card, landmark); a Family wing outside the ballot, no shrine weight; retiring is the head stepping down | Decided |
| 2026-11-01 | Parked items, topic 7 (GDD v1.40): women's sports stay parked as a post-release option; water as a surface, scores worth points by term and the sim in dollars are cut; regional English player pools and outlet words by language sphere, content only | Decided |
| 2026-11-01 | Parked items, topic 8 (GDD v1.40): anchor resentment as a stored 0–1 value shown on the anchor's card; raised by neglect (no focus after a grace), casual-friendly amendments and the seat away, only once a league exists abroad; lowered by focus, faster with the seat home, and purist amendments; a hardcore demotion and a health drag at home; it replaces the fixed anchor stand-ins | Decided |
| 2026-11-01 | Parked items, topics 5 and 9 (GDD v1.40): players beyond the leading players stay parked, nothing decided; music is decided with sound at release; commercial decisions wait for a playable game and the Steam page; competitor analysis and the black-hole risk review stay deferred | Decided |
| 2026-10-08 | Awards and press, topic 3 (GDD v1.33): save format 24 stores each season's Player of the Season (no retroactive awards); the top scorer's prize is the {Score} Crown; starting weights (score 1, champion +10, runner-up +5, playoff +1, final +2; Hall: award 3, prize 2, bar 20); the Almanac names winners, counts awards and lists the most awarded | Decided |

---

## 2. Build Phasing & Estimates

### 2.1 Phase 0 — Vertical Slice (new, precedes GDD Phase 1)

**Purpose:** Prove the core fantasy is fun before investing in the most expensive systems. At
spare-time pace, the GDD's Phase 1 alone is 2.7–5.5 years before the core loop can be tested. Phase 0
answers "is the spreading heatmap fun?" in under a year.

**Scope:**
- World map + popularity spread model
- Sport genome with ~10 traits and a genome × country affinity model
- Small PP growth tree
- 1–2 rival sports as simple pressure
- 40–60 event cards
- Abstract leagues (health ladder and numbers only; no individual players)
- Anchor-country collapse loss condition
- Headless sim runner + seeded RNG
- ~~One Steam test achievement~~ — deferred 2026-09-13: no Steam work until the game itself exists

**Estimate:** ~300–500 hours. At 10 hrs/week, roughly 8–12 months.

**Exit criteria (decided 2026-09-13):** The developer playtests extensively; there are no formal
external human playtest gates. Phase 0 exits when heavy headless balancing meets the following
starting targets (thresholds adjustable as data arrives):

- **Genome differentiation:** with anchor and seeds held constant, contrasting genomes share fewer
  than half of their top-10 fandom countries, verified across many seeds. Countries are ranked by
  Fandom Score ÷ population, so the measure shows where the sport caught on rather than which
  countries are largest (decided 2026-09-13; the raw-score ranking is still reported). On the
  26-country placeholder world, overlap between presets that both favor its small cold/temperate
  bloc is accepted; the criterion is judged for real on the real-world dataset (decided 2026-09-13).
- **No dominant genome:** no single trait option appears in more than 40% of top-quartile runs,
  judged on 250 random genomes per anchor, and only beyond sampling noise (the 95% lower bound of
  its share must exceed 40%) (decided 2026-09-14).
  - *A watch item, not an exit gate (decided 2026-09-22).* Steps 5, 7 and 9 each chased this number
    and each found the cause was arithmetic rather than design: climate conditions that were a flat
    global handicap, base deltas carrying free level, and a geometric tax on any option that
    committed to a trade. Every one was a real bug worth fixing, and none of them was anything a
    player could feel — a player plays one sport, not 250 random genomes ranked by top-quartile
    share. The criterion measures whether the design space is degenerate, which is necessary but is
    not evidence of fun, and it cannot become that however many campaigns are run. It stays
    reported on every options run and stops blocking the phase. Revisit it once events and the map
    exist and real people have played: both will move the balance anyway, so precision tuning ahead
    of them is partly wasted.
- **No safe anchor:** every anchor country has a nonzero collapse rate under a naive strategy,
  judged on the sampled anchors (decided 2026-09-15).
- **Hard anchors are winnable:** the best bot wins from Tuvalu (config
  `balanceTargets.hardAnchor`) some of the time. A win is the GDD win condition: #1 held for
  `win.holdTurns` turns at tier 5 (decided 2026-09-18).
- **Pacing:** time to each PP tier, and to the first win (~180 turns), falls within ±30% of the GDD
  campaign budget table, measured on typical-size anchors (the middle half of countries by population); tiny and huge anchors are
  harder by design (decided 2026-09-13).
- **Rivals persist:** no rival is ever fully eliminated.
- **Determinism:** identical seed and inputs produce identical complete state, including after a
  mid-campaign save/load.
- **Performance:** a 120-year headless campaign completes within a set time budget; the 120-year
  save size benchmark is recorded.

**Bot playtesters:** strategy bots act only through the same legal actions as the player. Starting
set: random, greedy-spread, anchor-turtle, media-rush. Every outcome is reported, including losses
— never silently counted as a pass. Candidate addition: AI-agent playtesters that play through the
real UI and report confusion or unexplained outcomes.

**Carried into the next phase as named gaps (2026-09-22).** Two things the bots measure that a
player really would feel, neither of them genome content:

1. **The win hold is only half a contest.** GDD v1.8 asks that about half the campaigns that reach
   #1 lose it before winning; the rate is 36%. Whether the endgame is a fight or a timer is a felt
   property. The knob is `rivalAI` intensity.
2. **Five growth nodes are automatic.** `backyard-clinics`, `word-of-mouth`, `weekend-leagues`,
   `fan-meetups` and `local-radio` are bought past the dominance limit by every bot — builder,
   media-rush, anchor-turtle and greedy-spread alike. GDD v1.9 exists to make the tree a decision,
   and the first five purchases of every campaign are not one. The knob is growth tree content:
   prices, prerequisites or forks on the early grassroots spine.

Phase 0 work is not throwaway — it becomes the foundation of Phase 1.

### 2.2 Estimates by System (experienced solo dev, including design iteration)

| Area | Hours |
|---|---|
| Core infrastructure (turn engine, save/load, data pipeline, UI framework) | 150–300 |
| 1. World map + popularity/spread model | 150–300 |
| 2. Sport genome + creation UI | 100–200 |
| 3. PP growth tree (system + content) | 80–150 |
| 4. Tiered league/team/player simulation | 200–450 |
| 5. Event/storytelling generator (system + writing) | 250–500 |
| 6. Rival-sport AI | 100–200 |
| 7. Sponsor/TV/business layer | 100–200 |
| 8. Rules-evolution system | 60–150 |
| Balancing Phase 1 to be *fun*, not merely functional | 150–300 |
| **GDD Phase 1 subtotal** | **~1,350–2,750** |
| GDD Phase 2 (systems 9–16) | ~420–850 |
| Ship work (tutorial, Steam integration, store/trailer, achievements, QA, localization prep, art/audio management) | ~400–870 |
| **Total** | **~2,200–4,500** |

### 2.3 Calendar Conversion

| Pace | Phase 1 complete | Release |
|---|---|---|
| 10 hrs/week (~500 hrs/yr) | 2.7–5.5 years | 4.5–9 years |
| 20 hrs/week | 1.4–2.8 years | 2–4.5 years |
| Full-time (~1,800 hrs/yr) | ~0.75–1.5 years | 1.2–2.5 years |

Splitting time with other active titles adds context-switching cost beyond these ranges.

### 2.4 Known Time Sinks (set time limits when each phase starts)

The GDD defers black-hole analysis until after Phase 1. This plan names the obvious ones now:

1. **Event/story content.** The dry humor only works if it doesn't repeat, which likely means
   300–800 event templates at launch. This is the most underestimated line item.
2. **Player simulation depth.** The player operates the sport, not a team, so full rosters mostly
   feed stories. Build only the depth that stories actually use.
3. **Business layer.** Per-country cash, sponsors, and TV can expand indefinitely. Limit it to
   what drives the League Health Ladder.

### 2.5 Recommended Phase 1 Adjustments

- **Decided 2026-09-13:** Pull **lightweight press coverage, awards, and Hall of Fame** into Phase 1. They are how stories
  reach the player, so the story generator's value is hard to judge without them.
- Keep **rival AI** and **rules evolution** deliberately simple in Phase 1; deepen in Phase 2.
- National teams and the World Cup/Olympics equivalent stay in Phase 2.

### 2.6 Build Plan: Flagship Stars (GDD v1.16)

Phase 1 milestone: "an emerging star." Small on purpose: one leading player per club, a few
stars per league. Each step ends with `npm run check` passing; a step that changes balance names
the one experiment that measures it. Every number is config (`flagship.match`, a new
`flagship.stars` block).

1. **Scoring frequency in the match engine.** `flagship.match.chances` becomes a map by the
   genome's scoring option (e.g. low 3, medium 6, high 14) with a rate per option, tuned in a
   pure test so the stronger club wins about as often at every frequency. Applies from the next
   season start. Measure the season stories' rates per frequency once (a short flagship-only
   report, not a full experiment) and retune `flagship.stories` if close finish or runaway drift
   far. *Built 2026-10-03:* the season's rule is recorded (flagship and season summary), which
   took save format 10; the American close-finish margin became per frequency (high 2).
2. **Leading players.** A `Player` type in `FlagshipState`: id, name, birthplace (a real place,
   weighted as clubs are), club, birth season, hidden peak and current skill. Name pools per
   language sphere in `names.yaml`, validated at load. Generated at club founding (ages spread
   18–32) and on retirement (young, peak skill leaning toward the club's rating). All on the
   flagship RNG stream; a determinism test proves the world's random sequence is unchanged.
   *Built 2026-10-03:* 60 pools of 30 given and 30 family names (men's names; every sport is men's
   for now): the 54 language spheres plus six regional pools for markets whose sphere does not match
   how people are named (West African anglophone, southern African, francophone African, Pacific
   islands, Pakistani, Central Asian), mapped per country in `names.yaml`. Any active club without a
   leading player gets one when clubs are fitted, which covers founding, expansion and old saves.
   Save format 11 (players). Replacement on retirement moves to step 4 with retirement itself.
3. **Credited scores and career lines.** Each successful chance credits the leading player with
   a config probability raised by skill. Season tallies (matches, scores, playoff scores, final
   scores) become a permanent career line at season end; per-match scorers are never stored.
   Season summaries add the top scorer and any new star.
   *Built 2026-10-03:* each score goes to the leading player with chance clamp(0.25 + 0.006 × (skill
   − 50), 0.05, 0.6), otherwise the squad; deciders are not scores. Tallies live on the flagship
   during a season and become career lines at its end; an abandoned season (the seat returning home)
   is never written. Save format 12. Measured once (Brazil, 5 seeds × 40 seasons): the top scorer
   reaches 35% of the club's scores in 59% of low-scoring Amateur seasons, 38% at medium and 32% at
   high, so the star bar does not read the same at every frequency; step 4 decides whether to make
   it per frequency.
4. **Stars and careers.** At season end the top scorer with at least the config share of their
   club's scores becomes a star if a place is open (places by tier). A star's strength bonus,
   scaled by skill, adds to their club's match rating. Skill curve with a seasonal wobble,
   final-season announcement from 31, retirement by 37, replacement. A star may move up to a
   higher-rated club (the clubs swap leading players). Seat moves leave players at dormant
   clubs. Landmarks: the first star, star retirements, moves.
   *Built 2026-10-03:* the star bar is per scoring frequency (low 0.44, medium 0.39, high 0.37): a
   single 35% bar made stars in 13% of low-scoring Amateur seasons against 10% of high-scoring ones,
   with the first star in season 1–2. Measured once (flagship only, Brazil, 16 seeds × 40 seasons):
   stars in 9–10% of Amateur seasons at every frequency, the first star at median season 5 / 2 / 5,
   retirement at median age 33; stars lift runaway and foregone-league stories by a few points. Star
   strength is 0.08 × skill rating points; a star moves with chance 0.25. Landmarks: firstStar,
   starRetired, starMoved. Save format 13.
5. **Backing.** `backStar` and `dropStar` through `applyAction`: window only, slots by PP tier,
   price = base × the peak tier's multiplier, no upkeep. Influence ramps over a config number of
   seasons. Effects: casual conversion in the flagship country and the media reach channel out
   of it, scaled by influence, paused off the seat; the honors afterglow fades over a few
   seasons. Measure: `--experiment pacing` (win contest, 12 anchors × 5 seeds).
   *Built 2026-10-03:* slots in the PP tier table (1/1/2/2/3), price 60 × the peak tier's cost
   multiplier, influence +1/4 per season played at the seat; each backed star at full influence
   multiplies casual conversion in the flagship country by 1.15 and media reach out of it by 1.3.
   Only stars playing at the seat can be backed; a retirement ends the backing; a lost slot after a
   PP tier demotion keeps existing backing. Bots back the stars with the most career scores. The
   honors afterglow comes with the succession card in step 6. Measured with pacing (builder, 12
   anchors × 4 seeds, 200 turns; 5 seeds overran the 5-minute budget): bots backed 25 of 26 stars
   made, first at turn 31; first win median 155 → 161 and #1 lost before the win 15/44 → 13/43, both
   within noise: backing barely moves the world at these sizes. Save format 14.
6. **Star cards.** The breakout moment (always, no slot, PP by tier); final season, retirement,
   unbacked move and career-record moments (records checked against retained careers); the
   succession decision (honors, mentor the named candidate, let go), the keep-or-let-move
   decision (league cash) and the full-influence drop pressure card, counted against the decision
   cap, offered after season cards, with free defaults. Season cards name the champion's leading
   player and the top scorer where recorded. Bot weights for every new card; bots back stars.
   *Built 2026-10-03, kept subtle:* eight cards (breakout, final season, retirement, move and record
   moments; succession, keep-or-let-move and dropped decisions) in `src/sim/star-cards.ts`, built
   from a season's new star and four new landmarks (starFinalSeason, scoringRecord, starDropped, and
   starMoved's backed flag). Every free default has no effect: a backed star's move happens at
   season end and keeping them swaps the players back for 4 quarters of league running cost; a
   backing ends at retirement unless honored (fades over 3 seasons) or passed to the mentored
   successor (half the influence, +0.1 credit through the final season). The snapshot carries player
   names only. Runner (builder, 4 campaigns): bots mentor every time and always keep a moving star,
   since healthy leagues hold plenty of cash. Smoke opens a star card. Save format 15.
7. **Saves.** Built with each step: players (format 11), career lines and top scorers (12), stars
   and careers (13), backing (14), star cards (15).
8. **Screen.** A Stars panel on the flagship screen (recorded facts only, an influence bar,
   backing slots with a review step), the leading player and tally on each table row, backed
   stars named in the flagship country's tooltip. Skill and strength bonuses stay out of
   `TurnSnapshot`. Smoke screenshots the Stars panel; run the game and screenshot a breakout
   moment.
   *Built 2026-10-04:* the panel sits above the table; stars show club, age, birthplace, season and
   career tallies, star since and a final-season tag; backed stars an influence bar. Back and drop
   use a review step (price; lost influence, goodwill cost and the pressure card at full
   influence), and disabled buttons give the simulation's typed reason (window, slots, PP). The
   snapshot gained `stars`, `backing` and `leaders`; no key names skill, strength or rating (a
   test walks it). Smoke backs a star through the review and finds them in the map tooltip.

Parked: star injuries (GDD parking lot), foreign players and moves abroad, full squads, a
"farewell title" story.


### 2.7 Build Plan: The Contest for #1 (GDD v1.17)

Measured 2026-10-04 (pacing, builder, 12 anchors × 3 seeds): #1 lost before the win in 11/33.
Raising max intensity (7/30), youth lift (10/31) or position pressure (5/33) does not help: the
player's lead grows steadily once past parity. Every number is config.

1. **Reclaim.** A timed countermove (`rivalAI.countermoves.reclaim`): Entrenched, near-top
   progress at least a config minimum, rival home hardcore share meaningful, player hardcore
   there. While it runs, a share of the player's hardcore fans there (above the turnover floor)
   switch to the rival each quarter, deterministic (no extra rolls), scaled by countermove
   resistance. A pressure moment card from the countermove landmark.
2. **World championships.** `rivalAI.tournaments`: per rival a first year, a cycle, the quarter
   of the year it starts, how many quarters the surge lasts, and casual, hardcore and home-lift
   boosts applied everywhere. A `rivalTournament` landmark at the start; a moment card in the
   player's biggest market. Names in `names.yaml`.
3. **Measure:** `--experiment pacing` until about half of the campaigns that reach #1 lose it
   before the win, with pacing still inside tolerance.

*Built 2026-10-04.* First sizes overshot: championships at ×3 casual / ×5 hardcore / +10% home,
or reclaim at 2% from mid-ramp, stopped every campaign short of #1 or made it flip every turn (a
30-turn hold spans about seven of each rival's championships). Settled: championships ×1.18
casual, ×1.6 hardcore, +1.8% home for 4 quarters (about a 1% world Fandom Score lift, fading over
three years); reclaim 0.5% per quarter for 12 quarters, only at the top of the near-top ramp
(its effect on the contest is small; championships carry it). #1 lost before the win 36/68
(53%), seeds 1–6; first win median 159–164. Reclaimed fans stay casual about the player's sport
and come from the rival's casual fans first. Landmarks and saves: a new landmark kind and
countermove kind, no format change (older saves load as they were).


### 2.8 Build Plan: Sport Identity (GDD v1.18)

Every option list is content (`content/identity.yaml`, ids only; player-facing words in the locale
file); every limit is config.

1. **Identity in the simulation.** `GameState.identity`: sport name, founding club id, ground
   name, birthplace, ethos, terms (score, match, season) and emblem (shape, icon, two colors).
   `CampaignSetup.identity` is optional and validated; defaults are generated from the seed
   (sport name from content name parts). The founding club takes the chosen place and name
   after the flagship is created, so no random draw changes. In the snapshot. Save format 16;
   format 15 migrates with generated defaults and the anchor's first club as the founding club.
2. **Setup.** A third setup panel: name, re-roll, founding town, club and ground names,
   birthplace, ethos, terms, emblem with a live preview and the field diagram.
3. **Rulebook and field diagram.** The Rulebook section in "Your sport": emblem, names, founding
   facts, genome prose with odd-pairing lines, and an SVG field diagram from surface, footprint,
   team size, equipment and structure. The emblem in the map's campaign identity and the
   flagship heading; the founding club marked in the table.
4. **Terms in text.** The flagship screen, Stars panel and season and star cards use the chosen
   score, match and season nouns.
5. **Smoke and docs.** Smoke fills the identity panel, checks the rulebook and diagram in both
   layouts, and screenshots them.

*Built 2026-10-04.* Setup became two pages so each fits a 1280 × 800 window (the founding panel
pushed Start off-screen). Terms reach the flagship screen, Stars panel, season and star cards and
their effect text through one helper (`useTermVars`); the seasonal window keeps its name (it is
the game's calendar, not the sport's season). Renamed terms each get a full sentence in the
Rulebook. Save format 16. `tests/identity.test.ts`; smoke screenshots the founding page and the
Rulebook in both layouts.


### 2.9 Build Plan: Rules Evolution, First Build (GDD v1.20)

Every number is config (`rulesEvolution`).

1. **Amendments in the simulation.** `GameState.rules`: the amendments made (turn, quarter, year,
   axis, from, to, jump, hardcore fans who turned casual) and the year of the last one. The
   `amendRule` action through `applyAction` with typed blockers (window, already amended this
   year, identity trait, same option, PP); the genome changes at once; the flagship's season rule
   already follows the genome at each season's start. Landmark `ruleAmended`. Save format 17;
   format 16 migrates with no amendments.
2. **Backlash.** Per country: share = base × jump × min(1, rule age ÷ full age) × (anchor factor
   in the anchor) × (1 + fit weight × how much worse the new option fits there, if it does),
   capped; hardcore fans above the turnover floor turn casual. A preview in the snapshot: per rule
   option, the price, the hardcore fans who would turn casual, and fit hints for the anchor and
   the five biggest markets.
3. **Bots.** The builder amends when the change's fit gain across its fans' markets beats its
   backlash by a margin; other bots never amend. Measure once with `--experiment pacing`.
4. **Screen.** The Rulebook gains "Amend the rules": each rule trait with its option and how long
   it has stood; in the window, pick a trait and option, review, confirm. Outside the window or
   after this year's amendment the controls say why. Amendments listed with dates.
5. **Smoke and docs.** Smoke amends a rule in the window through the review step and checks the
   Rulebook lists it; tests cover price, jump, blockers, backlash, timing, save and migration.

*Built 2026-10-04.* Base price 100 PP; backlash 3% per jump at full age (40 years), anchor × 2, fit
weight 2, cap 25%. The builder amends a median 3–4 times per campaign, first around turn 45. Pacing
(builder, 12 anchors × 6 seeds): amendments dropped #1 lost before the win from 53% to 34% (the
leader pulls clear faster on a better-fitting rulebook), so world championships went one step
stronger (casual × 1.26, hardcore × 1.9, home + 2.6%), giving 34/68 (50%); first win median turn
167–170. The price is small against late-game PP; the backlash is the real cost. Save format 17.


### 2.10 Big and Rich Markets (GDD v1.21)

Built 2026-10-04 with the rules-evolution follow-up. The balance check after amendments found
differentiation 1 of 6 pairs: every sport amended toward the population giants' tastes (the
biggest markets by Fandom Score are the same for everyone late on). A drift backlash, a hard
one-step bound and stronger backlash did not stop it (3 of 6 at best, or no amendments at all).
Decided: accept convergence as natural, judge differentiation on sports as invented, keep the
founding-drift backlash (weight 1.5, return factor 0.5), and make big markets behave differently:
genome fit softens with population (`bigMarkets`), four wealth levels from the World Bank income
groups (`wealthLevels`) weigh Prestige income and rival market value (`rivalAI.marketValue`).
Measured: pacing passes (first win 163–169), #1 lost before the win 53% after scaling the world
championships back, differentiation 5 of 6 as invented. `tests/markets.test.ts`; docs in
`docs/markets/README.md`.

### 2.11 Build Plan: Culture, First Build (GDD v1.22)

Every number is config (`culture` in `content/config.yaml`); founding-character multipliers are in
`content/identity.yaml`, names in `content/names.yaml`. The sim lives in `src/sim/culture.ts`.

1. **State, content and save.** `GameState.culture`: traditions (stable id, type, name parts,
   home country, followers with their strength, strength, the rule traits at birth, origin facts,
   born and lost dates and reason), progress counters (derby meetings by club pair, fame facts by
   ground, trophies by league) and the next id. Every club gets a ground name from invented ground
   names (the founding club keeps the identity's ground), rolled on the culture's own random
   stream so the world's sequence never depends on it. Zod schemas for the config block, the
   birthplace and ethos multipliers (with the balance guard), name pools and rival flavor
   traditions. Save format 18; format 17 migrates with no traditions, no counters (no retroactive
   history) and ground names for existing clubs.
2. **Births, renewal, decay and loss.** Read facts where they are recorded: the season summary
   (derby, rite, venue, trophy), star retirement (star legacy), league promotion (national name),
   club and league folds (loss). Yearly decay without renewal. Landmarks `traditionBorn` and
   `traditionLost`. Tests for every birth rule and the founding-character multipliers.
3. **Effects.** Tradition weight per country; the factor on the player's generational turnover
   (`quarter.ts`) and on poaching and reclaim (`poaching.ts`, `rivals.ts`); the venue's
   pilgrimage pull and the champion moment's PP multiplier. Invariants: strengths in 0–1, weight
   capped.
4. **Betrayal.** Offended traditions in the amendment backlash and its preview (`rules.ts`), the
   seat move's cost and preview, trophy naming (`nameTrophy`: on the first champion card, free)
   and renaming (`renameTrophy`: window only, ends the old trophy) through `applyAction`.
5. **Cards.** A birth moment per tradition (PP by type) and a loss moment, built only from the
   facts recorded on the tradition.
6. **The Culture growth category.** The four effects in the closed vocabulary with the optional
   `traditionType`, reach's yearly roll on the culture stream, the 8 nodes and the fork; bot
   weights.
7. **Snapshot and screens.** Traditions in the `TurnSnapshot`; the map marker and country card
   list; the Rulebook's Traditions section; flagship tags and the trophy name; the trophy-naming
   input; offended traditions in the three reviews. i18n for every string.
8. **Smoke, measure and docs.** The smoke test plays until a tradition is born and screenshots it
   in both layouts. Pacing on seeds 1–3 and 4–6 (must pass; #1 lost before the win about half)
   and differentiation as invented. `docs/culture/README.md`, `docs/progress/data.js`, CLAUDE.md.

*Built 2026-10-04.* Culture runs once per turn after the league evaluation (`updateCulture` in
`src/sim/turn.ts`), reading landmarks and season summaries since its cursor; reach rolls on its
own stream. Event records gained tradition facts (format 18 sets them null on older records).
The flagship isolation tests switch tradition effects off with the season cards
(`tests/helpers.ts` `cardless`). Measured with the builder over 12 typical anchors, 200 turns:
pacing passes on seeds 1–3 and 4–6 (the latter run as 4–5 and 6 to fit the budget); #1 lost
before the win 36/70 (51%); differentiation 5 of 6 as invented, unchanged. A campaign takes about
14% longer. The builder never buys Culture nodes (its value-per-PP rule prefers grassroots, as
with Media); the options experiment (340 campaigns, about 20 minutes) was not run.

### 2.12 Build Plan: The Flagship's Broadcast (GDD v1.23)

Every number is config (`flagship.broadcast` in `content/config.yaml`). The sim lives in
`src/sim/flagship.ts` beside `backingEffects`; spread reads it in `src/sim/spread.ts`.

1. **Config and interest.** Schema for tier ceilings, interest by season kind, health factors,
   pulse size, story multiplier and fade, ripple share. A pure `seasonInterest` reads the last
   finished season summary with the story thresholds in `flagship.stories` (no new saved state
   if the summary carries enough; otherwise a save format step). Tests on both formats.
2. **Broadcast and pulse.** `broadcastEffects` returns the seat country and its media reach
   multiplier (ceiling × interest × health, plus the fading pulse since the season ended);
   `computeExposure` multiplies it with backing on the seat country's outbound media links.
   Invariant: multiplier ≥ 1, 1 when no league holds the seat.
3. **Ripple.** At Near-Collapse, a casual drain each quarter in countries with a media link from
   the seat, scaled by link strength relative to the strongest, never the seat country itself
   (`quarter.ts`). Tests: drain only at Near-Collapse, hardcore untouched.
4. **Snapshot and screens.** The broadcast's share in the country tooltip and the interest word
   with health on the flagship screen; i18n for every string. Screenshot both layouts.
5. **Measure and docs.** The runner reports the flagship's share of world media reach exposure
   against the target; pacing on seeds 1–3 (must pass; #1 lost before the win about half).
   `docs/flagship/README.md`, `docs/progress/data.js`, CLAUDE.md.

*Built 2026-10-05.* `seasonInterest`, `broadcastEffects` and `mediaReachFrom` in
`src/sim/flagship.ts`; `computeExposure` applies the lift and reports it as
`CountryExposure.broadcast`; the ripple is extra casual churn in `quarter.ts`. No save format
step: interest and the pulse are read from the season summaries. Step 2 changed after measuring
(GDD v1.27): multiplying the seat's own outbound media gave 0–5% of world media exposure, about
0.1% by tiers 4–5, so the broadcast now lifts all media reach into the markets the seat's media
reaches, by link ÷ the strongest. Ceilings retuned to Amateur 0.05, Semi-Pro 0.07, Professional
0.1, Elite 0.16. The tooltip shows the lift ("media reach here +N%"), not a share of exposure,
which was too small to read. The runner averages the share over each turn's quarters (the pulse
fades within a turn) and judges the target only where the seat is in a large media market.
Measured with the builder over 12 typical anchors, seeds 1–3 (run as 1–2 and 3 to fit the
budget), 200 turns: 9–12% for Sweden, Kazakhstan and Australia (target 5–15%); the other nine
anchors are small media markets and never broadcast. Pacing passes pooled (tier 2 at turn 31,
tier 5 at 121.5, first win at 159; seed 3 alone misses tiers 2 and 4, exactly as without the
broadcast); #1 lost before the win 20/36 (56%).

### 2.13 Build Plan: Living Time and the Offseason (GDD v1.24, revised v1.25)

Mostly renderer work. Revised 2026-10-05 (v1.25): the clock (step 3) was built, played and
removed; turns stay Next Turn, and cards pop up after each turn.

1. **Offseason timing (sim).** Rename the seasonal window to the offseason in code, config, the
   snapshot and the locale. The offseason opens on the first turn that starts after a season
   ends; its actions apply when it closes, before the next season's first matches (the seat move
   included). Tests on quarter, half-year and year turns. Save: derived from the season record if
   possible, otherwise a format step. Pacing on seeds 1–3 and the win contest remeasured once.
2. **Quarter facts on cards (sim).** Every offered card carries the quarter its fact happened, so
   the renderer can reveal it there. No change to what is offered or when it resolves.
3. **The clock (removed).** Built and reverted the same day (v1.25). Kept from it: the date as the
   bottom bar's headline.
4. **Event windows.** After Next Turn, the turn's decisions one at a time over the map in the
   order their facts happened (the card's quarter), country highlighted, choice buttons with
   one-line effects and hover detail, a confirm only for PP costs; moments as map pickups and
   toasts; the board becomes the journal.
5. **The offseason screen.** Season review, then stars, rules, promotions, the seat and the trophy
   in one place with prices against PP on hand; the amend, backing and seat controls move here
   from their tabs (tabs keep read-only views).
6. **Smoke and docs.** The smoke plays to the first offseason, backs or prices a star there and
   answers a pop-up decision; screenshots in both layouts.
   `docs/progress/data.js`, CLAUDE.md.

*Step 1 built 2026-10-05.* `FlagshipState.offseason` (save format 19), read through
`offseasonOpen`; `closeOffseason` runs at the start of `endTurn`, and a bare `stepQuarter` closes
it first (as at a quarter-length turn's start) while `endTurn` holds one opened mid-turn. Config
`offseason.seasonEndQuarter` replaces `seasonalWindow.quarterOfYear`. Measured with the builder
over 12 typical anchors × seeds 1–3, 200 turns: pacing passes (tier 5 median turn 122, first win
160); #1 lost before the win 17/36 (47%, was 51%); stars first backed at turn median 40.

*Step 2 built 2026-10-05.* An event record's `quarter` is now when its fact happened: the
landmark's quarter for season, star, tradition, rival and league cards, the turn's end for audience
and league-pressure cards (judged then). The field already existed, so the save format is
unchanged; records from before keep the turn's end. The snapshot passes it through. With the
clock gone, the pop-ups use it to order a turn's cards and to date them.

*Step 4 built 2026-10-05.* `EventLayer` (renderer) shows the next unanswered decision as a window
over the world view, oldest fact first, dated by its quarter; choices are buttons with their first
effect line and the full list on hover or focus, a confirm only when a choice costs PP, and
"Decide later" sets a card aside for the turn. The card's country is outlined in its own colour
(the selection is untouched: selecting it switched the country card away from the player's own
choice) and the window docks on the half of the map away from it. Once no decision waits, moments
show as toasts (three at most) that collect on click. The board's card words moved to a shared
`event-text.tsx`. The map smoke sets pending cards aside before its physical clicks.

*Step 5 built 2026-10-05.* `OffseasonScreen` (renderer, full page like the flagship) reuses
`StarsPanel`, `AmendRules`, `Seat` and `TrophyCard`, which gained `readOnly` for the tabs, and adds
a promotions list (qualifying leagues, biggest followings first, five shown). It opens itself only
from the world map; while the offseason is open a nav tab leads to it. Narrow layout: the nav
scrolls instead of wrapping (the top bar and the page column may shrink). The stars and rules smoke
steps now act on the offseason screen and check that the tabs are read-only (before, the rules
step passed by clicking the hidden screen's controls while screenshotting the Rulebook).

*Step 6 built 2026-10-05.* `src/main/popup-smoke.ts` plays on the world map to a decision and
checks the window names its country, the map outlines it (`data-highlighted`) without moving the
selection, a choice's full effects show on hover, a paid choice asks first and cancelling spends
nothing, a free choice answers at once, Decide later answers nothing, the outline clears, and a
moment toast collects; then it plays to the next offseason from the world map and checks its
screen opens on the season's champion. Screenshots and overflow checks in both layouts. Build plan
2.13 is complete.

### 2.14 Build Plan: Moments Have Weight (GDD v1.26)

1. **Content and snapshot.** `weight: minor | big | headline` on every moment card in
   `content/events.yaml` (Zod, required for moments); config `events.weight.flagshipHeadlineTiers`
   (a big flagship card is a headline at these league tiers) and the first-ever star as a
   headline. `EventSnapshot` carries the resolved `weight` and a `family` (season, star,
   tradition, rival, sport) read from the card's facts.
2. **Windows.** `EventLayer` shows big and headline moments first, oldest fact first, then
   decisions, then minor toasts. Big: a back-page window with a Collect button and a pulsing ring
   on the country. Headline: a front page over a dimmed map with the emblem and colours, and a
   burst on collect. Each family has its own masthead and accent. No dismiss.
3. **Next Turn waits.** Next Turn is disabled, with the reason, while a big or headline moment is
   uncollected. Smoke steps collect them through one shared helper before ending a turn.
4. **Smoke and docs.** The pop-up smoke collects a big moment and screenshots a headline in both
   layouts. `docs/progress/data.js`, CLAUDE.md.

*Built 2026-10-05.* Weights as content: minor for first following, league formed or promoted,
reclaim, a star's final season and a star's move; big for the champion, a star's breakout,
retirement and record, a tradition born or lost, and a rival's world championship. There are no
tier-up or #1 cards yet, so those wait for their cards. The map pulses the card's country and a
collected headline bursts from it. Next Turn reads "Read the news" while big news waits, and away
from the map it leads back there; the offseason screen opens once the season's news is collected.
Smoke steps collect news through `COLLECT_NEWS`.

---

### 2.15 Build Plan: Flagship Deals (GDD v1.28)

Every number is config (`flagship.deals` in `content/config.yaml`); partner name pools are in
`content/names.yaml`. The sim lives in a new `src/sim/deals.ts`; offers roll on the flagship's own
random stream.

1. **Content and config.** Schema for the baseline media share, slots by league tier, offers per
   open slot, lengths, the valuation (TV: casual fans × media market; sponsor: all fans × wealth;
   PP-tier cap), demand premiums and chances, the rule-demand limits (at most one per offseason,
   none while one is due, every slot always offering one without), rule-demand lists by partner
   kind, breach penalty and shun seasons, loyalty edges (larger for the gear brand), the TV fork's
   and countermoves' effects on offers. Partner name pools by kind. Validation: rule-demand steps
   exist on the genome axes; every pool is large enough.
2. **State, offers and signing.** `FlagshipState.deals`: signed deals, offers on the table, shunned
   partners. Offers are made when the offseason opens (renewals beside fresh offers, naming rights
   only for the founding or a famous ground) and lapse when it closes. A `signDeal` action
   (offseason only, through `applyAction`); `dealBlocker` gives typed reasons. Save format 20 with
   the format 19 migration (no deals; the baseline cut from the next offseason). Tests: offers on
   both formats, the rule-demand limits over many offseasons, determinism, save round-trip.
3. **Revenue.** The flagship's media line becomes baseline share × today's formula + signed deals'
   annual values ÷ 4 a quarter; other leagues are unchanged. TV exclusivity cuts the broadcast's
   lift while it runs. Tests: the no-deal flagship earns the baseline share; a full slate lands in
   the target band at each tier on fixed fan counts.
4. **Demands and breaches.** Checked where they can break: a tier change, a seat move or a seat
   sent home, the offseason closing past a rule demand's due season. A breach ends the deal, loses
   its remaining value, charges the cash penalty and shuns the partner. Naming rights on a famous
   ground wears its tradition down, demotes hardcore fans in the seat country (tradition weight ×
   ethos) and cuts its pilgrimage while it stands; on the founding ground it offends the club
   rite (`culture.ts`). Tests for each demand kind, forced breaches included.
5. **Events.** The breach moment (big), the deal-ended toast, renewal marking and the due-rule flag
   in the snapshot; card words in the locale.
6. **Bots and runner.** Bots sign the highest-value offer per slot. The runner reports deals
   signed, demands met, breaches by kind, deal share of flagship revenue, the slate-value ratio by
   tier against the target, and the flagship's Near-Collapse rate.
7. **Screens.** The Deals section on the offseason screen (slots, offer cards, confirm for demands
   and betrayals), a read-only Deals card on the Flagship tab, "due by season N" in the Rulebook;
   i18n for every string. The smoke signs a deal on the offseason screen; screenshots in both
   layouts.
8. **Measure and docs.** Pacing on seeds 1–3 (must pass), the #1 contest (about half), the
   Near-Collapse rate against the build before deals. `docs/deals/README.md`,
   `docs/progress/data.js`, CLAUDE.md.

*Step 1 built 2026-10-05.* `flagship.deals` in config with its schema (`dealsSchema`,
`DealSlot`, `DealDemand` in `src/content/schemas.ts`) and `balanceTargets.dealSlateShare`;
`names.dealPartners` (10 invented broadcasters, 20 sponsors by sector). `checkDeals` in
`src/content/load.ts` validates rule wishes against the genome's rule traits, the TV fork's node
ids, one cap per PP tier, a share per sponsor slot, and distinct partners numerous enough for an
offseason. The schema requires at least two offers per slot, so a slot always keeps an offer
without a rule demand (step 2 puts the one rule demand only where another offer stands). Values
are starting points; step 3 tunes them to the slate target.

*Step 2 built 2026-10-05.* `src/sim/deals.ts`: `newDeals`, `dealSlots`, `ordinaryDealValue`,
`dealCap`, `offerDeals`, `signDeal`/`signBlocker`, `lapseOffers` and `dealProblems` (invariants).
Deals roll on their own stream (`DealsState.rng`), so neither the world's sequence nor the
flagship's matches move. Offers are made once an offseason at the end of `endTurn`, after
culture (a ground made famous that turn gets its naming-rights slot), and lapse in
`closeOffseason`. A deal signed in the offseason pays from the coming season
(`flagship.season` is already the next season then). The partner whose deal just ended offers a
demand-free renewal (not through a sponsor lockout); the gear brand always offers for the main
sponsor. `offeredSeason` marks the offseason that made offers; the media baseline cut (step 3)
applies once it is set. Save format 20; format 19 migrates with none and no offers made.
`tests/deals.test.ts` covers slots, counts, the gear brand, the cap, stream independence, once
an offseason, lapsing, signing, renewal, the rule-demand limits over 60 draws, countermoves, the
TV fork and saves.

*Step 3 built 2026-10-06.* `leagueIncomePerQuarter` (`src/sim/deals.ts`) is every league's
income, used by the quarter step, the snapshot and the builder's promotion check: at the seat the
media line keeps `baselineShare` once offers have been made (all of it before), and paying deals
add a quarter of their annual value; a rival's sponsor lockout cuts the media line, never a signed
deal. A paying exclusive TV deal cuts the broadcast's lift by `exclusivityLiftCut`. Tuned with
`dealSlateShare` over builder campaigns at five anchors (seed 1, 150 turns, every offseason):
medians before the PP-tier cap Amateur 1.05, Semi-Pro 1.03, Professional 1.06, Elite 1.19 (target
1–1.2). The cap is judged separately: it trims a rich Semi-Pro flagship's windfall at PP tier 2
(0.76 after it) and never bound at Elite. Value rates: TV 0.575 of the media line per casual fan,
sponsors and naming rights much smaller; naming rights was first 40× too rich (late campaigns have
many famous grounds and many hardcore fans). Bots do not sign yet (step 6): with 40% of its media
line a builder's flagship still never collapsed (albania, sweden, 3 seeds, 150 turns, against the
build before).

*Step 4 built 2026-10-06.* `breakDeals` (`src/sim/deals.ts`) ends every signed deal whose demand
is broken: a tier floor when the seat league falls below it or folds, a seat lock when the seat
leaves the country, a rule demand when the offseason of its due season closes with the rule
unamended; exclusivity never breaks. It runs after every action (`applyAction`), when the
offseason closes (a seat move, rule deadlines) and after the turn's league evaluation (a fold, a
seat sent home). A breach charges `penaltySeasons` × the annual value to the league that signed
it (the seat's if that one is gone; nothing if neither has a league), shuns the partner for
`shunSeasons` and records a `dealBroken` landmark (step 5's news reads it; added to save format
20). Naming rights betray in `src/sim/culture.ts`: `betrayGround` wears a famous ground's venue
tradition (and the club rite on the founding ground) by `traditionWear` through the Culture
nodes' protection, and demotes seat-country hardcore fans by `hardcoreDemotionShare` × their held
strength × the ethos's rename factor; `venueStrengths` cuts a named ground's pilgrimage while the
deal pays. Tests: each demand kind with forced breaches, the rule deadline met and missed, the
penalty, shunning, both betrayals, and the landmark's save round-trip.

*Step 5 built 2026-10-06.* A `deal` trigger with two moments in `content/events.yaml`:
`deal-broken` (big, pressure) and `deal-ended` (minor), told by `src/sim/deal-cards.ts` from the
`dealBroken` and the new `dealEnded` landmark (recorded when `offerDeals` ends a deal at its
term). Event records carry `facts.deal` (partner, slot, broken demand, penalty); format 20's
migration sets it null on older records. Deal cards take no moment slot (`takesNoSlot`) and form
a new card family, "business" (The Business Pages, its own accent). Card words in the locale, by
the broken demand and whether a penalty was paid; the gear brand is named from the sport
("{sport} Supply Co."). `dealsSnapshot` (on `TurnSnapshot.flagship.deals`) gives the screens the
signed deals (paying, rule demand open, due this offseason), offers with renewals marked, the
seat's slots, shunned partners, the media share kept and deal income. Tests: breach news next
turn, term-end toast and renewal, the due flag at the deadline offseason, and the migration.

*Step 6 built 2026-10-06.* Every strategy bot (greedy-spread, builder, anchor-turtle, media-rush)
signs the highest-value offer in each slot in the offseason (`signDeals` in
`src/runner/policy.ts`), demands included, and plays on as usual; the random bot does not sign.
Each campaign records deals signed by slot and demand, breaches by demand, deal income's share of
the flagship's income, the slate share before and after the cap at every offseason (by league
tier) and the share of turns at Near-Collapse; `dealsAggregate` prints them and judges the slate
by tier against `balanceTargets.dealSlateShare`; campaigns.csv gains four columns. First read
(builder, sweden, 3 seeds, 200 turns): about 300 deals signed a campaign, mostly short naming and
sponsor terms; 11 of 20 rule demands broken (the builder amends by its own fit, not its deals);
deal income 19% of the flagship's income; no Near-Collapse; slate before the cap 105% at Amateur,
Semi-Pro and Professional, 117% at Elite (Semi-Pro 93% after the cap).

*Step 7 built 2026-10-06.* `src/renderer/src/deals/`: `DealsPanel` on the offseason screen (each
slot with its signed deal or this offseason's offer cards: partner, value, length, the demand in
plain words, Renewal and Homegrown tags, the betrayal warning on a famous ground or the founding
rite; signing asks first only for a demand or a betrayal, and the review states a breach's cost
for demands that can break), read-only on the Flagship tab; `useDealPartnerName` shared with the
event cards. Warnings where actions break deals: the seat review (seat locks) and the step-down
confirmation (tier floors); the Rulebook lists open rule demands with their due season. Two sim
fixes found in the running game: the PP-tier cap now bounds an offer's ordinary value before its
spread, gear-brand share and premium (a capped Amateur flagship had shown every offer, the gear
brand included, at the same value), and a rule demand comes only on a deal of at least
`dueOffseasons + 1` seasons (a one-season deal paid the premium for a demand that could never
break). The smoke (`src/main/deals-smoke.ts`) signs an offer on the offseason screen through the
review, checks the slot, both layouts and the read-only tab: `runs/smoke/41-deals.png` to
`44-deals-narrow.png`.

*Step 8 measured 2026-10-06.* Builder, 12 typical anchors, seeds 1–3 (run as 1–2 and 3 to fit
the budget), 200 turns: pacing passes pooled (tier 2 at turn 33, tier 3 43.5, tier 4 76.5, tier 5
120.5, first win 159; seed 3 alone misses tiers 2 and 4 as it did before deals); #1 lost before
the win 21/36 (58%); deal income 14% of the flagship's income; the flagship never reached
Near-Collapse. The slate read 1.20–1.21 at Elite on these anchors, so the second and third
sponsor shares were cut to 0.25 and 0.1: Elite 1.18–1.19, Professional 1.05–1.08, Semi-Pro
1.03–1.04, Amateur 1.05, all inside 1–1.2. Against the build before deals (b3b91b6, same script,
greedy-spread, 12 anchors, seed 1): the flagship spent 13.3% of turns Struggling (1.8% before),
0.2% at Near-Collapse (none) and one anchor collapsed (Sweden; none before): harder for careless
play, never unsinkable. Bots broke 362 of the 374 rule demands they signed (they take the premium
and amend by their own fit); reported, not judged. Docs: `docs/deals/README.md`.

### 2.16 Build Plan: Deal Clauses (GDD v1.29)

Every number is config (`flagship.deals.clauses`). Builds on 2.15's demand machinery.

1. **Config, kinds and save.** Three clause kinds beside the demands (`balance` on TV offers,
   `star` on sponsor offers, `fans` on any offer), each with a chance and a premium; the bonus
   share and renewal-edge growth when met; misses in a row before a partner walks. One demand or
   clause per offer; a slot keeps a clause-free offer. Rule demands' chance halved. A deal records
   its clause's seasons met and misses in a row, and the fans it is judged against. Save format
   21 (format 20 deals migrate with no record yet).
2. **Judging.** At each season's end a paying deal's clause is judged: balance by the season's
   interest (not runaway), star by a star playing at the seat, fans by the seat country's fans
   against the last judgement (signing for the first). Met: the bonus share of the annual value
   to the league and a larger renewal edge; missed: a miss; two in a row: the partner walks (the
   deal ends, no penalty, no shunning, a `dealWalked` landmark). Tests: each kind met and missed,
   the bonus, the walk, the renewal edge, determinism.
3. **News and screens.** A walk is a big business moment; a first miss is flagged on the Deals
   panel ("one more miss and they walk"); offer cards and signed deals state their clause; the
   renewal offer shows its grown edge. i18n for every string; smoke screenshots.
4. **Bots, runner and measure.** Bots sign as before. The runner reports clauses signed, met,
   missed and walks by kind. Pacing on seeds 1–3, the #1 contest, the slate (clauses are not in
   the ordinary slate). Docs: `docs/deals/README.md`, progress, CLAUDE.md.

*Step 1 built 2026-10-06.* The clauses are demand kinds (`balance`, `star`, `fans` in
`dealDemandSchema`), so they share the one-per-offer draw (config order, cumulative chances:
balance on TV offers, star on sponsor offers, fans on any) and the premium machinery, and never
break (`breakDeals`). `flagship.deals.clauses` holds the judging rules (bonus 10% of the annual
value, renewal edge +3% per season met, a walk after 2 misses in a row); demand chances were
trimmed (tier floor and seat lock 0.12, exclusivity 0.2) and the rule-demand chance halved to 0.1.
Every slot now keeps an offer with no demand or clause: if all draw one, the last fresh offer is
made plain at its plain value. A signed deal records `clauseMet`, `clauseMisses` and `fansMark`
(the seat country's fans at signing). Save format 21. The Deals panel states each clause and, in
the review, how it is judged (bonus, the walk) instead of a breach's cost. Tests: draws by slot
kind with a plain offer kept, clauses never breaking, the format 20 migration.

*Step 2 built 2026-10-06.* `judgeClauses` (`src/sim/deal-clauses.ts`, kept out of deals.ts to
avoid an import cycle with flagship.ts) runs once an offseason in `endTurn`, just before
`offerDeals`, so a deal in its final season is judged before it ends. For every deal with a
clause that paid in the season just finished: balance is met unless that season's interest was
runaway (foregone included); star while a star plays at the seat; fans while the seat country's
fans are at least the deal's mark (then the mark moves to now). Met: `bonusShare` of the annual
value to the seat's league, one more season met, misses cleared. Missed: one more miss; at
`walkAfterMisses` the partner walks (deal removed, no penalty, no shunning, a `dealWalked`
landmark, in save format 21). A renewal's edge grows by `renewalEdgePerMet` for every season met.
Tests: met with its bonus, missed twice to the walk, balance after a runaway or a calm season,
star with and without a star at the seat, the grown renewal edge.

*Step 3 built 2026-10-06.* A `deal-walked` moment (big, the business family, worded by the
clause: balance, star or fans), told from the `dealWalked` landmark by `src/sim/deal-cards.ts`;
the deck is 31 cards. The Deals panel shows a signed clause's record (seasons met) and, after a
miss, "one more miss and they walk"; the review states how a clause is judged (bonus, the walk);
the Renewal tag explains the loyalty price. The renewal's grown edge is in its value, not shown as
a number: the offer does not carry the old deal's record. Found in play: one-season clause deals
paid the premium for almost no risk, so clauses now come only on deals of at least
`walkAfterMisses + 1` seasons (an offer's length is drawn before its demand; GDD updated). The
smoke prefers a breakable demand, then a clause (its review must say how it is judged). The
clause record and warning are not reached by the smoke campaign; their snapshot fields are tested.

*Step 4 built 2026-10-06.* The runner counts clause judgements by kind (seasons met, missed,
partners who walked): changes on deals still running, the final judgement of a deal that ended at
its term (re-judged with the exported `clauseMet` on the post-turn state, which judging saw), and
walks from their landmarks; every run prints them. Measured with the builder over 12 typical
anchors, seeds 1–3 (run as 1–2 and 3), 200 turns: pacing passes pooled (tier 2 at turn 33, tier 3
43.5, tier 4 76.5, tier 5 120, first win 158); #1 lost before the win 20/36 (56%); slate in the
band at every tier (Amateur 105%, Semi-Pro 103–105%, Professional 105–107%, Elite 118%); no
Near-Collapse. Balance met 89% of seasons judged (9 of 192 partners walked), star 75% (137 of
416), fans 60% (336 of 866). Rule demands at half the chance: 186 signed, 181 broken.

*Fans tolerance 2026-10-06.* The fans clause was a coin flip because season-to-season fan counts
wobble; it is now met while fans stay within `clauses.fansTolerance` below the mark. Measured on
seeds 1–2: 2% made it 99% met (free money); 0.5% gives fans 81%, star 80%, balance 86%; pacing
passes. GDD and cheat sheet updated.

### 2.17 Build Plan: Venues and Payroll (GDD v1.30)

Every number is config (`leagues.venue`, `flagship.payroll`). The flagship only: other leagues
keep the Phase 0 model, no cap, no payroll detail. Standing policies and ticket pricing are parked.

1. **Config, state and save.** Venue levels 1–5: capacity as a population share per level,
   price in quarters of the league's running cost per level, build seasons per level, upkeep
   share, conversion boost per level and its overflow fade, the record-crowd margin, the
   modernization level and wear. Payroll: the baseline share of running cost, a star's wage in
   quarters of running cost, its growth per season as a star and with influence. Each league
   holds `venue` (level, a build under way and the season it opens, the attendance record), so a
   level stays with its country when the seat moves. Season summaries carry the season's crowd and
   whether it set a record. Save format 22: format 21 migrates every league to level 1, nothing
   building, no record; past seasons carry no crowd.
2. **Money.** At the seat, gate is paid only on hardcore fans up to capacity. The flagship's
   running cost is operations plus payroll (the baseline share, so a league without stars costs
   what it does today) plus star wages plus venue upkeep; a wage ends when the star retires or
   moves. Snapshot: the cost lines, capacity against hardcore, each star's wage (never skill).
   Tests: the cap, the unchanged total without stars, a wage's growth by season and influence, a
   move ending it, the seat moving to a level-1 country.
3. **Building, fans and culture.** The `buildVenue` action (offseason, the seat's league, one
   level at a time, cash on hand, nothing already building) pays the price; the level opens when
   the offseason that ends its build closes, with a `venueOpened` landmark. Hardcore conversion in
   the seat country rises per level and fades while hardcore fans overflow capacity. A level past
   the modernization level betrays famous grounds (the `betrayGround` pattern, every famous venue
   in the seat country). A season whose crowd beats the record by the margin is a fame fact for
   the champion's ground (European) or the final's host (American), counted in `updateCulture`.
   Tests: legality and price, the open, the boost and its fade, modernization, the record fact.
4. **Screens and news.** A Venue section on the offseason screen (level, capacity against
   hardcore, price, build time, upkeep, the modernization warning) through a review step; a
   read-only venue card on the Flagship tab; finances split operations, payroll and upkeep; wages
   in the Stars panel. Moments: a level opens (big at the modernization level), a record crowd.
   i18n for every string; smoke screenshots.
5. **Bots, runner and measure.** Every bot builds (see step 3's note). The runner reports gate lost to the
   cap, venue levels by league tier, payroll's share of running cost and wages per star. Measure
   pacing, the #1 contest and the flagship's Near-Collapse rate on seeds 1–3; tune capacity so
   level 1 bites around Semi-Pro. Docs: a `docs/venues/README.md`, progress, CLAUDE.md, cheat sheet.

*Step 1 built 2026-10-07.* `LeagueState.venue` (level, building, record) on every league
(`src/sim/venues.ts`: `newVenue`, `venueCapacity`, `seatedCrowd`); season summaries carry `crowd`
and `recordCrowd`. Config `leagues.venue` and `flagship.payroll`. Save format 22.

*Steps 2–3 built 2026-10-07.* The seat's gate is paid on `seatedCrowd` (in
`leagueIncomePerQuarter`). `leagueCosts` (`src/sim/league-costs.ts`) is every league's cost a
quarter: running cost, upkeep on levels above 1 anywhere, and at the seat the payroll split and
star wages (`starWage` in flagship.ts); `stepLeagueQuarter` takes it from the caller as it takes
income, and league quotes and the snapshot use it. `venue-actions.ts`: `venueTerms`,
`venueBlocker`, `buildVenue` (the `buildVenue` action) and `openVenues` (run by
`closeOffseason`; `venueOpened` landmark; at the modernization level `modernizeGrounds`, the
naming-rights betrayal shared through `betrayGrounds`). `venueConversion` lifts hardcore
conversion at the seat. A season's crowd sets the league's first record; beating the record by
`recordMargin` is a record crowd, one more fame fact for the champion's ground or the final's host.
Found in measurement: capacity keyed to the promotion thresholds (0.25–8%) cut Austria's gate to
1.5% of its old value, since anchors hold 3–5% hardcore at Professional and 15–36% in Elite;
shares are now 1/3/8/15/30%. Even then the naive bot outran its venue and folded the anchor in 6 of
8 Austria seeds (0 before the cap), so promotion at the seat now needs venue level 1/2/3 for
Semi-Pro/Professional/Elite (`promotionLevel`, a `venue` blocker; decided with the user), which
brought it to 0 of 8 with tier 5 at turn 103 (102.5 before). Every bot builds, not only the
builder: when its seats are full (the builder at 80%, keeping 4 quarters of costs). Promotion
terms carry the revenue at the new tier with today's venue, for the review (step 4).

*Step 4 built 2026-10-07.* `VenueCard` (`src/renderer/src/venues/`): level and capacity, a seats
bar (red when fans overflow), the record crowd (the best crowd yet; beating it by the margin is a
record crowd), the promotion's venue need, a level being built, the next level's terms; building
through a review step (price, cash, when it opens, the modernization warning naming famous
grounds) on the offseason screen only, read-only on the Flagship tab. League finances list
operations, payroll, star wages and upkeep; promotion reviews (league panel and offseason screen)
show income at the new tier and warn of a shortfall; the Stars panel shows wages. Venue news
(`src/sim/venue-cards.ts`, trigger `venue`, facts `venue` in format 22): a level opening (minor),
a modernizing one (big), a record crowd (minor, from a `recordCrowd` landmark naming the ground);
the deck is 34 cards. Found in play: priced by the current tier, an Amateur league built level 2
for 235 cash, so a level's price and upkeep now use the running cost of the tier it serves, or the
league's own if higher (`venueCostBasis`). Smoke: builds a level on the offseason screen
(screenshots 51–54) and checks the Flagship card is read-only.

*Step 5 built 2026-10-07.* The runner prints a Venues line: gate lost to the cap, the seat's
level at each offseason by league tier, levels opened and modernized, record crowds, and payroll
and wages as shares of the seat's costs. Measured with the builder over 12 typical anchors, seeds
1–3 (run as 1–2 and 3), 200 turns: pacing passes pooled (tier 2 at turn 33, tier 3 44, tier 4 76,
tier 5 122.5, first win 161); #1 lost before the win 20/36 (56%); no Near-Collapse; gate lost 6%
(max 32%); level 1 through Semi-Pro, 2 at Professional, 5 for most of Elite; payroll 25% and wages
7–8% of costs. More famous grounds lifted the Elite slate to 122%: `namingPerHardcore` 0.000003 →
0.0000025 and the third sponsor slot 0.1 → 0.07 bring it to 120% (seeds 1–2), the top of the band.
Greedy-spread from Austria, 8 seeds: none collapsed, tier 5 at turn 102.5. Docs:
`docs/venues/README.md`.

### 2.18 Build Plan: What the Sport Remembers (GDD v1.31)

A lightweight Hall of Fame with an Almanac tab, and chants and anthems as a seventh tradition
type. Every number is config (`hallOfFame`, `culture.chant`). The gear brand is unchanged (a deal
partner, not a tradition). Awards, press, league directors and founding family stay later.

1. **Config, state and save.** `hallOfFame`: points per star season, title, top-scorer season and
   the scoring record; the bar; seasons to wait after retiring; players per class; the shrine
   weight per inductee; PP per inductee by wing; the Moments firsts (a closed list of landmark
   kinds, validated at load). `culture.chant`: the anthem's start bonus, natural reach chance,
   minimum strength, follower cap, modernization wear. `chant` joins the tradition types (an ease
   for every birthplace, birth PP). `GameState.hallOfFame`: inductees (wing, player or landmark
   ref, home country, class season, the facts quoted), the season and landmark index it counts
   from. Save format 23: format 22 migrates with an empty Hall counting from now.
2. **The Hall of Fame.** `src/sim/hall-of-fame.ts`: a class at each season's end (read from the
   `seasonChampion` landmark in the turn's culture pass): eligible retired players scored from
   career lines and season summaries, best first up to the cap above the bar; the oldest uninducted
   first. `hallOfFameClass` landmark. Shrine weight joins each country's tradition weight inside
   the cap (stickiness and the seat cost alike); induction renews a living legacy. Tests: points
   from records, the wait, the cap and backlog, firsts once each, no retroactive inductions,
   shrine weight under the cap.
3. **Chants.** Births in culture's season pass (an underdog title, or a club's first title won in
   a close finish, using the season-story rules), the anthem first; one living chant a club;
   renewal by the club's titles; natural reach on culture's stream with the follower cap; a
   follower dropped below the hardcore floor; modernization betrays the seat country's chants.
   Tests: each birth rule, the anthem, reach without nodes and its cap, the follower drop,
   modernization.
4. **Cards.** One induction card per class after the champion card (no moment slot; big, headline
   for the first class or the record holder; PP by wing scaled by tier; induction facts on event
   records). Chant wording on the tradition cards, the anthem a headline, the first follower
   abroad a minor toast (`chantSpread` landmark). Tests.
5. **The Almanac and the map.** An Almanac nav tab: Hall of Fame wings with plaques quoting facts,
   the Waiting list, Records (champions by season with top scorer and crowd, all-time top ten
   scorers, the record crowd). The country card lists inductees from there; the tradition marker
   counts shrine weight. i18n; smoke screenshots.
6. **Runner and measure.** The runner prints inductees, chants born and their followers, shrine
   weight. Measure pacing on seeds 1–3, the #1 contest, and whether bots buy Culture nodes. Docs:
   `docs/almanac/README.md`, progress, CLAUDE.md, cheat sheet.

*Step 1 built 2026-10-07.* `GameState.hallOfFame` (`src/sim/hall-of-fame.ts`: `newHallOfFame`):
inductees (wing, class season, home country, player and the facts quoted, or a first and its
landmark index), the season and landmark index it counts from. `chant` joins `TRADITION_TYPES`
(eases in `identity.yaml`, balanced). Landmarks `chantSpread` and `hallOfFameClass`; event facts
`hall`. Config `hallOfFame` and `culture.chant`. Save format 23.

*Step 2 built 2026-10-07.* `chooseClass` runs in culture's turn at each `seasonChampion` landmark,
after the season's traditions (`CultureUpdate.hallClass`): eligible players (retired since the Hall
began, waited `waitSeasons`) scored by `inducteeFacts`/`hallPoints`, best first up to
`playersPerClass`; firsts from the first landmark of each kind, recorded after the Hall began and
before the season's champion landmark, oldest first, `momentsPerClass` a class. Induction renews a
living legacy; `shrineWeights` joins `traditionWeights` inside the cap (so the seat cost reads it
too); `hallProblems` in the invariants; `cardless` zeroes the shrine. Measured with the builder
(Brazil 1, Austria 2, Japan 3, 200 turns, ~135 seasons): at a bar of 12 nearly every retired star
got in (22–25 players, against 19–26 retired stars), so the bar is 20 (16–19 inductees, about one
every 8 seasons). Late-game anchors already hold 3–4.6 tradition strength against a cap of 2, so
shrine weight matters early and in former seat countries.

*Step 3 built 2026-10-07.* `CultureUpdate.chant` at each season's end: the champion's living chant
renews; otherwise an underdog title or a first title in a close finish (`seasonStories`) founds one,
named from `names.yaml traditions.chants`; the first chant ever is the anthem (+`anthemBonus`).
`reachOut` lets chants reach without nodes (`reachChance` along any proximity or language link,
from `reachMinStrength`, up to `maxFollowers`; nodes add) and records `chantSpread` for a chant's
first follower abroad; `quieten` drops followers below the hardcore floor each year;
`modernizeGrounds` betrays chants with famous venues. Found in measurement (builder, Brazil 1,
Austria 2, Japan 3, 200 turns): underdog titles never happened, and a young league's titles are all
firsts, so chants were born in seasons 1–7 of every campaign (8–9 each). A first title now counts
only after `historySeasons` (10) seasons of that league: 5–9 chants a campaign, the first in
seasons 14–22, most fading when their club stops winning; 4–5 spread news a campaign.

*Step 4 built 2026-10-07.* `src/sim/hall-cards.ts`: a `hall-of-fame-class` card (trigger `hall`,
event facts `hall`: the class season and inductee ids) for each `hallOfFameClass` landmark,
offered right after the season cards and taking no moment slot (`takesNoSlot`). `classPP`: PP per
inductee by wing and tier; `classHeadline`: the first class or one with a scoring record holder.
The anthem's `tradition-born` card is a headline; `chant-spread` (tradition card `spread`) is a
minor toast in the follower country. A `hall` card family (masthead "The Hall of Fame").
`hallSnapshot` (`TurnSnapshot.hallOfFame`): inductees with their quoted facts and firsts' subjects,
the Waiting list, and Records (champions, the top `leaders` scorers, the best crowd). Card text:
one line per inductee (`factLines`, which replaced `seasonLines`). The deck is 36 cards.

*Step 5 built 2026-10-07.* `src/renderer/src/almanac/AlmanacScreen.tsx`, an Almanac nav tab (full
page like the Flagship tab): plaques for the Players wing (class, club, star seasons, titles,
top-scorer seasons, career scores, the record, a link home to the map), the Moments wing in
order, the Waiting list (by facts; eligible from a season or waiting for room), and Records (the
record crowd, the all-time top ten scorers, the roll of champions with top scorers). The country
card names its Hall of Fame players; the map's pennant counts them. A never-a-star inductee's card
line says so (found in the smoke run: "0 seasons as a star"). Smoke (`src/main/almanac-smoke.ts`,
last step, ~45 turns more, 124 s in all): the class card, the Almanac wide and narrow, a plaque's
country (`runs/smoke/55-hall-card.png` to `58-hall-country.png`).

*Step 6 built 2026-10-07.* The runner prints a Remembers line (`remembersAggregate`): Hall of Fame
players and moments per campaign, the first player class's turn, the anchor's shrine weight,
chants and their spread, and campaigns where bots bought Culture nodes. Measured with the builder
over the 12 typical pacing anchors, seeds 1–3 (run as 1–2 and 3 to fit the 5-minute budget), 200
turns: pacing passes pooled (tier 2 at turn 33, tier 3 44, tier 4 76, tier 5 120.5, first win 158;
before: 33, 44, 76, 122.5, 161); #1 lost before the win 19/36 (53%, before 56%); 16–18 player
inductees a campaign, the first around turn 35–44, and 7 moments; the anchor's shrine weight
reaches the cap of 2 by the end (late-game anchors are at the cap from traditions anyway); 6–7
chants a campaign, 92 spreads abroad in 36 campaigns; Culture nodes bought in 0/36 campaigns (a
standing watch item, unchanged). Docs: `docs/almanac/README.md`.

### 2.19 Build Plan: Playtest Follow-ups (GDD v1.32)

1. **Sim rules.** `flagship.deals.minOfferValue` (offers, renewals and the gear brand below it are
   not made). Front pages: the champion card at headline tiers needs a rare season story; star cards
   lose the tier rule (the first star keeps its front page); `classHeadline` reads the current
   record holder (the latest `scoringRecord` landmark). The first record crowd needs an earlier
   promotion of its league's country to Professional. `eventEffects` and `eventChoiceCost` scale PP
   by `costMultiplier × nodeSizeFactor` (`cardPPFactor`). Tests for each.
2. **Presentation.** A `collectMinorMoments` action; the renderer runs it when "Auto-collect" (a
   bottom-bar toggle, on by default, remembered per viewer) is on, and shows one summary line. The
   flagship snapshot carries last season's scores while the offseason is open. Smoke screenshots.
3. **Measure and replay.** Pacing on seeds 1–3 and the #1 contest (card PP now scales); replay the
   playtest and compare front pages, toasts and offers. Docs, progress, CLAUDE.md, cheat sheet.

*Step 1 built 2026-10-07.* `offerDeals` drops offers whose plain value is below
`flagship.deals.minOfferValue` (1), then keeps a demand-free offer in every slot that still has
offers. `momentWeight`: a champion card at `flagshipHeadlineTiers` is a headline only if its season
tells one of `events.settings.headlineStories` (first title, underdog, dynasty, foregone); star
cards lost the tier rule. `classHeadline` reads the latest `scoringRecord` landmark by the class's
end. `firstRecordCrowd` needs an earlier promotion of its country's league to Professional.
`cardPPFactor` (`costMultiplier × nodeSizeFactor`) scaled every card's PP rewards and choice
costs (reverted in step 3). The deal tests
run with a minimum of 0 (Brazil's first offers are worth under 1), and the minimum has its own test;
`tests/playtest-followups.test.ts` covers the rest.

*Step 2 built 2026-10-08.* The `collectMinorMoments` action (`minorMomentIds`) collects every
minor moment in order. The renderer's `AutoCollect` (in the event layer) runs it whenever minor
moments wait and the bottom-bar "Auto-collect" toggle is on (default on, remembered in local
storage), and shows one line with the count and PP for five seconds; with it off the toasts work
as before. `shownTally`: while the offseason is open the flagship's leaders and stars show the
season just finished (from career lines), and the Stars panel says "Last season". Smoke: the start
records the toggle and turns it off for the early hand-collection steps; the pop-up step turns it
on, sees a minor story collected (`runs/smoke/59-auto-collect.png`), then tests toasts with it off
and turns it back on.

*Step 3 built 2026-10-08.* Measured card PP scaling (builder, 12 typical anchors, seeds 1–3,
200 turns): with node prices' full factor the first win came at turn 138 and #1 was never lost
before the win (0/36, before 53%), with bots buying out the tree; size^0.5 and size^0.25 left 25%,
the tier multiplier alone 39%. Reverted with the user: card PP is unscaled and choice costs scale
by tier as before; late rewards in scarce currencies are parked. Shipped state: pacing passes
pooled (tier 2 at 33, tier 3 44, tier 4 75.5, tier 5 121, first win 159; before 33, 44, 76, 120.5,
158); #1 lost before the win 19/36 (53%). (Seed 3 ran as two halves of six anchors: one run was
projected over the budget.) Replayed playtest (Austria, 5 minutes, 171 turns, a win in 2115): no
raw strings, no "0 a season" offers, no toasts to click, 21 champion front pages in ~105 seasons
(62 in 75 before), 1 star front page (20), 3 of 15 Hall classes front pages (7 of 13); the first
class inducted the first star, and the first record crowd waited for Professional.

### 2.20 Build Plan: Awards and Press (GDD v1.33)

Every number is config (`awards`, `hallOfFame.points`). Presentation only for press; nothing about
press is saved.

1. **Awards in the sim.** Config `awards` (score, champion, runner-up, playoff and final weights).
   At each season's end the flagship records `playerOfSeason` on the summary (composite points,
   ties by fewer matches then lower id); the champion card's season facts carry it. Hall of Fame
   points gain `playerOfSeason`; `inducteeFacts` counts awards. Save format 24: format 23 migrates
   with no winner and no award facts. Tests: the composite, ties, differing from the top scorer,
   Hall points, the migration.
2. **Award names and lines.** The award's name (Player of the Season until the first Hall player,
   then theirs) and the {Score} Crown in the snapshot; lines on the champion card, the season in
   review, the Stars panel; the Almanac's roll, plaque counts and "Most Player of the Season
   awards"; the first award a minor toast. Tests.
3. **Press.** Outlet words in `names.yaml`; `outletOf(country)` (biggest place + word by a stable
   hash; the sport's paper before the country's first league; an international wire for rival
   championships), mastheads with family sections; 2–3 title variants for the frequent cards by a
   stable hash of the event; the offseason's season in review as the seat outlet's front page,
   filmable in 9x16. Smoke screenshots.
4. **Measure and docs.** Hall classes against the bar (raise it if they swell), the #1 contest on
   seeds 1–3; a short playtest replay; docs (`docs/almanac` or a press README), progress, CLAUDE.md,
   cheat sheet.

*Step 1 built 2026-10-08.* `playerOfSeason` (`src/sim/flagship.ts`) picks the winner from the
season's tallies by config `awards` when a season ends; `SeasonSummary.playerOfSeason` and the
season facts' `playerOfSeasonId` record it. `InducteeFacts.awards` counts a player's awards and
`hallPoints` adds `hallOfFame.points.playerOfSeason` for each. Save format 24 (format 23 migrates
with no winners, no award facts, inductees at 0 awards; `awardless` in `tests/helpers.ts` is that
migration for older-save tests). `tests/awards.test.ts`.

*Step 2 built 2026-10-08.* `hallSnapshot` adds `awardNamerId` (the first player inductee), each
season's winner on the roll and `mostAwards` (top `hallOfFame.awardLeaders`); `StarSnapshot.awards`.
`useAwardWords` (`src/renderer/src/awards/words.ts`) names the award ("Player of the Season", or
"the {surname} Medal" after the namer's last name) and the {Score} Crown. Lines: the champion card
and the season in review name the winner and the Crown; the Stars panel counts a star's awards;
the Almanac's roll names winners, plaques count "Season awards", and "Won {award} most often"
lists the most awarded. The `first-award` card (trigger `award`, minor, no slot, season facts) is
offered once, for the first season with a winner. The deck is 37 cards; `cardless` drops it too.

*Step 3 built 2026-10-08.* `src/sim/press.ts`: `outletOf` (a country's biggest place and a
`names.yaml press.words` word by a stable hash of seed and country, once a `leagueFormed` landmark
exists by the story's quarter; the sport's paper before), `wireOutlet` (rival world
championships), `leadStory` (the season's first headline story). Every event snapshot carries its
`outlet`; the flagship snapshot's `frontPage` gives the seat outlet, the lead story and the
traditions and inductees the season's end brought. Renderer: the moment window's masthead is the
outlet with the family as its section; `title_v1`/`title_v2` variants on five cards picked by a
stable hash of the event (a context title, like the anthem's, wins); `FrontPage`
(`src/renderer/src/press/`) replaces the season review's lines on the offseason screen. Smoke: the
front page needs an outlet masthead and no missing strings (`runs/smoke/27d-offseason.png`).
`tests/press.test.ts`.

*Step 4 built 2026-10-08.* Measured (builder, 12 typical anchors, seeds 1–3, 200 turns; seed 3 in
two halves of six anchors): award points swelled the Hall to 20–24 players a campaign (16–19
before), so the bar is 24 (17 on seeds 1–2, 19–20 on seed 3; the first player inducted around
turn 43). Pacing pooled is unchanged (tier 2 at 33, tier 3 44, tier 4 75.5, tier 5 121, first win
159); #1 lost before the win 19/36 (53%). A 2.5-minute playtest replay (Austria, 117 turns): no
console errors or missing strings; title variants mix ("…are champions of" 33, "…take the title
in" 17, "Champions of" 8); the award took the first Hall player's name ("the Koch Medal"); the
front page led with a first title when the season told one. Docs: `docs/almanac/README.md`.

### 2.21 Build Plan: Second Playtest Follow-ups (GDD v1.34)

Topics are settled one at a time; steps are added as each is decided. Nothing here is built yet.

1. **PP prices in quarters of income (topic A).** `ppPrice(state, world, quarters)` = base PP
   income per quarter × quarters; nodes get `quarters` in `growth-tree.yaml` (Grassroots 3–6,
   Media 6–12, Culture 10–16) and `growthTree.costScaling.perNodeOwned` (0.05); focus, backing,
   amendments, bailouts and card choice costs move to quarters in config. Remove the tier
   multiplier and `nodeSizeFactor` from PP prices (`costMultiplier` stays only where it scales
   non-PP things, if anywhere). UI shows a price in turns of income. `balanceTargets` gains nodes
   owned at each tier-up; the runner prints it. Measure with the pacing experiment and the #1
   contest (v1.32 found that cheap late PP buys out the tree and ends the contest; watch it).
   Tests: price ∝ income, the per-node rise, no tier multiplier, a playtest-shaped late state can
   afford a Media node within its quarters.

*Step 1 built 2026-10-08.* `src/sim/prices.ts`: `quarterPpIncome` and `ppWeights` moved from
`quarter.ts`; `priceIncome` (base income per quarter, no growth tree bonus, floor
`ppPrices.minIncomePerQuarter` 10, which holds early prices where they were) and `ppPrice`. Nodes
carry `quarters` (Grassroots 3–6, Media 6–12, Culture 10–16), × 1.05 compounding per node owned
(`growthTree.costScaling.perNodeOwned`); focus (3 cold, 0.6 exposed), backing 6, amendments 10 per
jump, bailouts 2.5 and card choices (old cost ÷ 10) are quarters too. `costMultiplier` and
`nodeSizeFactor` are gone. `TurnSnapshot.ppIncomePerTurn`; the growth screen says "About N turns of
income". The runner prints nodes owned at each tier-up against `balanceTargets.nodesAtTier`. Bot fix:
`spreadFocus` never moves a slot onto an already saturated country (with focus at quarters of income
the builder spent 75% of its PP hopping slots). Measured (pacing, builder, 12 anchors × 3 seeds,
200 turns): every tier passes (2 at 33, 3 at 44, 4 at 77, 5 at 119, first win 160); nodes bought
median 13 (8–20), Local Radio in 35/36 campaigns; #1 lost before the win in 28/36 (target about
half); nodes at tier-up 3 / 5 / 7 / 9 against starting targets 3–6 / 5–9 / 8–14 / 11–18. The
playtest save: Local Radio 18,505 PP (2.1 turns of income) against 264,495 before. Settled: the
#1 contest stays (78%); `nodesAtTier` set to the measured 2–5 / 4–7 / 6–10 / 8–13; bailouts keep
one price everywhere.
2. **Money benchmarks (topic B).** Research a sourced table of real leagues by tier (revenue,
   mix, top sponsor and naming-rights shares); show it to the designer; record it in
   `docs/money/README.md` and `balanceTargets.money`.
3. **Dollars on screen (topic B).** Config `dollarsPerCash`, calibrated on the US Elite benchmark;
   one renderer formatter for every money string ($4.2K / $310M / $12.4B, i18next number
   formatting); `minOfferValue` in dollars ($10,000). Retune deal and revenue rates to the
   benchmark mix; the runner prints money against `balanceTargets.money`. No save migration.
4. **TV lockouts cut (topic C).** `broadcastDeal` at the seat cuts TV offers' count and value by
   config share (0.5) instead of blocking; signed deals untouched. A big moment card when any
   rival countermove lands at the seat; the deals panel's TV slot shows rival, cut and end date.
   Tests.

*Step 8 built 2026-10-09.* `promoteLeagues { to }` (through `applyAction`) promotes every league
`bulkPromotable` lists (`src/sim/league-actions.ts`: blocker-free, into that tier, never the seat),
each exactly as `promoteLeague` would; offseason only. `TurnSnapshot.bulkPromotions` lists each
tier with eligible leagues. Renderer: `BulkPromotion` (a button per tier, a review listing each
league and its investment) on the Leagues tab and the offseason's Promotions card; `LeaguesTable`
(league, tier, health, hardcore, cash, promotion status; sortable; a row opens the league's
controls). `tests/bulk-promotion.test.ts`.

*Step 9 was built first (2026-10-08, above).* All of 2.21 is built.

*Step 7 built 2026-10-09.* Minor moments are phone notifications (the sport's emblem as the app
icon, the outlet as the app, the date); big moments are news-site articles (a site bar with the
outlet and a section pill, a sans headline, a dateline); headlines are breaking news (a pulsing
"Breaking" strip in the sport's colors). Outlets are "{place} {word}" with `press.words` Sports
Desk, Live, Daily, Insider, Report, Network, Pulse, Now; sections Scores, Players, Culture, Hall of
Fame, World, Business; the sport's own outlet "{sport} Now"; the wire "Worldwide Sports Wire".
`FrontPage` became `SeasonRecap`: the champion and final, the final table's top four, the playoff
path, awards, and records and culture. Britishism sweep: American spellings in the locale, "Fan
Trusts" and "Traveling Fans", ground words Park / Field / Stadium / Oval / Arena / Court / Bowl /
Center, fan songs and rites without terraces or colour; "fixture" and "term" stay as choices but
are never the default. The popup smoke checks the recap.

*Step 6 built 2026-10-09.* `flagship.match`: chances 4 / 50 / 200, base rates 0.375 / 0.4 /
0.45 (1.5 / 20 / 90 a side), rating effects refitted so the stronger club's expected result
(wins + half the draws) matches the pre-v1.34 medium rule within 0.5 points at gaps 0–20; draws
about 28 / 8 / 4%. Score-counted numbers: `scoreUnit` (a rule's scores a game ÷
`match.referenceScores` 1.8) divides Player of the Season score points; `closeFinalMargin` 1 / 4 /
10 keeps close finals as common (73 / 64 / 71% between equal clubs); `stars.share` 0.4 / 0.354 /
0.342 keeps the top scorer passing as often (measured, Brazil, 6 seeds × 25 seasons, against the
old engine). Hall points count no raw scores. Measured (5 campaigns, 200 turns): stars 27 a
campaign (23 before), Hall players 22 (21), pacing and the win unchanged; a run takes about a
fifth longer. The odds test now compares expected results.

*Step 5 built 2026-10-09.* Config `leagues.venue.groundSize` (3,000 / 12,000 / 30,000 / 55,000 /
80,000) and `attendShare` 0.5. `matchCrowd` (`src/sim/venues.ts`): attendShare of a club's share
of the seated hardcore fans, up to the ground, sold out exactly when the seated fans reach the
sim's capacity (which still caps the gate). The league venue snapshot adds `groundSize`,
`matchCrowd`, `seasonAttendance` (crowd × a double round robin's games), `turnedAway` and
`recordMatchCrowd`; venue terms add the next level's `groundSize`. Season summaries record
`venueLevel` (optional; older seasons use today's level) and `seasonMatchCrowd` converts a
recorded season, used by the Almanac's records and roll, the front page and record-crowd cards
(`facts.venue.matchCrowd`). The venue card says "Max capacity: 55,000 a game at each club's
ground", "Attendance: … a game, … a season" or "sold out … N hardcore fans can't get tickets",
and a modernizing level says it tears down the old grounds. Tests in `tests/venues.test.ts`.

*Step 4 built 2026-10-09.* `flagship.deals.broadcastLockout` (value 0.5, one offer fewer) applies
while a rival's `broadcastDeal` runs at the seat; the TV slot is never skipped and signed deals are
untouched. `DealsSnapshot.tvLockout` (rival, cut, end year) puts a line on the TV slot. A new
`countermove` trigger and card (`rival-countermove`, big, no slot, `src/sim/countermove-cards.ts`)
tells every timed countermove except reclaim landing at the seat, with `facts.countermove` (move,
end quarter, end year; optional, so older saves load) and title and body by move. The deck is 38
cards. `tests/countermove-cards.test.ts`; the deals test now expects cut, not blocked, TV offers.
Not yet seen in the running app: the smoke run never meets a lockout at the seat.

*Steps 2 and 3 built 2026-10-08.* `docs/money/README.md` holds the sourced benchmark table and the
calibration. Config: `money.dollarsPerCash` 9,100; league tiers' revenue multipliers 0.02 / 0.15 /
0.5 / 1 with running costs scaled alike (Amateur 0.05, Semi-Pro 0.25, Professional 0.625 of
before); gate and media rates ×2.5; `mediaRevenueMultiplier` 1 / 1.25 / 2.5 / 6 / 17; deal rates
(TV ×2.5, sponsors ×8.75, naming ×0.25); `capByPpTier` × the media growth; venue level 2 and 3
price quarters ×0.4 and ×0.625; promotion `investmentQuarters` 1 replaces the reserve and cost
(only a Healthy league is promoted; blocker `unhealthy`); `flagship.deals.minOfferDollars`
10,000; `balanceTargets.dealSlateShare` 1.1–1.6 and `balanceTargets.money` (the Elite seat's mix
at the top tier, printed by the runner). Renderer: `TurnSnapshot.dollarsPerCash`, the i18next
`money` formatter (`formatMoney`, compact above $1,000) set from the store, every money string on
it. Measured: collapse (greedy-spread, 4 anchors × 15 seeds, 60 turns) 12/60 against 10/60 before,
1 by turn 20; pacing and the win unchanged (5 campaigns). `tests/money.test.ts`. The suite ran
slow on a loaded machine (long-campaign tests over 30 s; they pass with a longer limit).
5. **Attendance and max capacity (topic D).** Config ground sizes by venue level and a crowd
   fill share; the venue snapshot gives per-match crowd, season attendance, max capacity and fans
   turned away; record crowd as the biggest single-match crowd (the trigger stays the seated
   crowd). Venue card and offseason screen use "Attendance" and "Max capacity" and say which
   grounds modernizing tears down. Smoke screenshot.
6. **Realistic scorelines (topic E).** Refit `flagship.match` per scoring rule to config target
   averages (1.5 / 20 / 90 a side) keeping the fitted favourite, draw and upset odds
   (`tests/flagship-match.test.ts`); normalize score-counted numbers (top scorer, record, awards,
   Hall points, star threshold, close final margin) by the rule's average. Measure Hall classes
   and star counts against today's.
7. **Digital press (topic F).** Moment looks by weight (push/social, article, breaking banner);
   `names.yaml press.words` replaced by the modern neutral list; the offseason's season in review
   becomes a stats recap; a sweep of default strings and content for Britishisms. Smoke
   screenshots of each look and the recap.
8. **Leagues overview and bulk promotion (topic G).** A leagues view (tier, health, cash,
   eligibility, sortable); a `promoteLeagues` action (or a batch of `promoteLeague` through
   `applyAction`) by target tier, the flagship excluded, a confirm listing each league's cash.
   Tests; smoke screenshot.
9. **Firsts on time (topic H).** `first-following` and `league-arrival` take no moment slot,
   collect themselves, and are skipped past config `staleShare` (0.02) or `staleTurns`. Test with
   a backlog-shaped state.

*Step 9 built 2026-10-08.* Cards gain `noSlot` (minor moments only: never waits for a moment
slot, read by `takesNoSlot`) and `staleShare` (audience cards only: past that share of the
country's people the card is skipped and marked offered, so the old news never returns).
`first-following` has both (0.02), `league-arrival` has `noSlot`. No `staleTurns`: league arrival
reads its fact only in the turn it happens, so it was dropped, never late. Measured: the playtest
save's 20 untold firsts are skipped; a fresh US campaign with no input told 201 firsts at a median
0.01% share (max 1.88%) and announced all 109 leagues formed in 75 turns. `tests/firsts-on-time.test.ts`.

### 2.22 Build Plan: Third Playtest Follow-ups (GDD v1.35)

Topics are settled one at a time; steps are added as each is decided. Nothing here is built yet.

1. **Market size ceilings (topic 1).** Config `leagues.ceilings`: population bands and the
   highest tier each allows (under 50,000 amateur, under 500,000 semi-pro, under 5,000,000
   professional, else elite). A derived `maxTier` per country at load (`CountryDerived`).
   `promotionTerms` / the promote action and `promoteLeagues` gain a `marketTooSmall` blocker
   unless the league holds the seat. `closeOffseason`: when the seat has moved away, the old
   seat's league drops straight to its ceiling, demoting `stepDown.hardcoreDemotionShare` of its
   hardcore fans per tier dropped (a landmark, told like a step-down). Snapshot: `maxTier` on
   the country and league rows; bulk promotion terms add each league's projected flow a quarter
   at the new tier (`revenuePerQuarter` − `leagueCosts` at today's fans). Renderer: a max tier
   column in `LeaguesTable`, a line in the country panel, the blocker's words, a loss flag in
   the `BulkPromotion` review. Tests (two anchors or fewer): a capped league cannot be promoted
   or bulk-promoted; a micro-market anchor's flagship can; the seat leaving steps the old league
   down. Runner: report folds by population band.

   *Built 2026-10-09.* Config `leagues.ceilings`; `CountryDerived.maxTier`; the
   `marketTooSmall` blocker comes before the offseason window; `toCeiling` in `flagship.ts`
   runs after `moveSeat` in `closeOffseason`; promotion terms carry `flowPerQuarter`; the
   snapshot's `maxTier`; a Max tier column, the country card's ceiling line, the bulk review's
   flow per league and a loss count. The smoke focuses Tonga instead of Tuvalu for the league
   actions (Tuvalu is now Amateur only) and opens the bulk review when one is offered.
   `tests/market-ceilings.test.ts`. Runner: folds by population band (zero in every band, before
   and after; promotions about 596 → 504 a campaign).
2. **More fun culture (topic 2).** `culture.ts`: the national name is born from a new
   `rankOneLocal` fact (the sport becomes a country's #1 by fans; recorded as a landmark when the
   per-country rank changes) instead of `promoted`; `yearEnded` renews it while #1 there and
   lets it decay otherwise. `names.yaml` `nationalNames` pools for every language sphere (8+
   each); the pick skips names already used this campaign until the pool is spent. Four new
   tradition types in the closed vocabulary, born from season summaries: `curse` (config
   `culture.curse`: drought seasons, lost finals; negative weight: its club's country gets extra
   hardcore turnover by its strength; broken by a title, which loses it and births a `legacy`-
   strength tradition with a headline), `era` (`culture.era.straightTitles` 3; renewed per extra
   title), `invincibles` (no loss in a season, or in a playoff run), `signatureMove` (the scoring
   record or `culture.signatureMove.starSeasons`; reaches abroad like a chant, config chance), and
   `matchdayFood` (flavor, no weight; pools by birthplace in `names.yaml`, born early from the
   founding club). Cards in `tradition-cards.ts` with weights per topic 2; national name cards
   minor outside the 20 largest markets. Save format 25 (new types; no migration). Runner:
   traditions by type a campaign; tune thresholds to about one non-national tradition every 2
   seasons. Tests: one per new type from a constructed season summary; national name born at
   local #1 and lost after it.

   *Built 2026-10-09.* `localRank` (`fandom.ts`); `CultureUpdate`: `numberOne`,
   `nationalNames` (yearly, no repeats via `freshName`), `era`, `invincibles`, `curses`
   (`culture.curse.maxLiving` 1), `signatureMoves` and `scoringRecord`, `food`; loss reason
   `lifted`; a sixth new type `redemption`. `weighs` keeps curses and food out of
   `heldStrength`, `offendedTraditions` and the seat's leave list; `curseWeights` feeds
   `traditionShelter`'s turnover penalty. Cards picked by id (`traditionCard`):
   `national-name-born` / `-lost` (minor, `noSlot`), `curse-born`; content validation now
   requires each id (`TRADITION_CARD_IDS`) instead of one card per fact. No save format bump
   (the enums only grew). `cardless` also zeroes the curse penalty. Runner: traditions born by
   type and the rate per flagship season. `tests/culture-new-types.test.ts`; the culture helper's
   seasons now give every club a loss unless `unbeaten`.
3. **More stars than slots (topic 3).** `seasonEnd` in `flagship.ts`: candidates are the Player
   of the Season, the top scorer and each active club's leading player whose share of the club's
   scores passes `stars.clubShare[scoring]` (new), best first, while `stars.places` (2 / 3 / 5 /
   6) are open; `newStarIds` on the season summary replaces `newStarId` (cards, Almanac, press).
   `stars.moveChance` doubled for unbacked stars (`stars.unbackedMoveFactor` 2). Star card: big,
   with the open slot count and a Back choice priced as backing (`applyAction` path); the first
   star stays a headline. Runner: stars a campaign, the first star's season, and seasons with more
   stars playing than backing slots; tune to the first star by about season 8 and one or two over
   the slots from Professional on. Tests: two stars in one season; a capped season makes none;
   Back from the card.

   *Built 2026-10-09.* `playersSeasonEnd`: standouts (`playerOfSeason`, `topScorer`) first, then
   leaders at `stars.clubShare`, while `stars.places` (2 / 3 / 5 / 6) are open;
   `stars.unbackedMoveFactor` 2. `SeasonSummary.newStarIds` (a save `preprocess` reads an old
   `newStarId`). `star-cards.ts`: `starFacts` gives one card per new star, `breakout` for the
   first star and `backable` (card `star-backable`, a decision, no slot) after; effect
   `starBack` (`starEffectBlocker` → `slots`; `eventChoiceCost` → `backingPrice`). Bots value
   Back by influence over `influenceSeasons`. The runner counts backings from cards and reports
   the first star's season and stars over slots. Smoke: the pop-up step waits up to 60 turns for
   a headline (the first star is now before it) and the outline check waits a frame; the star
   step prefers a backable breakout. `tests/more-stars.test.ts`; tests building pre-format-15/23
   saves strip star and Hall cards (`withoutStarEvents`, `withoutHallEvents`).
4. **A Hall that remembers careers (topic 4).** `hall-of-fame.ts`: `InducteeFacts` adds career
   score units (scores ÷ `scoreUnit`) and all-time rank; `hallOfFame.points` adds `careerUnit`
   and `topTen`. Ballot: retired players at ≥ `ballotShare` (0.5) of the bar, with
   `ballotClasses` appearances counted on the player (`Player.ballots`); `chooseClass` inducts up
   to `playersPerClass` (3) who clear the bar, best first, and drops those past `ballotClasses`.
   Remove the Moments wing (`momentsPerClass`, `HALL_FIRSTS` classes and their PP); the firsts
   become a History timeline read from landmarks (`historySnapshot`), shown as a "{Sport}
   History" tab in the Almanac (`src/renderer/src/almanac/`). Hall card adds the near-miss.
   Runner: Hall players a campaign and per season from Professional; tune the bar to about one a
   season. Tests: a career-only player reaches the ballot; drop-off after the limit; the
   timeline lists firsts.

   *Built 2026-10-10.* `hall-of-fame.ts`: `careerUnitsById` (once per call), `allTimeRank`,
   `hallBallot`, `chooseClass` → `{ inductees, ballots, nearMissId }`, `historySnapshot` (one
   pass; `professionalSince` for the first record crowd), `hallSnapshot` with `ballot`, `bar` and
   `history`. `Inductee` is players only; `HallOfFameState.ballots`; the class landmark and the
   card's hall facts carry `nearMissId`. Culture: `legacy` is born at induction (`retired` and the
   `legacy.starSeasons` threshold are gone). Config `hallOfFame`: `points.careerUnits` 15,
   `points.topTen` 5, `topRank` 10, `bar` 16, `playersPerClass` 3, `ballotShare` 0.5,
   `ballotClasses` 5, `pp` by tier, `firsts`. Save format 25 (migration 24: drop the Moments wing,
   read career units and rank, no ballot, no near-misses). Almanac: plaques, the Ballot, "{Sport}
   history"; the smoke checks the history. Runner: Hall players a season from Professional on.
5. **Growth tracks (topic 5).** `growth-tree.yaml` becomes `tracks`: grassroots, media,
   institutions, culture (unlock tiers 1, 2, 3, 3), 12 levels each; levels 4, 8, 12 are forks
   with two sides. `GameState.growthNodes` becomes owned levels and fork sides (purchase order).
   Step effects reuse the closed effect vocabulary (today's amounts cut to about a quarter). New
   effect types, validated at load: fit (`wealthFit`, `climateWeight`, `mediaMarketFit`,
   `urbanFit`, read in `leverMultipliers`/affinity), institutions (`ratingParity`,
   `flagshipClubs`, `wageFactor`, `starPlaces`, `starMoveFactor`), style (`scoringFactor`,
   `closeGameFactor`, `traditionBirth` by type), money (`sponsorValue`, `mediaRevenue`) and a
   one-time `puristBacklash` at the anchor. `buyNode` → `buyLevel` (next level of a track, or a
   fork side); the fork blocks the track until taken; prices per level in `quarters`, set so the
   runner's bots buy about every 2–3 turns. Snapshot: tracks with levels, status, price and an
   effect preview (projected fans in the top 10 markets over 10 turns from today's rates; counts
   for discrete effects) and a "done so far" estimate. Renderer: `GrowthScreen` as four track
   rows with fork cards. Bots: each picks fork sides by its own weights. Runner: purchases per
   turn, fork side shares (the options experiment flags a dominant side). Save format bump, no
   migration. Tests: fork blocks the track; a fork closes its sibling; one fit and one
   institution effect change their numbers.

   *Built 2026-10-10.* The node model stays: each level is a node with `level`, a fork's sides
   share a fork and a level, and the level after a fork has `requiresAny` (blocker `forkFirst`).
   `content/growth-tree.yaml` and `growth-view.yaml` were written once from one track table at
   build; the YAML files are the source from now on (names and summaries in the locale). Category `institutions`. Twelve new effect types
   (`SHAPE_EFFECT_TYPES`, global, no conditions) read through `src/sim/shape.ts`
   (`shapeFactors`, cached by owned list): climateFit (`leverMultipliers`' climate weight),
   sponsorValue (`ordinaryDealValue`), mediaRevenue (`leagueIncomePerQuarter`), ratingParity
   (`driftRatings`), flagshipClubs (`clubTarget`), wageFactor (`leagueCosts`), starPlaces and
   starMoves (`playersSeasonEnd`), scoring (`playMatch`), starPull (`backingEffects`),
   traditionBirth (culture's `threshold` for derby, venue, curse, era, chant) and puristBacklash
   (`buyNode`). Growth and culture factors are cached by owned list too (a profile showed
   `growthFactors` at 27% with 40 levels). Snapshot: `level`, `forkId`, `requiresAny`,
   `preview` per node; `growthDone`. Bots value shaping effects at a quarter of their size
   (wages and backlash as costs). Runner: growth pace. Save format 26. Smoke: 60 levels, the gear
   fork, the preview. `tests/growth-tracks.test.ts`.
6. **Saves and standings (topic 6).** Main: a saves folder at `%USERPROFILE%\Saved Games\Sports
   Founder` (created on first use; `app.getPath("home")`), the default for both dialogs; a
   `listSaves` IPC endpoint reading each save's header (name, anchor, turn, year, mtime; headers
   only, bounded like `readCampaignFile`); autosave after each `endTurn` to `autosave-1..3`
   (rotated, atomic). Renderer: a Load screen (title menu and in game). Sim snapshot: per-sport
   world totals already exist; add countries at #1 per sport, the 10-turn change and a yearly
   Fandom Score series from `yearly`; per country, every sport's fans and the player's rank.
   Renderer: a `StandingsPanel` opened from the top bar rank, an SVG line chart (no chart
   library), country panel rows, and a "#1 sport" map mode. Smoke: open the standings and the
   Load screen, screenshot both.

   *Built 2026-10-10.* Main: `savesFolder` (Saved Games\Sports Founder on Windows, the app data
   folder elsewhere, the smoke's output folder in a smoke run), `campaign:list` (newest 40,
   headers read from each save), `campaign:open-named` (a plain file name in the folder only),
   `campaign:autosave` (`autosave-1..3`, rotated, skipped while one is writing). The session
   save gains an optional `header`. Store: `loadFrom` shared by `loadCampaign` and
   `loadNamed`, `listSaves`, an autosave after `endTurn`. The Campaign menu lists the folder's
   saves. Sim: `src/sim/standings.ts` (`standingsSnapshot`, `countryStandings`,
   `leadingSport`); `TurnSnapshot.standings`; country `sports`, `localRank`, `leaderSportId`.
   Renderer: `src/renderer/src/standings/StandingsPanel.tsx`, the country card's sports, the
   map's `topSport` tint. Smoke: `verifyStandings` (59, 60) and the autosave in the list (25).
   Tests: `tests/standings.test.ts`, the session header, autosave and load by name. All of 2.22
   is built.

### 2.23 Build Plan: The World Stage (GDD v1.37)

Topics are settled one at a time; steps are added as each is decided. Nothing here is built yet.

1. **Standouts in other leagues (topic 1).** Config `standouts`: places by tier (professional 2,
   elite 3), the talent pull's chance and cap per offseason, the broadcast lift for a followed
   player, the signing card's price in quarters, Player of the Year tier weights. State:
   standouts on each league other than the flagship (the flagship's `Player` shape without a
   club or career lines; ids from `nextPlayerId`), on their own random stream so the world's
   sequence does not change. Created when a league reaches Professional, aged and retired once a
   year with the flagship's career rules, removed when the league folds or drops below
   Professional. Talent pull runs when the offseason closes: the best standout abroad replaces a
   flagship club's leading player, keeps their birthplace, and the home league draws a
   replacement; a landmark records the move. Broadcast: a per-country lift in
   `broadcastEffects` while a player from that country leads a flagship club. The signing card
   is a decision in `content/events.yaml` told from a named standout, with a paid choice and a
   free default with no effect. Player of the Year on each season summary, a line in the Almanac
   and the season review. Snapshot: standout names on country and league rows; skill stays out.
   Save format bump, no migration work (only the designer plays). Tests: two anchors or fewer.

   *Build order 1 built 2026-10-12 (standouts exist).* `src/sim/standouts.ts`:
   `GameState.standouts` (its own random stream, the flagship season last aged into, players
   in id order), `updateStandouts` once per `endTurn` after culture (retire, age and announce
   final seasons when the flagship starts a new season; trim to the league's places, weakest
   first; fill, a retiree's place with a young replacement), `standoutsIn`,
   `standoutProblems`. Config `standouts.places` and `standouts.peakLean` by league tier.
   Ids come from `flagship.nextPlayerId`. Snapshot: `CountrySnapshot.standouts` (name,
   birthplace, age, final season; no skill). Renderer: a line on the country card and a
   Standouts column in the leagues table. Save format 27 (26 migrates with none). Tests:
   `tests/standouts.test.ts`. Measured on one builder campaign (Germany, 140 turns): 472
   standouts in 173 leagues, invariants clean. Not yet seen on screen with names: the smoke's
   short campaign has no Professional league abroad.

   *Build order 2 built 2026-10-12 (talent pull, the follow, the signing card).*
   `src/sim/talent.ts`: `openings` (offseason only: an active seat club whose leader retired
   last season and whose replacement is untried), `bestAbroad`, `signingOffer`,
   `joinFlagship` (the standout becomes the club's `Player` with their id and birthplace, the
   replacement is removed, `departStandout` gives the home league a young one, a
   `talentJoined` landmark), `pullTalent` (in `endTurn` before `closeOffseason`, on the
   standouts' stream). Config `standouts.talentPull` and `standouts.follow`. Broadcast:
   `followedReach` in `flagship.ts` adds to the reach into each foreign leading player's home.
   Cards: star cards `signing` (decision `star-signing`, effect `starSign`, a season cooldown
   in `events.seasonOffered`) and `arrived` (big moment `talent-arrived`, no slot), told from
   the season's end and the landmark in `star-cards.ts`. Snapshot: `CountrySnapshot.atFlagship`.
   Bots weigh signing by the follow's media reach. No save format change (a new landmark kind
   and effect type only). Tests: `tests/talent.test.ts`.

   *Build order 3 built 2026-10-12 (Player of the Year).* `choosePlayerOfYear` in
   `standouts.ts`, called by `updateStandouts` when the flagship has started a new season,
   before anyone ages: the finished season's `playerOfSeason` against every standout, on the
   standouts' stream. Kept by name in `StandoutsState.playersOfYear` (standouts leave the
   state when they retire) and passed whole to `TurnSnapshot.playersOfYear`. Config
   `standouts.playerOfYear` (`tierWeight`, `flagshipWeight`, `form`). Renderer: a line in
   `SeasonRecap` and in the Almanac's roll. Save format 28 (27 migrates with no winners).

2. **National teams (topic 2).** Config `nationalTeams`: the lowest league tier that fields a
   team (semi-pro), base weights for league tier and hardcore share, the weight of a named
   player's skill, players counted (3). A pure function in a new `src/sim/national-teams.ts`
   reads the state and returns each eligible country's squad (the best named nationals by
   birthplace country, flagship leading players and standouts alike) and strength; nothing is
   saved between championships. The snapshot carries the list in strength order with player
   names and no numbers. Renderer: a national teams list (its home is decided with topic 3's
   championship screen). No effect on flagship clubs.

   *Build order 4 built 2026-10-12.* `src/sim/national-teams.ts`: `fieldsTeam`,
   `nationalTeams` (strongest first, with strength and each squad's skills, for the
   championship to use) and `nationalTeamSnapshots` (rank and names only) on
   `TurnSnapshot.nationalTeams`. Config `nationalTeams`. Renderer: a National teams list in
   the Almanac (a team's country opens its card; a star marks a player at the flagship). Smoke:
   the list is photographed (`56b-almanac-teams.png`). Tests: `tests/national-teams.test.ts`.
   No save change.

3. **The World Championship (topic 3).** Config `worldChampionship`: countries needed to found
   (16), the founding price in quarters, years between (4), bids per tournament (3–4) and their
   wealth weight, field sizes (16 / 32), match upset odds, the casual lift by round and its
   length, the host's hardcore and cash boost, the underdog boost, top seeds and the flop's casual
   loss, PP by round, Hall points for a title. State: `GameState.worldChampionship` (name,
   founding year, the bids on the table, the chosen host, past tournaments with full brackets,
   its own random stream). Actions through `applyAction`: `foundChampionship` (offseason
   only), `pickHost`. `src/sim/world-championship.ts`: bids offered at the end of the turn that
   opens the offseason before a tournament year; the tournament plays in the turn of its year
   (squads from `national-teams.ts`, seeded by strength, single elimination); effects land as
   temporary per-country effects like the rivals' championships; landmarks for founding, host
   and champion. Cards: the champion headline, the seat country's run, an underdog's run.
   Renderer: a championship page that opens itself when a tournament has played (draw, bracket
   by round, champion; past brackets; the national teams list), founding and host picking on the
   offseason screen. Hall points in `hall-of-fame.ts`. Bots found it when affordable and pick
   the bidder with the most fans to gain. Runner: a championship line (founded when, hosts,
   winners). Smoke: found, pick a host, see the page. Then the pacing experiment for the #1
   contest.

   *Build order 5 built 2026-10-12 (founding, bids and the host).*
   `src/sim/world-championship.ts` and `GameState.worldChampionship` (its own stream,
   `founded`, `nextSeason`, `bids`, `hostId`, `tournaments`). Actions
   `foundChampionship` and `pickHost`, with `foundBlocker` and `hostBlocker`. In
   `endTurn`: `settleHost` before `closeOffseason` (the wealthiest bidder when nobody
   picked) and `updateChampionship` after the deal offers (a tournament whose season has ended
   goes on record with its host and the next is set; bids are drawn in the offseason whose
   coming season is `nextSeason`). Landmarks `championshipFounded` and `championshipHost`.
   Snapshot `TurnSnapshot.worldChampionship`. Renderer:
   `src/renderer/src/championship/ChampionshipCard.tsx` on the offseason screen (founding with
   a review step; picking with a confirm). Save format 29 (28 migrates unfounded). Smoke:
   `53b-championship.png`. Tests: `tests/world-championship.test.ts`. Bots do not found it
   yet (build order 7).

   *Build order 6 built 2026-10-12 (the tournament, its effects and cards).* In
   `world-championship.ts`: `drawField` (largest `fieldSizes` entry that fits, the host as
   a guest of `nationalTeams`), `playKnockout` (`seedOrder`, odds by strength gap over
   `upsetScale`, on the championship's stream), `playTournament` (called by
   `updateChampionship` when the due season has ended: the record, the lifts, the flop's fan
   loss, the host's cash, a `championshipPlayed` landmark), `roundsWon`, `underdogs`,
   `flops`, `championshipFactors` (read by `quarter.ts` beside the event factors). State:
   `tournaments` keep the field with seeds and squad names and every round;
   `WorldChampionshipState.lifts` expire by quarter. Cards: trigger `championship`, card
   field `championship` (champion, seatRun, underdog), `src/sim/championship-cards.ts`,
   event facts `championship`; words in `event-text.tsx`. Fewer than two teams, or no host:
   nothing is played. Save format 30 (29 migrates with no tournaments). Tests:
   `tests/championship-tournament.test.ts`.

   *Build order 7 built 2026-10-13 (the page, Hall points, bots, the measurement).* Renderer:
   `src/renderer/src/championship/ChampionshipScreen.tsx` (overview `championship`; a nav tab
   once founded; `App.tsx` opens it when `worldChampionship.tournaments` grows, before the
   offseason screen, never for a campaign just loaded). The snapshot carries whole tournaments.
   Hall: `InducteeFacts.worldTitles` read from the champion's recorded squad,
   `hallOfFame.points.worldTitle`. Bots (`policy.ts`): `championshipReserve` is held back
   from growth levels and paid event choices until it is founded; `runChampionship` founds and
   picks the bidder with the most people left to win. Runner: a World Championship line
   (`championshipAggregate`). Config: `foundingQuarters` 12 → 6 after measuring. Save format
   31 (30 migrates inductees with no world titles). All of 2.23 is built. Not seen on screen:
   the smoke's campaign cannot found a championship.

**Build order.** (1) Standouts exist: state, lifecycle, names on screen. (2) Talent pull, the
broadcast follow and the signing card. (3) Player of the Year. (4) National teams and their
list. (5) Founding, bids and the host. (6) The tournament, its effects and cards. (7) The
championship page, Hall points, bots and the #1 contest measurement.

### 2.24 Build Plan: A Late Game with an Ending (GDD v1.38)

The topic's decisions were taken by default (the recommended option on each) and confirmed by
the designer on 2026-10-13; see the GDD.

1. **Legacy goals.** *Built 2026-10-13.* `src/sim/legacy.ts`: `LEGACY_GOALS` (the ids live in
   `events-state.ts` as `LEGACY_GOAL_IDS`, re-exported by `types.ts`), `legacyProgress`
   (each goal's have and need, read from fans, leagues, the yearly records and the
   championship's tournaments), `heartlands`, `updateLegacy` (end of `endTurn`: newly met
   goals go into `GameState.legacy.done` with a `legacyGoal` landmark), `legacySnapshot`,
   `offerLegacyCards` (trigger `legacy`, event facts `legacy`, the headline `legacy-goal`
   card, no slot). Config `legacyGoals`. Renderer: a Legacy goals list in the Almanac. Save
   format 32 (31 migrates with nothing met; goals already met are found at the next turn's
   end). Tests: `tests/legacy.test.ts`. Smoke: the Almanac screenshot `56b` shows the list.

2. **Retiring and the retrospective.** *Built 2026-10-13.* The `retire` action
   (`src/sim/actions.ts`), legal once `win.won` is set: it sets `outcome` to the new kind
   `retired` (`GameOutcome.kind`; turn, quarter and the anchor), so `endTurn` and every action
   refuse as after a collapse. No landmark and no save format change: the outcome's kind was
   widened, so every older save is still valid. Invariants: `retired` needs the win; a collapse
   after the win is still invalid. `src/sim/retrospective.ts`: `timeline` (turning points read
   from the landmarks: firsts once, each new peak tier, every change at #1, legacy goals, the
   retirement from the outcome) and `retrospectiveSnapshot`. Snapshot: `canRetire` and
   `retrospective` (null until retired: founded and retired years and the timeline); the rest
   of the page reads what the snapshot already carried. Renderer:
   `src/renderer/src/retrospective/` (`RetireControl` on the objective card with a confirming
   dialog; `RetrospectiveScreen`, which reuses the standings chart, exported as
   `StandingsChart`); `App.tsx` opens it when a campaign is retired or a retired save is
   loaded, shows its nav tab, and hides the Offseason tab and both self-opening pages once a
   campaign has ended. The store autosaves after a successful `retire`. Bots never retire
   (tested for every bot). Legacy goal number: `legacyGoals.eliteLeagues` 5 to 100. Tests:
   `tests/retire.test.ts`. Smoke: `scripts/smoke.ts` has the builder bot play 200 turns from
   Nigeria (a few seconds) and saves it as `late-game.sfsave`; `src/main/retire-smoke.ts` loads
   it, screenshots the World Championship page with real tournaments (`60`), retires through
   the dialog (`61`–`62`), checks and screenshots the retrospective wide and narrow
   (`63`–`65`), checks no turn can be played (`66`), then saves the retired campaign and loads
   it back onto the retrospective.

3. **The late surplus (GDD v1.39).** Designed 2026-10-13; built as section 2.25.

### 2.25 Build Plan: The Late Surplus (GDD v1.39)

Built: steps 1 and 2 2026-10-30, steps 3 to 5 2026-10-31. Eight decisions, all in the GDD ("the late surplus"). One
step per session; each ends with `npm run check`, `npm run smoke`, the docs and a commit.

1. **The payout and the fixed share (money only, no talks).** Every league pays cash above its
   reserve out to the clubs each quarter (it leaves the game): reserve = the larger of
   `reserveYears` of costs and the next venue level's price, in config. Leagues at Professional
   and above pay players a share of revenue: `payroll` becomes a share of revenue there, not
   `payroll.baselineShare` of the running cost (`src/sim/league-costs.ts`,
   `leagueIncomePerQuarter`, the caller of `stepLeagueQuarter`). The flagship runs on a default
   agreement (the middle of every lever) until step 2. Amateur and Semi-Pro are unchanged.
   Measure before and after: league cash by tier, folds, turns at Near-Collapse, the Elite seat's
   income mix (`balanceTargets.money`), the deal slate, and the collapse experiment. Risk: this
   step can break mid-game solvency; it is the one to tune hardest.
   *Built 2026-10-30:* `leagues.players` and `leagues.payout` in config, the default agreement
   in `flagship.agreement`; `leagueReserve` and `playersShare` in `league-costs.ts`, the payout
   in `stepLeagueQuarter`, `LeagueState.paidOut` (no format bump; old saves default to 0).
   The payout takes only a quarter's profit, and the health check reads operating flow with
   payouts added back: otherwise a league held at its reserve read every dip as a growing loss.
   Measurements are in the GDD.
2. **The agreement and the talks.** `GameState.agreement` (a new save format): the levers in
   force (share, term, cap, minimum wage), the season it expires, its own random stream. The
   union's ask and its read of an offer (`will sign`, a chance, `will refuse`) are computed in
   the sim from the levers, league profit and the number of stars. Action `proposeAgreement`
   (offseason only, when the agreement has expired or the union has just formed); one roll on
   confirming. If the player proposes nothing, End Turn takes the union's ask (the free default
   never rolls). UI: a review step on the offseason screen, like `AmendRules`. Bots answer by a
   policy weight. The runner reports agreements signed, the share paid and stoppages.
   *Built 2026-10-30:* `src/sim/agreement.ts` (`unionAsk`, `unionRead`, `proposeAgreement`,
   `settleAgreement` before `closeOffseason`), config `flagship.agreement` (shares in whole
   percent; the union's values in share points), save format 33, landmark `agreementSigned`
   (`proposed`, `stoppage`), `AgreementCard` on the offseason screen, `negotiate` in the bots
   with `AGREEMENT_RISK`. Two calls beyond the plan: the minimum wage's payroll points are live
   now (a free sweetener otherwise), and a refused offer already records `stoppageSeason` and
   signs the ask on the shortest term, so step 4 adds only the lost season's effects. The
   agreement smoke step runs after the retirement step, on the late-game save reloaded.
3. **What the levers do.** The cap: flagship club strength drifts apart less and star wages are
   limited (`flagship.ts`, `league-costs.ts`). The minimum wage: adds to the payroll line and
   raises `standouts.talentPull.chance` (`talent.ts`).
   *Built 2026-10-31:* config `flagship.agreement.cap` (`parity`, `drift`, `starWageLimit`) and
   `flagship.agreement.talentPull` (by minimum wage, standard fixed at 1 by the schema).
   `capInForce` (`flagship.ts`) feeds `driftRatings` and `starWage`'s limit; `pullChance`
   (`talent.ts`) scales the pull. Three calls beyond the plan: the growth tree's `wageFactor`
   no longer scales the negotiated share from Professional up (it made a 50% share pay 37.5% or
   62.5%; the designer chose that the agreement owns pay); the union counts minimum-wage points
   at `union.minWageWeight` (0.5), since one for one a high floor traded for share points was free
   once it drew talent; the builder bot values the cap at 3 pay points (`BUILDER_CAP_WORTH`),
   so the runner sees it. The runner prints close finishes, capped seasons, talents pulled
   and signed, and the caps and minimum wages signed. Measurements are in the GDD.
4. **The stoppage.** A lost flagship season: no matches and no champion, no gate or media at the
   seat, `broadcastEffects` off, deal clauses judged missed, hardcore demotion at the seat,
   careers aged a year, then the union's ask on the shortest term. Everything that reads a
   finished season must accept one with no champion: `seasonInterest`, the season cards, the
   awards, the Hall class, culture's season facts, and the World Championship's calendar (it
   runs on flagship seasons). A headline card, a landmark and an Almanac line.
   *Built 2026-10-31:* `seasonStopped` (`calendar.ts`: the season under way is
   `agreement.stoppageSeason`, outside the offseason) gates each effect where it bites: no
   rounds and `lostSeasonEnd` at the year's end (`flagship.ts`: retirements and aging, shared
   with `playersSeasonEnd` through `retirePlayers` and `agePlayers`), the seat's income to
   sponsors and naming rights (`deals.ts`), no payroll or wages (`league-costs.ts`), the
   broadcast dark, clauses missed (`deal-clauses.ts`), and at `closeOffseason` the hardcore
   demotion (config `flagship.agreement.stoppage`) and the `seasonLost` landmark. The headline
   `season-lost` card (trigger `stoppage`, `offerStoppageCards` in `agreement.ts`, event facts
   `stoppage`) takes no slot. A lost season is a gap: no `SeasonSummary`, the number spent, so
   every reader of finished seasons is unchanged and the World Championship is still played.
   Snapshot: `flagship.stoppage`, `flagship.lostSeasons`, `hallOfFame.records.lost`. No save
   format bump (the state keeps its shape). Smoke: `src/main/stoppage-smoke.ts` after the
   agreement step. Measurements are in the GDD.
5. **Late card rewards by kind.** From PP tier 4 a moment card's reward is by its `family`
   instead of PP: season and business pay cash into the flagship's reserve; tradition adds
   tradition weight in the card's country; star extends a star's pull by a season; rival and
   sport win casual fans in the card's country. Numbers in `content/events.yaml` settings;
   new effect types join the closed vocabulary validated at load. Measure the #1 contest
   before and after: it must not move.
   *Built 2026-10-31:* `src/sim/late-rewards.ts` (`eventFamily` moved there, `lateReward`,
   `lateIncomeFactor`, `rewardRecord`), settings `lateRewards` (`fromTier`, `cashQuarters`,
   `traditionStrength`, `incomeShare`), effects `leagueCash` and `traditionWeight` (rejected on
   a card at load). `eventEffects` replaces any PP above 0 with the family's reward from
   `fromTier`; a card with no PP gets nothing. Two calls beyond the plan, after measuring:
   star cards pay seat cash and rival and sport cards cash into their country's league (a
   star's pull and casual fans both made #1 lost before the win far more likely), and the PP
   cards stop paying is base income × (1 + `incomeShare`) in `quarter.ts` and the snapshot,
   never in `priceIncome` (removing it alone moved the contest too). Reward cash is not profit
   (the payout takes only operating profit), so it stays. `resolution.reward` is defaulted (no
   format bump). The runner prints the rewards and the income share's PP; the smoke's
   `late-rewards-smoke.ts` runs after the stoppage step. Measurements are in the GDD.

### 2.26 Build Plan: Other Leagues' People (GDD v1.40)

Designed 2026-11-01 (parked items, topic 1). Five decisions, all in the GDD (Delegation, Rules
Evolution, Hall of Fame). All four steps built 2026-11-21. No save migration (only the designer plays): the new save
format starts campaigns fresh. One step per session; each ends with `npm run check`,
`npm run smoke`, the docs and a commit.

1. **Directors.** `GameState.directors` (serving and past terms, its own random stream);
   `src/sim/directors.ts` draws one when a focused country's league forms or focus lands on a
   country with a league (never the seat's league), ends the term when focus leaves, pays the
   salary from league cash by tier, and applies the trait's factors to the simple model
   (traits in content, numbers in config `directors`). The `replaceDirector` action
   (offseason): severance, then a pick among `directors.candidates`. Scandal-prone story cards.
   The snapshot carries name, trait and term; the country card shows them, the offseason
   screen has the replace review. The runner prints directors served, traits and salary paid
   against league cash; measure that no trait dominates (the options experiment's share check).
   *Built 2026-11-21.* Directors follow the focus slots when End Turn starts (the focus set that
   turn decides who serves through its quarters) and again at its end (a league formed or
   folded, the seat moved), where scandals are rolled. A trait multiplies its league's running
   cost and income (never at the seat) and the casual and hardcore conversion in its country;
   the salary is the `director` line of `leagueCosts`. Candidates are drawn once an offseason;
   a league replaces at most once an offseason. The scandal is the `director-scandal` decision
   (trigger `directorScandal`, a slot like any crisis) after the hardcore loss has landed; the
   event record carries the director's name. A card in a director's country names them (the
   advisor voice). Save format 34 (33 migrates with none serving). Smoke step:
   `src/main/directors-smoke.ts`, after the agreement step. Measured (2 builder campaigns, 120
   turns): 52 terms a campaign, traits drawn evenly, salary $4.7M against $740B of league cash.
   The salary is no money sink yet, and bots never replace, so no trait can dominate: both wait
   for tuning.
2. **Directors' asks** (revised 2026-11-21, GDD v1.41). One ask card an offseason across all
   directors, the most pressing first, from a content list of asks each tied to traits and to a
   fact that makes it possible: promotion push, hold the money, community drive, keep our star
   (when the talent pull targets the league's best standout), host something (a World
   Championship bid or a flagship exhibition). Each director's patience
   (`Director.declines`, config `directors.patience`): two declines in a row and they resign
   (a `directorResigned` landmark, a new director drawn, a health hit). Bots answer by their
   event weights; the runner prints asks offered, accepted and resignations.
   *Built 2026-11-21.* The ask is chosen at End Turn's end (`syncDirectors` with quarters) in an
   open offseason: the highest-priority ask (config `directors.asks`) a director's trait makes
   and their league's facts allow, from the league with the most hardcore fans; a
   `directorAsk` landmark, then the ask's card (`ask` on the template, no slot). Granting is
   the `directorAsk` effect (`grantAsk`); `DirectorsState.openAsk` is read back from the
   journal at the next sync (`settlePatience`): grant restores patience, decline (the default)
   uses it. Keep-our-star needs the talent pull's signing offer to name the league's standout
   (`kept`, skipped by `bestAbroad`); promotion-push promotes at `investmentShare`;
   hold-the-money is `holds` (no payout in `quarter.ts`, the `held` promotion blocker);
   host-something joins open World Championship bids, else an exhibition (`exhibitions`, read
   by `followedReach`). A resignation is the minor `director-resigned` toast. Cards say that
   declining uses patience. Measured (2 builder campaigns, 120 turns): 90 asks (host 42, hold 21,
   community 16, promotion 11, keep-our-star 0: it needs a Professional seat pulling from a
   directed league), 85 granted, no resignations: bots grant nearly everything.
3. **Partner rule proposals** (revised 2026-11-21, GDD v1.41). At most one in
   `proposals.everySeasons` seasons, from a flagship deal partner: one step on one rule trait
   chosen for its market or product, never a trait amended within the window. Accept applies it
   through the `amendRule` path with no PP price (counts toward the yearly limit, backlash as
   normal); declining counts as a clause miss (`judgeClauses`).
   *Built 2026-11-21.* `src/sim/proposals.ts`. Only partners whose deal has a clause (balance,
   star, fans) propose: those are the partners who care about the product, and a declined
   proposal is then an ordinary miss on that clause (`clauseMisses` + 1; the partner walks at
   its next judged miss). Each slot's wants are config (`rulesEvolution.proposals.wants`: TV
   shorter matches then more scoring, sponsors more scoring then more contact, naming rights
   simpler then bigger teams); a want already at its end is skipped, so a sport that has given
   partners what they want hears less from them. `offerProposal` at End Turn's end, the
   `partner-proposal` card (trigger `ruleProposed`, no slot, its facts carry the backlash at
   the time), `acceptProposal` through `amendRule(..., free)`, and `settleProposal` reads the
   answer when End Turn starts (`rules.proposal`). The builder judges a proposal as it judges
   its own amendments (`amendmentValue`); bots that never amend decline. Measured (2 builder
   campaigns, 150 turns): 13 proposals, about one a decade each, none accepted (the backlash
   outweighed the fit gain every time). The card has not been seen on screen: the late-game
   smoke save had none waiting.
4. **The Builders wing.** Points from directors' recorded terms (config
   `hallOfFame.builders`), a separate ballot and class cap, plaques in the Almanac, the class
   card naming builders. Measure classes per campaign so the wing is neither empty nor
   crowded.
   *Built 2026-11-21.* Terms record `hardcoreOnArrival`, `hardcoreOnLeaving` and
   `healthOnLeaving` (save format 34, defaults, no bump). `builderFacts` gates a term (at
   least `minQuarters`, not replaced, league standing and not Near-Collapse) and
   `builderPoints` scores it (promotions, reaching Elite, hardcore doublings up to
   `maxDoublings`); `builderBallot`/`chooseBuilders` (`hall-of-fame.ts`) take each
   director's best term after `waitYears`, at the bar, `perClass` a class, in culture's
   `hallClass` beside the players. `HallOfFameState.builders`; the class landmark counts
   `builders` and the card's facts may have no player inductees. Builder lines on the class
   card (`event-text.tsx`), a Builders section in the Almanac, a late-game smoke check
   (`retire-smoke.ts`, `60b-late-builders.png`), a runner Builders line. Measured (3 builder
   campaigns, 200 turns): 151 terms a campaign, 70 long enough in all, points median 3, p90 20,
   max 30; 5 builders a campaign (max 6, in 3 of 3) beside 81 players. Bar kept at 10. No
   class card with a builder has been seen on screen yet.

### 2.27 Build Plan: Seat Follow-ups (GDD v1.40)

Designed 2026-11-01 (parked items, topic 2). Built 2026-11-21.

*As built:* the card's choices (`first`, `second`, `third`) are free and have no effects,
because a decision's default must be free and effect-free; the candidates sit on
`FlagshipState.orphan` and the card's `seat` facts, and `settleOrphanedSeat` reads the
answer from the journal after every action and when End Turn starts (as directors' asks do),
so the default (the first: most hardcore fans) moves the seat too. `offerOrphanedSeat`
(`seat-cards.ts`) runs at End Turn's end. The seat-loss rule is `seatLost`
(`flagship.ts`): `stepDownLeague` sets the seat home pending, `closeOffseason` sends it home
unless a move to another eligible league was asked for, and `moveSeat` cannot keep it there.
Landmark reasons `orphaned` and `lost`. No smoke step; neither the card nor the step-down
warning (`stepDownLeague.terms.seatLoss`) has been seen on screen.

1. **The birthplace outlived.** When `returnSeatIfFolded` (`flagship.ts`) finds the anchor
   holding the seat with no league after the win, offer the `seat-orphaned` decision card (no
   slot): one choice per eligible league (`seatEligible`), free default the one with the most
   hardcore fans. Its effect moves the seat at once with no purist cost and a `seatMoved`
   landmark ("returned"-style reason, a new `orphaned` kind); clubs are fitted and a season
   starts as in the folded-abroad path. No eligible league: the card is offered again when one
   qualifies. A league re-formed at the anchor first keeps the seat home.
2. **Stepping down loses the seat.** `stepDownLeague` on a seat league abroad to below
   Professional sets `pendingCountryId` to the anchor; `closeOffseason` moves it with the
   normal leave cost (`seatLeaveShare`). The step-down review says so before confirming.
   Outside the offseason the move waits for the next close; the anchor is exempt.
3. Tests on one anchor each; the smoke needs no new step (headless tests cover both paths).

### 2.28 Build Plan: Youth Programs (GDD v1.40)

Designed 2026-11-01 (parked items, topic 3); sizes decided 2026-11-22 (GDD v1.42). Both steps built 2026-11-22.

1. **Levels, money and conversion.** `LeagueState.youth` (level 0–5, a build opening after a
   season, the season it opened), `src/sim/youth.ts`: the `buildYouth` action (offseason, the
   seat's league or a focus country's, price and upkeep by level and tier in config `youth`),
   opening in `closeOffseason` like venues, upkeep in `leagueCosts`, a level lost a year when
   cash cannot cover it, and the hardcore conversion factor in `quarter.ts`. A card on the
   offseason screen (review step) and a line on the country card. The runner prints levels
   bought, upkeep against league cash, and conversion added; measure the #1 contest is unmoved.
   *Built 2026-11-22.* Config `youth`: levels capped by tier (0/2/4/5), price 2/3/5/8/12 quarters
   of running cost, upkeep 2.5% of it per level, `lossYears` 1; `settleYouth` runs at the end of
   `closeOffseason` (loss, tier cap, openings; `youthOpened`/`youthLost` landmarks); the
   community drive sets up the next level free in place of its conversion year where it can;
   the builder buys above two reserves. Measured (pacing, 12 anchors × 3 seeds, 200 turns): at
   +2% conversion a level the lead was lost before the win in 23 of 35, against 19 of 35 with
   youth switched off on the same build, so `conversionBoost` was halved to 0.01: 21 of 35 (60%),
   pacing passes; 415 levels opened, none lost; upkeep 0.8% of those leagues' costs (cheap: a
   watch item). The smoke funds a level on the late-game offseason.
2. **Homegrown quality.** Each youth level records when it opened; a player drawn after that
   (standouts in `standouts.ts`, the flagship's young replacements in `newPlayer`,
   `flagship.ts`) born in that country draws peak skill raised by the level then open
   (`youth.skillLift`). Skill stays out of the snapshot. Measure national team ranks and
   world titles for countries with programs over a 200-turn campaign.
   *Built 2026-11-22.* `youthLevels` and `youthSkillLift` (`youth.ts`): `newStandout` (both
   draws in `standouts.ts`) and the young replacements in `newPlayer` (through `staffClubs`
   and every `fitClubs` call with state) add `skillLift` × the level open at the draw; the RNG
   sequence is unchanged. Measured over 3 builder campaigns of 200 turns (Albania): 32 programs at the end (63 levels); named players born where a program is open peak at 59.8 against 56.5 elsewhere; their national teams rank worse (mean 160 against 98), because the builder's programs sit mostly in small focus markets with weak leagues; world titles 1 of 57 went to a country with a program open, which were 2% of the fields. The lift shows in the players, not yet in the results.

### 2.29 Build Plan: Flagship Ticket Pricing (GDD v1.40)

Designed 2026-11-01 (parked items, topic 4). Built 2026-11-21.

*As built:* `src/sim/tickets.ts`. `FlagshipState.tickets` holds the country the stance was
set for, the stance and the pending one; `ticketStance` reads standard wherever the seat has
moved, so every kind of seat move resets it with no extra hook. `applyTickets` runs at the end
of `closeOffseason` (a pending stance from a seat that moved that offseason is dropped). The
card is `src/renderer/src/tickets/TicketsCard.tsx` (offseason screen; read-only on the
Flagship tab); the venue smoke step reviews a raise and asks for cheap. Measured with the pacing experiment (12 anchors × 3 seeds, 200 turns): passes; the lead was lost before the win in 19 of 35 (unchanged); the Elite seat's gate share 27% (band 15–35%); the builder priced cheap 31% of seat quarters, with 2 raises in 36 campaigns. A first bot without hysteresis flipped back to standard about 5 times a campaign, paying the raise each time, so it now goes cheap above 2 reserves and back only below 1.

1. `FlagshipState.tickets` (stance, the stance pending for next season) and a `setTickets`
   action (offseason only); `closeOffseason` applies it and, for each step up, demotes the seat's
   hardcore share (`flagship.tickets.raiseDemotion` × the tradition weight factor) with a
   landmark. The stance multiplies gate per seated fan in `leagueIncomePerQuarter` and hardcore
   conversion at the seat in `quarter.ts` (config `flagship.tickets.stances`).
2. A ticket card on the offseason screen (review step stating the demotion) and a read-only line
   on the Flagship tab. Bots keep standard unless a policy weight says otherwise; the runner
   prints stance seasons, gate share and conversion added. Measure the gate share band
   (`balanceTargets.money`) and the #1 contest with a cheap-stance bot.

### 2.30 Build Plan: The Founding Family (GDD v1.40)

Designed 2026-11-01 (parked items, topic 6). Built 2026-11-21. Flavor only: no number
reads the family.

*As built:* `src/sim/family.ts` and `SportIdentity.family` (the family name and its heads:
given name, daughter, took over, handed over). `IdentitySetup` gains `founderName` and
`familyName` (`defaultFounder`, the family's own stream; the setup screen follows the
birthplace until edited). Name pools gained `women` (20 each) and `feminine` surname rules
(`feminineName`; the founder's surname stands as typed). `updateFamily` runs at End Turn's end
(`familyHandoff` landmark, the minor `family-handoff` card through the generic landmark
offer); `stepDown` on retiring. `familySnapshot` (`TurnSnapshot.family`) gives each head's
watch, read from the landmarks of their tenure; the Almanac's Family wing, the season in
review's signature and the retrospective's timeline read it. The late-game smoke step requires a
Family wing plaque (`60c-late-family.png`). The handoff card has not been seen on screen.

1. `GameState.identity.family` (heads in order: name, took over, handed over); the founder's
   name on the founding setup page (default from the birthplace's name pool on identity's
   stream). `updateFamily` at the end of `endTurn`, in the offseason every
   `family.generationYears`: a `familyHandoff` landmark and the minor `family-handoff` card
   (no slot). Retiring records the current head's hand-over.
2. The Family wing: heads inducted at hand-over outside the ballot, plaques built from the
   landmarks of their tenure; the Almanac shows it; the retrospective names each tenure. Press
   and the season in review sign with the current head's name.

### 2.31 Build Plan: Names by Language (GDD v1.40)

Designed 2026-11-01 (parked items, topic 7). *Built 2026-11-21.* One short session, content first.
The North American pool covers the United States, Canada and Guam; the Australasian pool
Australia and New Zealand; the Caribbean pool the English-sphere islands, Belize and Guyana.
Britain, Ireland and the Crown dependencies keep `english`. A `wordsBySphere` key that is no
country's primary sphere fails content validation.

1. Regional English player pools in `content/names.yaml` (`north-american`,
   `australasian`, `caribbean`; `english` stays British) assigned through
   `playerNames.countries`; avoid famous real athletes' pairs, as before.
2. `press.words` by language sphere (`press.wordsBySphere`, English words the default) for
   Spanish, French, Portuguese, German and Italian; `src/sim/press.ts` picks by the outlet
   country's primary sphere. Schema and content validation; a test on two countries.

### 2.32 Build Plan: Anchor Resentment (GDD v1.40)

Designed 2026-11-01 (parked items, topic 8). Both steps built 2026-11-22.

*As built:* `src/sim/resentment.ts` and `GameState.resentment` (`value`, `tendedQuarter`:
the neglect clock's start, the last quarter the anchor held a focus slot or the sport had no
league abroad; joined format 34 defaulted, no bump). `stepResentment` runs in `stepQuarter`
from the quarter's starting state; `amendRule` applies `amendedResentment` (config
`casualRules`: short matches, high scoring, simple rules; steps toward raise, steps away lower,
raising only with a league abroad). The anchor starts in a focus slot (setup), so neglect
starts when the player moves it. Effects: `resentmentDemotionShare` turns hardcore fans
casual at the anchor each quarter before league business; `draggedSeverity` in
`evaluateLeagues` adds the `healthDrag` step's severity (capped at Near-Collapse) and from
`collapseFrom` targets collapse, so a full turn at Near-Collapse still warns first.
`anchorBacklashFactor` (1 to 3) replaces `rulesEvolution.backlash.anchorFactor` (2) and
`anchorSeatLeaveShare` (3% to 12%) replaces `seatMove.anchorHardcoreDemotionShare` (8%): at
zero the anchor is treated like any market. `TurnSnapshot.resentment` gives the value, the
change a quarter and the reasons; the anchor's country card shows them (`ResentmentLines`,
`country-resentment`). Bots: builder and media-rush put a slot on the anchor from 30% and keep
it until 5%; greedy-spread (the naive bot) never tends home. The runner prints an Anchor
resentment line. The youth smoke step checks the late-game anchor's card
(`61h-resentment-country.png`).
*Measured 2026-11-22* (first numbers kept: grace 8 quarters, neglect +1%, seat away +1.5%,
focus −2% or −4% with the seat home, ±10% an amendment step, demotion 1% × the value a quarter,
drag Struggling from 50% and Near-Collapse from 80%, folding from 95%). Greedy-spread at Brazil,
3 × 200 turns: 3 of 3 anchor collapses (turns 97–102, after tier 5, before #1) against 0 of 3
and 3 wins with resentment off; peak 96%. Collapse experiment (Brazil and Germany, random
genomes, 150 turns): greedy-spread 30 of 30 against 15 of 30 off (the new folds late, turns
90–125), builder 1 of 10 both; no safe anchor passes. Pacing (12 anchors × 3 seeds, 200 turns):
passes, the lead lost before the win in 20 of 35 (57%, recorded 19–21), builder peak resentment
median 30%, a slot home 50% of turns, no drag in 36 campaigns.

1. **The value.** `GameState.resentment` (0–1 and the quarter the anchor last held focus);
   `src/sim/resentment.ts` steps it each quarter in `quarter.ts` (neglect after
   `anchorResentment.graceQuarters`, seat away, decay with focus and faster with the seat
   home; nothing before the first league abroad) and on each amendment in `rules.ts` (casual
   traits up, purist traits down). Effects: the quarterly hardcore demotion at home and a
   health drag read by the league evaluation (`leagues.ts`). The anchor's backlash weight and
   seat-leaving share scale with it in place of the fixed stand-ins (`rules.ts`,
   `seatLeaveShare`). The snapshot carries the value and its reasons; the country card shows it.
2. **Measure.** Collapse and pacing experiments on few anchors, a naive bot that never focuses
   home (it should fold or nearly), and the #1 contest. Tune grace, rates and the drag in config.

### 2.33 Build Plan: Club Relocation (GDD v1.41)

Designed 2026-11-21. Built 2026-11-21. Numbers in config `flagship.relocation`.

*As built:* `src/sim/relocation.ts`. `relocationAsk` reads the last `badSeasons` summaries
played at the seat; `offerRelocation` (End Turn's end, after the season cards) pushes the
`club-relocation` decision with the club, both towns, the owners' losses and the seasons on
its `relocation` facts, and keeps the ask on `FlagshipState.relocation`. The move choice is
`clubMove` (`moveClub`: place, `ratingLift`, `hardcoreLoss`, `betrayClub` in
`culture.ts`, a `clubMoved` landmark) plus the card's own casual conversion effect (1.15 for
4 quarters, in `events.yaml`). `settleRelocation` (End Turn's start) charges `ownersLoss`
quarters of running cost for staying. Bots value the move in `event-policy.ts`; `cardless`
switches the card off for the flagship isolation tests. Measured: 3 builder campaigns of 200 turns gave 15 asks, all taken. The 6-campaign comparison with asks switched off swung between 3 and 6 of 6 for the #1 lead lost before the win, so the pacing experiment was run (12 anchors × 3 seeds, 200 turns): it passes, the lead was lost before the win in 19 of 35 (54%, against 20 of 35 recorded), 185 asks and 185 moves (bots always move). Not seen on screen.

1. **The ask.** In the offseason, `relocationAsk` finds an active seat club in the bottom two
   of each of the last `badSeasons` season summaries (lost seasons are gaps, read with
   `lostSeasons`) and the biggest place in `places.yaml` for the seat country larger than its
   town with no active club. It offers the `club-relocation` decision (no slot, one an
   offseason, after the season cards). Facts on the record: club, from, to.
2. **Moving** (`clubMove` effect): the club's place changes, nickname and history kept; a
   `clubMoved` landmark; `ratingLift` to the club; a year of casual conversion
   (`conversionLift`) at the seat as a timed modifier; culture betrays the club's derbies,
   chants, club rite and famous ground in the old town (`betray`, scaled by ethos); the seat's
   hardcore share `hardcoreLoss` turns casual. Smoke: no new step if headless tests cover it.
3. **Staying** (the default): `ownersLoss` quarters of the seat league's running cost from
   its cash. The ask returns after the next bad season, never sooner. Bots answer by event
   weights; the runner prints asks, moves and the cash lost.

### 2.34 Build Plan: The Growth Tree Settled (GDD v1.43)

Designed 2026-12-01, not built. Prices stay as they are (the designer reaches every level).

1. **Forced-side measurement** in the options experiment: for each fork, campaigns that must
   take one side against campaigns that must take the other, over the sampled anchors and
   genomes; report, per side, the share of anchors where it is the better pick (fans and win
   rate), flagged beyond sampling noise when below about a third (config
   `balanceTargets`). Sized to the 5-minute budget: likely one track's forks a run.
2. **Replace the pay fork and the youth academies step** (content and new effect types; save
   format 26's rule drops the removed ids without a refund). Starting numbers, all config:
   - `fan-owned` (level 12): a new `relocationAsks` effect at 0 (`relocationAsk` never
     offers), `traditionProtection` 0.10 on derby, club rite, famous venue and chant, and a
     new `promotionInvestment` effect at −0.20 (investors' money for promotion, every league).
   - `private-investors` (level 12): `promotionInvestment` +0.20; relocation asks after one
     fewer bad season (`relocationAsks` lowers `badSeasons` by 1, never below 1); a new
     `relocationBetrayal` effect at +0.50 on the move's betrayal.
   - `youth-office` (level 10, replacing `youth-academies`): a new `youthCost` effect at
     −0.25 on youth build prices and upkeep.
   Shaping effects (global), read through `src/sim/shape.ts`; the fork preview names them.
   Measure with pacing that the #1 contest and collapse rate hold.
3. **Docs:** the Infrastructure and Global checklist item is closed (decided: folded and dropped).

### 2.35 Build Plan: Investment, Not Purchases (GDD v1.44)

Designed 2026-12-02; steps 1 (2026-12-02), 2 (2026-12-03), 3 (2026-12-03) and 4 (2026-12-03) built. **The next build (prioritized 2026-12-02)**, ahead of the other
planned items. It replaces 2.34's prices; 2.34's ownership fork, Youth Development Office and
forced-side measurement are built inside it (steps 3 and 5).

**Order.** Money comes first so the game stays playable after every step: while PP still pays
for focus, backing and cards, the dials cannot take all of it. After step 2 PP pays only for
levels; step 3 turns that last use into the dials and removes the PP balance.

**Every step:** config for every number; `npm run check`; the runner's 5-campaign line and, for
balance, one pacing run (`--campaigns 3`); a smoke step and screenshot for each UI change; the
progress dashboard. Saves: a format bump in steps 1 and 3 without a migration (only the
designer plays, 2026-10-08); older saves are refused with the usual message.

1. **The federation fund** (sim and a top-bar figure; money exists, nothing spends it yet).
   - State: `GameState.federation` (`cash`, and last quarter's `dues`, `levy`, `championship`
     for the ledger). Config `federation`: `seedCash`, `duesShare` (of a league's income),
     `payoutLevyShare` (of `paidOut`), `championshipShare` (of the host league's gain).
   - Dues: a `dues` line in `leagueCosts` (every league, the seat's included), collected in
     `stepQuarter` after the leagues step. Levy: the share is taken from `paidOut` before it
     reaches the clubs. Championship: `playTournament` adds its share.
   - Snapshot `federation` (cash and flows, shown in dollars through `money`); the top bar
     shows the fund; the league card's costs show dues.
   - Runner: a Federation line (balance at turns 20/50/100/200, flows by source). Measure that
     dues + seed cover the money step 2 will ask for early focus launches at about today's
     pace (turns to the second and third focus country), and tune `duesShare` before step 2.
   - Tests: dues equal the share of income, the levy comes out of payouts, the fund never
     goes negative (invariant).

2. **Money prices** (every PP price except levels becomes money; bases decided
   2026-12-03, GDD v1.44 item 12).
   - `src/sim/prices.ts` gains the money prices and `pay`, which debits the right purse:
     `marketPrice(world, countryIndex, quarters)` (quarters of the country's Amateur running
     cost, for focus launches and federation cards), `seatPrice(state, world, quarters)`
     (quarters of the seat league's running cost) and `fundPrice(state, world, quarters)`
     (quarters of the fund's average income over the last four quarters, never below
     `federation.minIncomePerQuarter`; only the championship's founding). A bailout costs the
     fund its grant. Focus keeps its cold and exposed quarters on `marketPrice`.
   - Federation pays: focus launches (`focusCost`), bailouts (`league-actions.ts`: the grant moves
     from the fund to the league; `ppQuarters` goes), founding the World
     Championship (`foundingPrice`). The seat league pays: backing (`backingPrice`) and the
     signing card. Rule amendments lose their price (`amendmentPrice` and the `pp` blocker
     go; backlash, once a year and resentment stay).
   - Cards: a choice's `quarters` becomes `cost: { quarters, payer? }`; the payer defaults by
     `eventFamily` (season, star, business: the seat; sport, rival, tradition, hall: the
     federation). A content pass over `content/events.yaml` (about 90 `quarters` lines;
     some are durations, not prices) moves each price to money or removes it. The
     `prestige` blocker becomes `money` with the payer; the snapshot's `affordable` reads
     the payer's purse, so the UI greys the choice out.
   - UI: every price in dollars with its payer named (the fund or the league), in
     `FocusControls`, `LeagueControls`, `StarsPanel`, `AmendRules`, the championship card and
     `event-text.tsx`.
   - Bots (`src/runner/policy.ts`, `event-policy.ts`): reserves in the purse that pays
     (`bailoutReserve`, `championshipReserve` in fund cash; backing above the seat league's
     reserve). Runner prints unaffordable choices.
   - Tune `federation.seedQuarters`, `duesShare` and the focus quarters so the second and
     third focus countries arrive at about today's pace (runner Federation line: turn median
     22–34 so far); report the launched markets' sizes, so a lean to cheap small markets shows.
   - Measure with pacing: focus spread pace, the #1 contest (about half lose #1 before the
     win), collapse rate and the seat league's Near-Collapse turns (backing now draws on it).

3. **Tracks on investment** (the heart of the change; PP becomes income only).
   - State: `GameState.growth` per track: `units` (investment in quarters of base income,
     so a level's `quarters` is its threshold as it is), `sinceLevel` (units toward the next
     level), `dial` (whole percent), and `waiting` (a fork offered, unanswered).
     `growthNodes` stays the opened levels in order, so every reader of factors is unchanged.
     `GameState.pp` is removed (invariants, snapshot, top bar: Prestige income a quarter).
   - Each quarter (`quarter.ts`, where PP income is added today): income ÷ `priceIncome`
     gives this quarter's units, split by the dials over the open tracks (a closed track's
     share goes to the open ones in proportion; at tier 1 Grassroots takes all). A track's
     `sinceLevel` crossing its next level's `quarters` opens that level (overflow carries) and
     records a `levelOpened` landmark (replacing `nodeBought` in `records.ts`, the runner and
     the retrospective) with a minor toast. A fork level instead sets `waiting` and offers its
     card; while it waits, units still count toward efficiency but `sinceLevel` stops.
   - Efficiency: config per track (`growthTree.efficiency.<track>`): effects in the closed
     vocabulary with an amount per unit, and `afterLastLevel` (a smaller rate per unit past
     level 12). Applied in `growthFactors` with the levels' effects and the same
     `minFactor` floor. Units are read in whole steps (`efficiency.step`) so the factors
     cache stays keyed by list and step.
   - The fork card: a new decision `growth-fork` (trigger `growthFork`, no slot, facts
     `growth: { forkId }`), its two choices the sides with their previews and a "decide
     later" default with no effect. A new `growthSide` effect opens the side (with any
     `puristBacklash`, as `buyNode` did) and clears `waiting`. Unanswered, End Turn's free
     default leaves the track waiting and the card is offered again at the turn's end.
   - Card PP rewards: the `pp` effect becomes investment in the card's track by
     `eventFamily` (sport → Grassroots; season, star, rival → Media; business →
     Institutions; tradition, hall → Culture), in units at today's `priceIncome`; a track not
     yet open passes it to the open track with the largest dial. The late rewards (2.25 step
     5) keep paying cash and tradition weight from tier 4; reviewed in step 5.
   - Actions: `setDials` (whole percents over the open tracks summing to 100) replaces
     `buyNode`. `nodeCost` and `costScaling` go.
   - 2.34 content: the ownership fork (`fan-owned`, `private-investors`) and the Youth
     Development Office (`youthCost`) replace the pay fork and youth academies, with their
     new effect types, read through `shape.ts`.
   - Snapshot and UI (`GrowthScreen.tsx`, `model.ts`): four dials (whole-percent steppers
     that keep the sum at 100), each track's levels with progress to the next, efficiency as
     a percent with what it raises, the waiting fork linked to its card. A smoke step sets the
     dials, plays to a level opening and answers a fork card.
   - Bots: dial policies (greedy-spread: Grassroots and Media; builder: Institutions; media-
     rush: Media; anchor-turtle: Grassroots and Institutions; random: random whole-percent
     splits), fork answers by their current fork rules through `event-policy.ts`.
   - Tests: units split by the dials, a level opens at its threshold and overflow carries, a
     fork holds the track and efficiency still grows, `growthSide` opens one side for good,
     a PP reward lands in its family's track.

4. **"How much?" cards** (built 2026-12-03). A choice may carry `spend: cheap | standard | lavish`; config
   `events.spend` multiplies its cost and its effects per level (less effect per dollar at
   lavish), and a cheap choice names its non-money cost in content. Start with
   `star-backable` and the director's `community-drive` ask, then extend card by card in
   later content passes. The UI shows the three side by side with their dollar amounts.
   - As built: a spend card lists one choice per level (`back-cheap`, `back`, `back-lavish`;
     `grant-cheap`, `grant`, `grant-lavish`) with the same price and effects, so the journal
     records the level as the choice. `events.settings.spend`: cheap ×0.5 cost, ×0.6 effect;
     lavish ×2 cost, ×1.5 effect. Scaled effects: conversion and spread factors, fan-shift
     shares and a backing's weight (`Player.backing.weight`, save format 36, 35 migrates at
     1). Catches: a lowball backing turns 1% of the seat's hardcore fans casual; a volunteer
     drive cuts casual conversion 10% for a year. A drive that sets up a youth level keeps only
     a lavish drive's conversion above standard. Load checks: one choice per level, a catch on
     cheap only and only losses, an effect the level scales, lavish less per dollar.

5. **Tuning and checks.**
   - Thresholds against milestones (GDD v1.44 item 13, decided 2026-12-03), never turns: config
     `balanceTargets.levelsAt` (tiers 2–5: 4–8, 8–14, 16–24, 24–32; the win: 34–42 of 48),
     judged by the pacing experiment and printed by every run. Thresholds rise with the level:
     `growthTree.thresholds` (`base`, `steepFrom`, `growth`) multiplies each level's
     `quarters` by base × growth^(level − steepFrom) from that level on, applied at load.
     Built 2026-12-03 at base 2, steepFrom 1, growth 1.2: pacing (12 anchors × 3 seeds) opens
     6 / 8 / 20 / 28 levels at tiers 2–5 and 36 at the win, all within; the win moved from turn
     127 to 151 and #1 lost before the win from 7 to 16 of 36. Keeping early levels as written
     (base 1) always overshot tier 4 (25–31): Institutions and Culture open at tier 3 with cheap
     first levels. Tier arrival turns are
     reported, not judged (`balanceTargets.tierTurnsJudged: false`), until the remaining modeled
     sports and rival-to-rival competition are built; then step 5's checks run again.
   - The dial check: a `dials` experiment forcing a handful of splits (config
     `balanceTargets.dialSplits`) per sampled anchor, reporting the best split by anchor and by
     phase (early, mid, late). Pass: no single split best for nearly every anchor and phase,
     beyond sampling noise. A miss is reported; the remedy (efficiency upkeep) is a design
     decision then. Decided 2026-12-03 (GDD v1.44 item 11): phases by milestone (start → tier
     3 → tier 5 → the win), best = fewest turns through the phase, one split held for the whole
     campaign by the builder (`CampaignPlan.dials`, campaigns stop at the win), five splits
     (even; 70/10/10/10 toward each track), two seeds per anchor on a random genome shared by
     the splits, ties within `dialTieShare` (10%) of the best, pass when no split is the clear
     best in `dialDominanceShare` (80%) of anchor-phase cells. A split that never finishes a
     phase is slowest.
     Built 2026-12-03 (4 typical anchors × 2 seeds, 40 campaigns, about 4 minutes): PASSED by
     its rule (no split the clear best in more than 1 of 12 cells), but read plainly the
     Grassroots-heavy split is the fastest or tied fastest in every mid and late cell (raw
     fastest in 7 of 8, even in the other), Institutions- and Culture-heavy splits are never
     within 10% in a late cell, and the early phase is a five-way tie everywhere (Institutions
     and Culture open only at tier 3). Speed through tiers cannot see what those tracks buy
     (running costs, venues, traditions), so a dial choice beyond Grassroots versus even is
     not yet shown to matter. Accepted for now (2026-12-03): rerun when the remaining rivals are
     built; the options then are measuring more than speed, faster slow tracks, or efficiency
     upkeep.
   - Forced-side fork measurement (2.34 step 1), forcing the card's answer. Deferred
     (2026-12-03) until the remaining modeled sports and rival-to-rival competition are built,
     with the dial check's rerun.
   - The #1 contest, collapse rate, early focus pace and the late rewards' review.


### 2.36 Build Plan: The Remaining Rival Sports (GDD v1.45)

Designed 2026-12-04; steps 1–7 built 2026-12-04 and 2026-12-05; step 8's contest retuned 2026-12-05; step 9's checks run 2026-12-06. Basketball, American football, baseball, ice hockey, rugby and
the combat sports bucket join soccer and cricket as rivals that work as rivals do today;
rival-to-rival competition is a later design session. Every turn becomes one quarter (GDD v1.45
topic 4b). It takes over 2.35 step 5's deferred checks (step 9).

**Every step:** config for every number; every country figure in `sources.yaml`; names only in
`names.yaml` (no real leagues, teams or tournaments); `npm run check`; the runner's 5-campaign
line; one pacing run per balance change, under 5 minutes; a smoke step and screenshot for each UI
change; the progress dashboard. One save format bump for the whole build (format 37, step 3),
no migration (only the designer plays); older saves are refused with the usual message.

1. **Runner tooling.** Campaigns on worker threads (seeded, independent, merged in a fixed
   order; identical output to a single-threaded run, checked by a test on two campaigns);
   `--rivals <ids>` (runner only: a left-out rival's hardcore fans return to "other sports" in
   each market and its casual fans vanish; content stays whole); pacing stops at the win
   (`stopAtWin`, a turn cap about 340); the speed ceiling `balanceTargets.secondsPer100Turns` (4)
   reported by `benchmark` and every run. Nothing in `src/sim` changes.
   *Built 2026-12-04.* Each experiment lists its campaigns (`...Plans`, which the experiment
   itself plays from) and reads them back through `play` (`src/runner/pool.ts`): the pool
   plays every distinct plan first on `--workers` threads (default one fewer than the cores),
   and a plan nobody listed throws. `--rivals` edits the content texts before loading
   (`src/runner/rival-filter.ts`): sports, the left-out rival's fan figures and their sources,
   its championship and names; its hardcore share is added to the market's "other" share.
   Pacing (12 anchors × 3 seeds, 200 turns) took 41 s on 15 threads (about 3 minutes in one) and
   gave exactly the 2026-12-03 numbers: the win at turn 151, #1 lost before the win 16 of 36,
   levels 6 / 8 / 20 / 28 / 36. The benchmark (Portugal, 256 turns) ran 2.77 s per 100 turns,
   within the 4 s ceiling; under 15 threads a campaign runs about 9.7 s per 100 turns (shared
   cores), so every run's speed line is reported, never judged. Tests: the same two campaigns on
   one thread and two give identical results; `--rivals soccer` returns cricket's hardcore
   share in India to "other".
2. **Quarter turns** (topic 4b). `turnLengthQuarters: 1` at every tier. Numbers counted in
   turns that mean time are restated in quarters, each keeping the time it meant at the tiers
   where it bites: `win.holdTurns` 30 → `holdQuarters` 60; card `cooldownTurns` →
   `cooldownQuarters` (× 2 for cards that fire from tier 3, × 1 below; listed card by card in
   the step's report); league timers (`telegraphTurns`, `demotionTurns`, `cooldownTurns`);
   `earlyCollapseTurn`; `balanceTargets.turnsInTier` → in-game years per tier. Pacing reads
   years. `maxDecisions` stays per turn. One pacing run on soccer and cricket alone, so the
   sweep starts from a measured baseline; the GDD's campaign table restated in years and hours.
   *Built 2026-12-04.* Settings that mean time are in quarters and become turns where they are
   used (`turnsFor` in `calendar.ts`, at the current tier's turn length), so state still counts
   turns and the save format is unchanged: the bump stays in step 3. `win.holdQuarters` 60 (the
   same 15 years); `tierTrack.demotionQuarters` 8 and `cooldownQuarters` 12; card
   `cooldownQuarters`: the five longer cooldowns doubled (moving-up 16, local-airtime 24,
   crowded-sidelines 20, league-under-strain 8, rival-pushback 16: they fire all campaign, and
   about 88% of its quarters were at tiers 3–5), the five of one turn stay 1;
   `telegraphTurns` stays in turns (a warning one turn ahead). `balanceTargets.yearsInTier`
   [10, 2.5, 20, 20, 25] replaces `turnsInTier`, `earlyCollapseQuarters` 20 replaces
   `earlyCollapseTurn`, and pacing judges in-game years (turns reported alongside). Baseline
   pacing (soccer and cricket, 12 anchors × 3 seeds, up to 340 turns, 66 s on 15 threads):
   PASSED; the win in year 66.0, turn 264 (two-quarter turns: year 68, turn 151); #1 lost before
   the win 20 of 36 (was 16); levels 6 / 10 / 20 / 28 / 36 (was 6 / 8 / 20 / 28 / 36); tier
   arrivals, reported, years 6.3 / 9.5 / 20.3 / 38.4 (were 6.3 / 8 / 20.5 / 39.5: tier 3 waits on
   the doubled tier cooldown). The smoke's late-game campaign plays 350 turns. Tests that read
   two-quarter turns now read quarter turns; the turnover test plays 240 turns (60 years, 3.3 s).
3. **Data and validation** (topics 2 and 6). Six rivals in `sports.yaml` with the topic 3
   genomes and `copiesRules: false` on combat sports. Fan figures per market where casual is at
   least `rivalFans.minCasualShare` (0.01), from surveys, then `proxy:` estimates, then
   neighbors. `otherSports.residualFloorByContinent` and country floors (Australian rules,
   Gaelic games, handball, kabaddi); "other" recomputed as the old share less the six sports'
   hardcore, never below its floor, by a script (`scripts/build-rival-fans.ts`) so it can be
   rerun. Validation: every figure sourced; an estimate names an existing market or a `proxy:`
   signal; `maxSportCulture` holds. `names.yaml`: sport names, tournament names, each rival's
   voice ("the fight promoters"), two to four flavor traditions each. **Gate:**
   `docs/data/rival-fans-review.md` (the ten spot-check markets per sport, sources, reasons,
   markets near the cap); the designer approves it before any balance run uses the data.
   Save format 37.
   *Built 2026-12-04* (the review approved as drafted). The figures live in
   `docs/data/rival-fans-data.yaml`; `scripts/build-rival-fans.ts` writes them into
   `countries.yaml` and `sources.yaml` and regenerates the review, and a second run changes
   nothing. Each market keeps `otherHardcoreBefore` (the share before the split) beside
   `otherHardcoreShare`, and `residualOtherShare` (`src/content/derive.ts`), shared by the
   script, the loader and `--rivals`, gives max(before − the split rivals' hardcore,
   min(before, floor)): the floor stops the subtraction, it never adds fans. Rivals carry
   `fromOther` (the six) and `copiesRules` (false on combat sports; read by the sim in step 4).
   Floors: `otherSports.residualFloorByContinent` (about half the old defaults) and
   `otherHardcoreFloor` for Australia 0.12 (Australian rules), Ireland 0.14 (Gaelic games),
   Denmark and Iceland 0.08 and the Faroe Islands 0.06 (handball), India 0.02 (kabaddi); only
   Australia's and Ireland's bind. Coverage: basketball and combat sports in all 213 markets
   (markets without a figure copy a neighbor; a stronghold above `fillMaxCasual` 0.10 is never
   copied), American football 59, baseball 32, ice hockey 30, rugby 62; 13 markets' researched
   hardcore exceeds the old share (the research wins); the highest sport culture is New Zealand's
   0.564, none within 0.05 of 0.75. Validation: every figure sourced; an estimate is `proxy: …`
   or `modeled on <market>` (`, scaled` when the hand-written figure differs), the market real
   and, for the six, listing the sport (seven older cricket estimates name a market without
   cricket, so soccer and cricket are exempt from that half); casual at least
   `rivalFans.minCasualShare`; the stored other share equals the recompute; a country floor no
   higher than the share before; every rival has a name, a voice (`names.yaml voices`, "the
   fight promoters") and 2–4 flavor traditions; tournament names for the four with
   championships (config in step 4). The 2027 rugby World Cup runs 1 October–13 November:
   quarter 4, as designed. Save format 37 has no migration and the chain before it was
   removed with its tests (a format 36 save is refused). `--rivals` rebuilds other from
   `otherHardcoreBefore`, so `--rivals soccer,cricket` restores every market's old share
   (tested): baseline pacing reproduced step 2 exactly (year 66.0, turn 264, #1 lost before
   the win 20 of 36, levels 6 / 10 / 20 / 28 / 36; 64 s on 15 threads). The 5-campaign line
   (Albania, builder, 100 turns) plays all eight with no elimination at 2.92 s per 100 turns.
   Tests: the century hold now bounds hardcore rounding at one fan a market and casual drift at
   1% of a rival's score (measured: hardcore exact, casual drifting up to 1.7% both ways, as
   soccer's did at 0.4%); the poaching floor test checks sports present in England. The map's
   #1 sport view greys a sport with no color yet (step 5 gives the palette). The smoke passed
   once its standings step expected nine sports and its agreement and stoppage steps waited up
   to eight seasons for talks (the late-game campaign now plays seed 6, as seed 4 no longer
   wins); step 5 should space the standings chart's end labels, where the four smallest sports
   overlap.
4. **Sim** (topics 4 and 5). Championships for basketball, baseball, ice hockey (half size) and
   rugby (full size) in `rivalAI.tournaments`, with a `weight` that makes half-size editions a
   minor moment without a slot; the card is told in the player's biggest market where that sport
   has fans, or not at all. Combat sports never copies rules. Countermove and championship card
   text per sport through i18next. Tests: championship timing for the new cycles (2026 editions
   under way at the start), no rule copying from combat sports, the card's market, `--rivals`
   restoring "other".
   *Built 2026-12-04.* `rivalAI.tournaments` has six editions, each with `weight: full | half`:
   rugby full (soccer's numbers, from 2027 quarter 4, starting with cricket's), basketball half
   (2027 quarter 3), baseball and ice hockey half (2026 quarter 1, so the first quarter's step
   records both). Half halves both conversion boosts and the home lift (0.06 / 0.2 / 0.006), all
   written out in config. The cards are `offerRivalChampionshipCards`
   (`src/sim/rival-championship-cards.ts`), run before the generic cards: each edition's
   landmark is told once (two editions in one quarter both are), a full one as
   `rival-championship` in a moment slot left (none left, not told), a half one as the new
   `rival-championship-minor` (minor, `noSlot`); the market is `championshipMarket`, the player's
   biggest by fans among those where the sport has any, or no card at all. The loader requires
   exactly one `rivalTournament` card per weight. Combat sports' `copiesRules: false` skips
   rule copying in the rival's move loop (it buys its next preference instead), and an
   invariant checks such a rival's genome never changes. Rival cards speak in the rival's voice
   (`voice`, `Voice` for a sentence start, from `names.yaml voices`): countermove, reclaim and
   pushback text in the past tense or with "will", so the verb fits "the soccer establishment"
   and "the fight promoters" alike. The 5-campaign line: no elimination, combat sports copies no
   rules (one copy before), 2.60 s per 100 turns. Baseline pacing on soccer and cricket moved a
   little because the full card now takes its slot ahead of the generic cards: win year 66.0,
   turn 264, levels as before, #1 lost before the win 19 of 36 (20), p90 win turn 306 (300); the
   sweep starts from this. The deck is 63 cards, above its 40–60 target. Tests: the new cycles
   and sizes; three editions told in quarter 2 (baseball in Brazil, ice hockey in the biggest
   market with hockey fans, soccer in Brazil) and nothing twice; with no slot only the half
   ones; no fans anywhere, no card; combat sports copying no rule where a copying sport would;
   `--rivals soccer,cricket` keeping only their championships. The smoke opens a minor card from
   the history.
5. **UI** (topic 9). The rival palette (dataviz validator, the US and Canada leaders
   contrasting), a glyph per sport (the game's own SVG; the player's is its emblem) in legends,
   tables, the country card and the map; the patterns toggle hatches the "#1 sport" view. The
   legend lists only leading sports with their country counts; the standings chart draws the
   player and the top three rivals in color, the rest grey, legend toggles; escalation rings by
   level with a count for two or more; the country card lists every rival with fans there (top
   three, "+N more", the dominant rival labeled). Smoke screenshots the "#1 sport" view, the
   standings and a card with several rivals, in both layouts.
   *Built 2026-12-04.* Leaders were read from three builder campaigns (Nigeria, Portugal, the
   US; 300 turns, every 50): the US is led by American football and Canada by ice hockey until
   the player passes them; soccer neighbors every sport, rugby and combat sports rarely anything
   but soccer and the player. The palette (`--sport-<id>` in `styles.css`, order and checks in
   `src/renderer/src/sports/palette.ts`) was searched with the dataviz validator over every
   assignment of candidate hues, judged on the pairs that lead neighboring countries: player
   blue #2a6fd6, cricket green #008a17, soccer gold #f2a600, baseball red #ec4647, American
   football plum #a63d9a, ice hockey olive #8a8f00, combat sports crimson #c2185b, basketball pink
   #ee7fac, rugby brown #a0622d. In that order all nine pass every categorical check (worst
   adjacent CVD ΔE 12.3, normal-vision 19.3); every neighboring pair clears CVD ΔE 8.3; the US and
   Canada sit at 21.4; the player, soccer, cricket and basketball pass all-pairs (the chart's
   usual colored lines). The old soccer orange and cricket green failed (CVD ΔE 3.6) and lead
   neighbors in South Asia, so both moved. Aqua was left out (the ocean). The two reds (baseball,
   combat sports) never lead neighbors. Gold and pink are under 3:1 on white, so every place
   they mark names the sport. A glyph's ink is dark on gold and pink, white elsewhere (APCA).
   Glyphs are SVG paths on a 24 grid (`SPORT_GLYPHS`; the player's is its emblem's icon,
   `EMBLEM_ICONS`), drawn by `SportChip` and, on the map, as Pixi textures from the same paths
   (`src/renderer/src/map/sport-marks.ts`), shown on markets at least 1,400 px² on screen. With
   patterns on, the "#1 sport" view hatches each sport (`SPORT_HATCH`, nine distinct hatches
   tinted by the sport's color). The key (`TopSportLegend`, `leadingSports`) floats over the
   map's left edge; the footer's strength legend gives way to one line. The tooltip names the
   leader in that view. The standings chart (`StandingsChart`, layout in
   `standings/chart-layout.ts`): the player and the top three rivals by world Fandom Score in
   color with a surface halo, the rest 1.25 px grey (`--sport-rest`), end labels spread 17
   units apart (`spreadLabels`, with leader lines), a toggle legend, and a viewBox at the
   chart's measured width (300–640 px) so narrow text keeps its size; the narrow table drops the
   casual and hardcore columns. Escalation rings are drawn at a fixed size on screen, one a
   country, thin at Defending and thick at Entrenched, a count badge for two or more. The
   country card's rival list (`CountryRivals`) replaces the old pressure strip and sports list;
   the dominant rival comes from the new `CountrySnapshot.dominantRivalId` (`dominantRival`,
   so it is exactly what similarity reads); no other snapshot field was added. Tests
   (`tests/rival-ui.test.ts`): every sport has a color in the CSS in palette order, a glyph and
   a distinct hatch; the colored set; labels spread apart and kept inside the chart; the key's
   counts match the standings; the dominant rival is the one with the most hardcore fans
   (American football in the US). Smoke (`standings-smoke.ts`): the table's glyphs, four colored
   lines, no label boxes overlapping, a legend toggle, the narrow panel; the "#1 sport" view at
   home with patterns off and on; the US card's eight rivals, three then "+5 more", one dominant,
   both layouts; hovering the US names American football; the retrospective's chart has the
   same parts (`retire-smoke.ts`). The 5-campaign line: no elimination, 2.63 s per 100 turns.
6. **Bots and runner reports.** The `hard-anchor` experiment adds the five harder anchors (the
   US, Canada, Japan, the Philippines, New Zealand; 2 seeds each; at least one win across them).
   Every run prints the most countermoves bought in one country in one quarter across rivals
   (the watch for topic 8's combined defense) and the per-rival lines for all eight.
   *Built 2026-12-05.* `balanceTargets.harderAnchors`, `harderAnchorSeeds` (2) and
   `harderAnchorBot` (builder); `hard-anchor` plays them with random genomes, stopping at the
   win, after the Tuvalu bots, and reports each campaign (win turn and year, or rank, collapse,
   reached #1, peak tier) and its own criterion (at least one win), apart from Tuvalu's. Every
   run prints the combined-defense line (`combinedDefensePeak` in `src/runner/campaign.ts`,
   `CampaignResult.combinedDefense`): reclaim and timed countermoves (not rule copying) grouped
   by country and quarter, the campaign's first peak and how many rivals bought it; the median,
   p90 and highest across campaigns, where, and in how many the peak came from two or more
   rivals. The per-rival lines already covered every rival in the world. First read (340
   turns, Tuvalu 2 seeds a bot): the harder anchors won 9 of 10 (Japan and the Philippines in
   years 60–67, the US, Canada and New Zealand 73–79; the US's seed 1 held #1 without the
   win), so they are slower, not much harder; combined defense peaked at 4 countermoves in one
   country in one quarter (Canada, 4 rivals), median 3. Tuvalu: no bot won, all collapsed.
   Neither is tuned here (steps 7–8).
7. **The sweep** (topic 1). One pacing run per added sport, cumulative, in the order basketball,
   American football, baseball, ice hockey, rugby, combat sports (`--rivals`), no retuning
   between: the win in years, #1 lost before the win, collapses, levels at milestones, rival
   eliminations, the combined-defense peak. A table of the six steps.
   *Run 2026-12-05* (builder, the 12 typical anchors × 3 seeds, `--turns 340`, stopping at the
   win; 70–96 s a run on 15 threads; output in `runs/sweep/step1`–`step7`, git-ignored):

   | Rivals | Win year (turn) | Won | #1 lost before the win | Collapses | Levels at tiers 2–5 / win | Tier 2–5 years | Eliminations | Combined defense: median, max |
   |---|---|---|---|---|---|---|---|---|
   | soccer, cricket | 66.0 (264) | 36/36 | 19/36 (53%) | 0 | 6 / 10 / 20 / 28 / 36 | 6.3 / 9.5 / 20.3 / 38.4 | none | 2, 2 |
   | + basketball | 68.4 (274) | 36/36 | 22/36 (61%) | 0 | 6 / 10 / 19 / 29 / 36 | 6.3 / 9.5 / 20.3 / 38.5 | none | 2, 3 (Australia) |
   | + American football | 68.4 (274) | 36/36 | 23/36 (64%) | 0 | 7 / 10 / 19.5 / 29 / 36 | 6.3 / 9.5 / 20.3 / 38.8 | none | 2, 3 (US) |
   | + baseball | 69.1 (277) | 34/36 | 24/36 (67%) | 0 | 6 / 10 / 19 / 29 / 36 | 6.3 / 9.5 / 20.3 / 39.0 | none | 2, 4 (US) |
   | + ice hockey | 68.8 (275) | 35/36 | 29/36 (81%) | 0 | 6.5 / 10 / 19.5 / 29 / 36 | 6.3 / 9.5 / 20.3 / 38.8 | none | 2, 4 (Canada) |
   | + rugby | 68.8 (275) | 35/36 | 25/36 (69%) | 0 | 6.5 / 10 / 19.5 / 29 / 36 | 6.3 / 9.5 / 20.3 / 39.0 | none | 3, 4 (Australia) |
   | + combat sports | 68.8 (275) | 33/36 | 25/36 (69%) | 0 | 6.5 / 10 / 20 / 29 / 36 | 6.3 / 9.5 / 20.4 / 39.1 | none | 3, 4 (US) |

   Every campaign reached #1. Read against topic 8's bands: the win moved 2.8 years later
   (+4%, inside ±20%); levels stay inside `levelsAt` at every step; no rival was eliminated
   and nothing collapsed; the contest is the one miss, #1 lost before the win rising from 53%
   to 69% (band 35–65%), most with ice hockey (one step's 81% is sampling noise: rugby read
   69%), and 3 of 36 campaigns no longer win by turn 340. Combined defense never passed 4
   countermoves in one country in one quarter, so no per-country cap is needed (topic 8).
   Tier arrival is untouched by the rivals; judged against the restated budget (step 9) tier
   2 (6.3 against 7.0–13.0) and tier 4 (20.4 against 22.8–42.3) arrive early, tiers 3 and 5
   within. Hard-anchor on the two-rival world (340 turns, Tuvalu 2 seeds a bot): Tuvalu
   failed there too (every bot collapsed by turn 42), so its miss predates the new rivals;
   the harder anchors won 10/10 in years 54–78 against 9/10 in 60–79 with all eight.
8. **The retune** (topic 8) on all eight: the bands in `balanceTargets` (the win within ±20% of
   today's years; #1 lost before the win 35–65%; `levelsAt`; no rival eliminated; collapses
   near today's); `rivalAI.nearTop` and championship sizes first, pacing knobs only if pacing
   misses, never one market. `tierTurnsJudged` on, in years at `pacingTolerance`.
   *Contest retuned 2026-12-05* (builder, the 12 typical anchors × 5 seeds, 340 turns, stopping
   at the win; 60 campaigns a read, so a read's 95% range is about ±12 points). With all eight
   at `maxIntensity` 4, #1 was lost before the win in 43 of 60 (72%): a real miss. Only
   `maxIntensity` was moved (it scales every rival's defense, which is what six more rivals
   multiplied); reads at 3.5 / 3.7 / 3.75 / 3.8 / 3.9 / 4: 22% / 43% / 45% / 62% / 60% / 72%.
   The move cap (1 × intensity, rounded down) is 3 at every value read below 4, so the slope is
   budget and escalation, steep between 3.5 and 3.8. Set to 3.75: #1 lost before the win 27 of
   60 (45%), the win in year 68.1 (turn 273; two-rival baseline 66.0), 58 of 60 won, levels 6 /
   10 / 19 / 29 / 36 inside `levelsAt`, no collapses, no rival eliminated, combined defense at
   most 4. Harder anchors 9 of 10 (the US's seed 1 held #1 without the win). Championship sizes
   and the pacing knobs untouched: pacing passed. `tierTurnsJudged` stays off for now: judged,
   tier 2 (year 6.3 against 7.0–13.0) and tier 4 (19.8 against 22.8–42.3) arrive early, which
   would need the pacing knobs; GDD topic 8 turns it on at this build's last step (step 9).
9. **The deferred checks** (2.35 step 5), each reported, every miss named: the dial check
   (`--experiment dials`); forced-side fork measurement (2.34 step 1, built here, forcing the
   card's answer); tier arrival judged; the #1 contest, collapse rate, early focus pace and the
   late rewards' review. CLAUDE.md's campaign timing and rival lines updated.
   *Run 2026-12-06,* all eight rivals at `maxIntensity` 3.75 (builder, 340 turns, stopping at
   the win unless said). Every miss named:
   - *Tier arrival judged* (`tierTurnsJudged: true`; 12 typical anchors × 5 seeds): tier 2 in
     year 6.3 (allowed 7.0–13.0) **missed, early**; tier 3 9.5 (8.8–16.3) met; tier 4 19.8
     (22.8–42.3) **missed, early**; tier 5 38.8 (36.8–68.3) met; the win 68.1 (54.3–100.8) met.
     The pacing criterion now reads FAILED. Not tuned: tier arrival did not move with the
     rivals (step 7), so these misses are the growth pacing's own, a decision for the designer.
   - *The #1 contest:* 27 of 60 lost #1 before the win (45%), met.
   - *Collapse rate* (`collapse`, 12 anchors, 300 campaigns, 100 turns): 157 of 300 with two
     rivals, 160 with eight; early collapses (20 quarters) 19 and 17; no safe anchor passed in
     both. Unchanged.
   - *Early focus pace:* the second focus country at turn 26 and the third at 39 (median), the
     same as with two rivals.
   - *Late rewards:* about $0.24B into the seat league and $2.95B into other leagues a
     campaign, tradition strength 10.3, steady across the sweep.
   - *The dial check* (4 anchors × 5 splits × 2 seeds, 97 s): PASSED by its rule (Grassroots
     the clear best in 2 of 12 cells), and read plainly worse than on 2026-12-03: Grassroots
     the raw fastest in every mid cell and the late winner or tied, the early phase a five-way
     tie, and the Media-, Institutions- and Culture-heavy splits mostly never win by turn 340
     (only Sweden finished Media and Culture). A dial choice beyond Grassroots or even is still
     not shown to matter; the remedy (measuring more than speed, faster slow tracks, efficiency
     upkeep) is the designer's decision.
   - *Forced-side forks,* built here: `--experiment forks --track <id>`
     (`CampaignPlan.forkSides`, `BotOptions.forkSides`: the builder takes the named fork's
     side and chooses the rest itself; `balanceTargets.forkSides`: 1 seed, ties within 10%,
     flagged below 33% beyond noise; `judgeForkPair`). 12 typical anchors a side (culture in
     two runs of 6: one run was projected past the budget). Better pick, pairs where both sides
     reached the fork: gear cheap 8.5 / premium 3.5 of 12; where-to-play indoor halls 8.5 /
     outdoor grounds 3.5; courts-or-clubs 1.5 / 1.5 (3 reached); tv-deal free-to-air 7 / pay-TV
     5; breaks broadcast breaks 4 / uninterrupted 8; player-market draft 6.5 / open market 5.5;
     league-size expansion 6.5 / compact 5.5; style 6 / 6; culture-way 2.5 / 2.5 (5 reached).
     No side flagged. The level-12 forks coverage, ownership and reach were never reached
     before the win, so forcing cannot measure them. The builder's own valuation picks the
     weaker side of gear, where-to-play and league-size (premium gear, outdoor grounds, compact
     league), so bot-played numbers run slightly pessimistic.
   *Accepted as is (designer, 2026-12-06):* the early tiers 2 and 4, the dial check's plain
   reading, the builder's fork picks and Tuvalu's miss stand for now; the final tuning waits
   for more manual playthrough data.

### 2.37 The Remaining Build Order (decided 2026-12-06)

The order for everything left in the game's systems after 2.36, ranked by what changes play most,
what depends on what, and what would be wasted if built early. Each item gets its own build plan
(2.38 on) when it starts; items that need design get a design session first, recorded in the GDD.
Phase 2's scenarios and challenges, shareable moments and player readiness (onboarding,
controller, Steam, localization, sound) are outside this order.

1. **The rivals compete** (GDD v1.46 stages a and b; design session first). Rival-to-rival pulls
   and countermoves, and one fan model for every sport calibrated to the real 2026 world, so
   sports grow beyond their home markets; designed together with the #1 hold contest. First
   because the world stands still until the player arrives and #1 is never lost once taken
   (bumblewin209), and because it moves balance everywhere: what is tuned or rated on balance
   comes after it.
2. **Map lenses** (built 2026-12-28, 2.39)**:** league health, finances, spread channels and affinity (fandom, rival signals
   and the #1 sport view exist). Mostly UI with little balance risk; it makes manual playthroughs
   readable and gives item 1 a place to show. May be built while item 1 is being designed.
3. **Broader negative events and personal stories,** tier-weighted. Mid-game tension is thin;
   rivals fighting each other (item 1) give the cards new facts to tell. Designed
   2026-12-28 (GDD v1.49), build plan 2.40; built 2026-12-29.
4. **Rival leagues, rival stars and culture** (GDD v1.46 stage c). Leagues on the simple league
   model on top of item 1's fan model; invented stars on the standouts model with an MVP at each
   rival championship, traditions born from rival facts, an Almanac Rival sports wing, the
   country card and a few capped toasts, no crossovers. *Designed 2026-12-29 (GDD v1.50):*
   topic 1 decided (costs follow income slowly, the player's demotion rule, cornered then
   beaten, one tier down after a collapse; GDD Rival AI) and topic 2 (reasons on the country
   card, a Rivals view on the Leagues tab, a sport menu on the health lens, capped toasts) and topic 3 (28 rival stars, MVPs from the
   champion country, a Player of the Year per sport, legends at 10 honor points) and topic 4 (traditions from three
   moments, lost when their home breaks, an Almanac wing). Build plan 2.41.
5. **The sheltering effect** (GDD v1.46): small, and only if measuring items 1–4 asks for it.
6. **The animated turn recap and story pickups on the map.** Feedback is worth most once the
   world moves (items 1–4). Includes marking countries whose leading sport changed (GDD v1.47
   topic 5). *Designed 2026-12-29 (GDD v1.51)* in three topics, with a
   redesign of the event windows. Build plan 2.42, built 2026-12-30.
7. **Deeper player tiers, transfers and contracts** beyond the flagship's leading players, with
   awards raising a player's pull toward the flagship.
8. **The Almanac's all-time leaderboards, heatmap timelapse and history charts,** richer for the
   history items 1–7 create.
9. **A content depth pass:** more cards across families and weights where the runner's event
   lines show thin coverage, "How much?" spend levels on more cards, more traditions, names and
   headline variants, films and books as culture flavor. After the systems are in, so content is
   written for their final facts; before the final tuning, since content moves balance.
10. **The final tuning,** from manual playthrough data and the runner, against the bands in
    `balanceTargets`, including the misses accepted on 2026-12-06 (2.36 step 9: tiers 2 and 4
    early, the dial check, the builder's fork picks, Tuvalu) and the watch items (a late money
    sink, which also decides whether a reversal's money answer is a real choice, the Semi-Pro deal slate, rule proposals never accepted, and whether spread levels and
    broadcasts still do anything once countries reach the exposure cap: 211 of 213 by turn 120 in
    one builder campaign, 2026-12-28, effect not measured).
11. **Country difficulty, recommended starts and difficulty presets.** Ratings hold only once
    balance has settled (item 10).
12. **A UI pass,** last: every screen reviewed for consistency with the visual direction
    (`docs/world-map/README.md`), information hierarchy, small-window layouts and the smoke
    screenshots, once no system will add another panel. Includes the news page as a stylized
    sports-news site (the designer's idea, tabled 2026-12-29, GDD v1.51).

### 2.38 Build Plan: The Rivals Compete (GDD v1.47)

Item 1 of 2.37: GDD v1.46 stages (a) and (b), designed together 2026-12-06 (five topics). What
each topic means for the build, then the steps:

- *Topic 1, one fan model (2026-12-06):* rivals move from the home-level drift in
  `quarter.ts` to the player's conversion, spread and turnover code, one path for every
  sport. A per-country, per-sport correction is derived at load (`src/content` or a pure
  sim step at campaign creation) so the real 2026 world is a resting point; a sourced trends
  table in content (each sport by region, `sources.yaml` entries) moves it. Rival spread
  channels read the rival's own fans (proximity, language, media reach by fan base × wealth).
  Every sport draws from "other sports". A no-player drift check (`none` bot) gates every
  balance run; tuning only on the rivals' side.
- *Topic 2, rival-to-rival competition (2026-12-06):* `poachingRates` (`poaching.ts`)
  becomes symmetric over all modeled sports, the floor for all. Fronts (`GameState.rivals`
  defense) gain a target sport: pressure per (rival, country, gaining sport), near-top
  intensity only on player fronts; reclaim, media blitz and youth programs take a target;
  lockout and broadcast deal stay player-only. `rivalAI.preference` becomes per sport
  (config, with reasons). Rule copying unchanged in source, guardrails from topic 3.
- *Topic 3, calibration (2026-12-06):* `ruleToCopy` reads per-sport locked axes, a one-step
  limit (ordered axes) and a two-axis cap (config `rivalAI.ruleCopying`, content validation).
  The correction is solved at campaign creation from the real shares (pure, deterministic,
  never saved: derived from content). Trends: `docs/data/sport-trends-data.yaml` → a build
  script → content (`trends` in `sports.yaml` or its own file) with `sources.yaml` entries
  and a review file the designer approves first. `--experiment drift` (`none` bot) with
  bands in `balanceTargets.drift`; CLAUDE.md gains the gate.
- *Topic 4, the contest (2026-12-06):* `defenseIntensity` unchanged (best rival by world
  Fandom Score). The retune after the build touches only `nearTop` and championship sizes,
  against the bands in `balanceTargets` (the win's year band re-centred on 68). The runner adds
  #1 lost after the win and the post-win hold, reported only.
- *Topic 5, on screen (2026-12-06):* rival toasts (`rival-new-leader`, `rival-breaks-in`,
  minor, no slot, a yearly cap, the player's markets only, rival voice); `contesting` on
  `CountrySnapshot` rivals; five-year direction in `standings.ts` (from `yearly`) and per
  rival per country; a wire toast and a chart mark when world ranks swap. Map leader-change
  marks go to 2.37 item 6.

Steps, each measured before the next:
1. **The trends data** (topic 3.3): researched into `docs/data/sport-trends-data.yaml` (each
   sport by region: annual rate, source, the year read), a build script that writes content and
   `sources.yaml` entries, and `docs/data/sport-trends-review.md` for the designer to approve
   before any balance run uses it. Nothing in the sim yet.
   *Built 2026-12-06.* Regions: the six continents of `countries.yaml`, plus a country override
   only where a source supports a distinct figure (decided 2026-12-06). 73 rows (48 continent
   rows, 25 overrides): 17 survey, 12 proxy, none modeled, 44 at 0 with no evidence. The designer
   approved the review with every open call as recommended (India's soccer +3% kept, the damping
   kept, the US near the cap measured in step 4, the zeros accepted). `scripts/build-sport-trends.ts`
   writes each rival's `trends` (`continents`, `countries`) into `sports.yaml` and a source per
   rate into `sources.yaml` `trends`, and regenerates the review; a second run changes nothing
   (`tests/sport-trends.test.ts`). Config `trends` bounds the rates (−3% to +5%); content
   validation requires a source per rate ("survey: ", "proxy: ", "modeled on <region>", or "no
   evidence of change" for 0 only), real override countries and rates in bounds; `--rivals`
   drops a left-out rival's trend sources. The half-life goes to config in step 4, when the sim
   first reads the trends.
2. **One fan model and the correction** (topic 1): rivals and "other" move onto the player's
   conversion, spread and turnover path; every sport draws from "other"; the per-country
   correction solved at creation. Proof: with no player and no trends, nothing moves (a test,
   a few countries, a few turns); the `drift` experiment built and reporting.
   *Built 2026-12-06.* `src/sim/fan-model.ts`: rivals convert, churn and spread on the player's
   base rates (`dynamics.rival`, `turnover.rivalReplacement` and the countermoves' `homeLift`
   removed), with their own genome fit, similarity to the strongest other sport, and exposure
   from their own fans (media reach weighted by the source market's wealth,
   `wealthLevels.levels[].mediaWeight`). `fanCorrection` solves, once per world and never saved,
   each rival's casual and hardcore multipliers per country at the real 2026 shares with no
   player; "other sports" is pulled by every modeled sport and recruits from people with no
   hardcore sport at its 2026 poaching loss, its casual fans starting where that settles. New
   ground was first decided as the continent median; measured, it grew baseball +407% in a
   decade, so it was revised the same day to no entry (correction 0) until a bounded spread
   mechanism is designed after step 4 (GDD topic 3). Proof: `tests/fan-model.test.ts` (five
   countries, eight quarters, no noise) and the century test in `tests/rivals.test.ts` (with
   noise: every rival within 0.9%). `--experiment drift` plays with no player at all
   (`CampaignPlan.noPlayer`: an inert player still spreads from its founding fans and slot,
   about 5 billion fans in 85 years) and passes: every sport within 9% of the start over 80
   years (rugby +8.6% the most, from its championships), 1% leader changes, peak hardcore 0.59
   against the 0.75 ceiling, no elimination (`balanceTargets.drift`). Measured cost: the pacing
   experiment's builder reached #1 in 0/36 campaigns (rivals now recover on their own and
   countermove boosts are no longer capped at a home level), with tiers 2 and 4 early; the
   contest is retuned in step 6. Speed: 1.82 s per 100 turns (the benchmark).
3. **Rival against rival** (topic 2, 3.0): symmetric poaching with the floor for all, fronts
   with a target sport, countermove targets, per-sport preference orders with reasons, rule
   copying guardrails. Measured: `drift` with competition alone.
   *Built 2026-12-06.* `poachingRates` is one rule for every pair of modeled sports (a rival's
   front against the puller resists it; "other" never pulls); the correction is solved with it.
   Rivals' fronts against rivals are `CountryState.contests` (sparse, save format 38 with a
   migration from 37). The decided pressure rule (smoothed gains) let noise start fights (204
   escalations and 39 countermoves in 20 years with no championship, chaining), so the designer
   chose ground taken the same day: the target's hardcore above its 2026 level ÷ that level (or
   2% of the population if larger), on `rivalAI.contest.thresholds` (+10/+20/+40%) ÷ market
   value. Against a rival: reclaim (Entrenched, the incumbent, no near-#1 gate), media blitz and
   youth programs (`ActiveCountermove.targetId`); fronts against the player first at a level;
   their own landmark kinds. `rivalAI.preference` holds each rival's order with its reason (hand
   calls: soccer, baseball, ice hockey and rugby lead with youth programs; cricket and American
   football with broadcast deals; basketball and combat sports with media blitz). Rule copying
   guardrails (`ruleGuard`): soccer, cricket and baseball keep their structure, one step from the
   real rule, two traits changed at most, checked by an invariant. Tests: `tests/rival-contests.test.ts`
   and the poaching tests. Measured (`drift`, 3 seeds × 340 turns, competition alone, trends
   off): every sport holds for about 50 years, then fights chain from championship ground;
   FAILED on basketball +25.3% (band ±25%) and the ceiling (Puerto Rico 0.906 against 0.75); 4%
   leader changes, no elimination; about 460 escalations and 240 countermoves (media
   blitz 93, reclaim 84, youth programs 59) a campaign. Tuned in step 4 on the rivals' side (the
   countermove sizes, youth programs ×11, drive the runaways). Speed 2.13 s per 100 turns; the
   120-year save 4.9 MB.
4. **Trends on** (topic 3): the approved trends into content, fading by half-life; `drift`
   must pass its bands (world ±25% of the projection, ≤10% leader changes, the ceiling, no
   elimination), tuned on the rivals' side only.
   *Built 2026-12-06.* The sim reads `sports.yaml` `trends` (`trendRate`: country override, else
   continent) with `trends.halfLifeYears` 25 in config (`trendMultiplier`, the review's formula).
   The resting point follows the projection: `fanCorrection(world, years)` is solved each
   in-game year at the projected shares (`startingFans(..., years)`, rivals' hardcore fitted to
   what "other" leaves). The drift check judges each sport against the projection. With the trends
   in, rivals fell into two-way arms races (soccer's US trend read as ground taken, each
   countermove gave the other side ground; US soccer 43% → 86% in ten years; the ceiling failed at
   Australia 0.934). Measured: countermoves against rivals at a quarter size alone failed (US
   0.803); ground measured from the projection alone failed (0.871); a rival pressing only while
   below its own 2026 level failed at full size (Canada 0.833). The designer chose the losing rule
   with quarter size (`rivalAI.contest.effect` 0.25, rivals' side only; the contest with the
   player untouched). `drift` (3 seeds × 340 turns) PASSED: every sport within 14% of its
   projection (baseball −13% the furthest, soccer −6%), 5% leader changes (the Baltics, Greece,
   Serbia, Slovenia, Japan, South Korea, Australia), ceiling 0.706 (Australia), no elimination;
   about 110 escalations and 47 countermoves between rivals a campaign. Tests: the resting point
   follows the projection (`tests/fan-model.test.ts`); rest tests run with `noTrends`. Speed 2.00
   s per 100 turns.
5. **On screen** (topic 5): toasts, card lines, standings direction and marks; smoke
   screenshots of the card and the standings.
   *Built 2026-12-07.* `src/sim/rival-news.ts` reads, at each year's end in `stepQuarter`, the
   year's fans against the last yearly record: `rivalLeads` (a rival becomes a country's #1,
   `fromId` the old leader), `rivalBreaksIn` (hardcore reaches `rivalAI.meaningfulHardcoreShare`
   for the first time where the rival began below it) and `sportPassed` (world Fandom Score, the
   player included), recorded for every country. Measured before choosing the cap (three
   60-year campaigns): about one leader change a year, with close races (Wales, Latvia, Jamaica)
   flipping, a break-in every three years, a pass every six. `src/sim/rival-news-cards.ts`
   tells them as the minor no-slot cards `sport-passed` (the wire, the player's biggest market),
   `rival-new-leader` and `rival-breaks-in` (the player's markets: the card's `minFans`), picked
   by id (`RIVAL_NEWS_CARDS`, trigger `rivalNews`), at most `events.settings.rivalNews.perYear`
   (2) a year, passes first, the new-leader card on a 40-quarter country cooldown; event facts
   `rivalNews` (`sportId`, `otherId`). Direction is measured from the yearly records over config
   `standings.directionYears` (5), steady within `steadyShare` (2%): `SportStanding.change` and
   `direction`, `countryDirections` on `CountrySnapshot.sports`; `RivalDefenseSnapshot.contesting`
   lists escalated contest targets; `StandingsSnapshot.passes` comes from the landmarks and is
   drawn as dated marks on the chart. No save format change. Tests: `tests/rival-news.test.ts`.
   Smoke step `src/main/rival-news-smoke.ts` (late-game save, after the spend step); the full
   smoke waits on step 6, since its late-game campaign needs a win; the step was run alone on a
   350-turn save without one and passed. Speed 2.09 s per 100 turns.
6. **The contest retune** (topic 4): pacing on all eight with the new world, `nearTop` and
   championship sizes only, against the same bands; post-win losses reported. Save format 38
   (new front and correction-free state): migrate or refuse, the designer's call, as 37 was.
   CLAUDE.md's rival lines and the drift gate updated.
   *Built 2026-12-18.* Measured first (four typical anchors, builder, 340 turns): the player's
   Fandom Score reached only 0.81–0.93 of soccer's by year 80, and the knobs allowed could not
   close it: with `maxIntensity` 1 and with every championship at zero as well, no campaign
   reached #1. Before step 2 the player was as strong (about 10% slower) but soccer stayed near
   1.86 billion; now it grew to 2.5 billion while the player rose. The cause is the defensive
   countermoves: on the shared fan model, without the old cap at a home level, media blitz
   (casual conversion × 5) and youth programs (hardcore × 11) win real, lasting ground. With both
   boosts at zero the builder won in years 62–70; at a quarter it stalled under #1; at a tenth it
   won in years 72–81. The designer added their sizes to the contest's knobs (GDD v1.47 topic
   4.3, revised 2026-12-18): media blitz 4 → 0.4, youth programs 10 → 1. Then `nearTop`: with
   `peakRatio` 1.05 only 14% lost #1 before the win and `maxIntensity` 4.5 moved it to 17%
   (reclaim, bought only at the ramp's peak, was never bought); `peakRatio` read at 1.0 /
   1.005 / 1.01 / 1.02 gave 53% / 42% / 33% / 22%. Set to 1.005 (`maxIntensity` 3.75 kept).
   Pacing (12 typical anchors × 5 seeds, 340 turns): #1 lost before the win in 25 of 60 (42%,
   band 35–65%), the win in year 70.4 (band 54–82 around 68), levels inside `levelsAt` at every
   milestone and at the win, no rival eliminated, combined defense at most 4; 46 of 60 won by
   turn 340 (58 of 60 before step 2: a lost #1 is harder to win back with reclaim in play).
   Tiers 2 and 4 still arrive early (years 6.3 and 19.6), as before step 2; not tuned. The
   drift check reran and passes (every sport within 14% of its projection, baseball −13% the
   furthest; leader changes 5%; ceiling 0.686 in Australia; no elimination). The runner now
   reports after the win (`firstLossAfterWin`, `afterWinTurns`, `afterWinTopShare`, an
   "After the win" line and CSV columns): 15 builder campaigns from Sweden played to turn 400
   never lost #1 after the win (100% of later turns at #1). Save format 38: the designer kept the
   migration from 37 as built in step 3. The full smoke, which waited on a win, first failed its
   save round-trip: a step 5 rival news record was written with its keys in another order than
   a loaded save writes them; `eventRecordSchema` now lists `rivalNews` after `stoppage`, as
   the card writes it, with a test (`tests/rival-news.test.ts`), and the full smoke passed.

### 2.39 Build Plan: The Map Lenses (GDD v1.48)

Designed and built 2026-12-28, one lens at a time from interactive mockups (GDD "Map lenses", topics
1–4). No rule or balance number changed: the simulation only records and reports more.

1. **The menu, the key and the bar.** "Map shows" in the bottom bar replaces the #1 sport checkbox.
   `src/renderer/src/lens/lens.ts` is the pure part (`lensView`: fills, counts, badges, rings and
   the named list); `LensKey` is the key on the right and, with a country card open, the slim bar
   above it; `LensFacts` is the hover and the card's section. `WorldMap` draws the view.
2. **League health.** `LeagueState.lastHardcoreRate` keeps the rate the health check judged (joined
   save format 38 with a null default). `leagueTrouble` gives the reason and Watch
   (`leagues.health.watchShare`). A Healthy league's money is read from today's profit, so Watch and
   the Finances lens agree; a troubled league's from the evaluation it was judged on.
3. **Finances.** `LeagueSnapshot.fund` (dues and levy).
4. **Spread.** `spreadSnapshots` shares each route's exposure out among its links, giving the five
   strongest sources and targets; `src/renderer/src/map/routes.ts` draws them.
5. **Affinity.** `fitReasons` gives each rule's part of the affinity lever.

Band limits, list lengths and the discovery share are in `content/map.yaml` `lenses`. The colors are
`--lens-*` in `styles.css`, checked with the dataviz validator. Tests: `tests/lens.test.ts`; smoke:
`src/main/lens-smoke.ts` on the late-game campaign at turn 40 (`mid-game.sfsave`) and at its end.

### 2.40 Build Plan: Reversals and Personal Stories (GDD v1.49)

Designed 2026-12-28 in three topics from interactive mockups (GDD "Reversals: when the world pushes
back", "Personal stories", "Fan stories"). Steps 1–2 built 2026-12-28, steps 3–8 built 2026-12-29. Sizes below are
starting points for tuning; every one is config.

What the code says, and why it matters:

- **A rival's surge alone would take almost nothing.** Casual fans are not exclusive, and the
  player's own conversion runs in every exposed country. A reversal therefore does two things in its
  countries: it lifts the rival's conversion (as a championship does, `rivalConversionBoosts`) and
  it loosens the player's own hold (lower conversion, higher casual churn, more hardcore turnover).
- **Rivals' triumphs can use real dates.** Championships already run on their real cycles
  (`tournaments.ts`), but nobody wins them. A host and a winner are drawn on the reversals' own
  random stream, so the rest of the world's random sequence does not move.
- **The late game is already contested.** The win contest was retuned on 2026-12-18 and is steep. Up
  to three reversals near #1 will lower it further, so it is measured with them on.

Steps:

1. **The engine.** `src/sim/reversals.ts` and `GameState.reversals`: cause, rival, starting country,
   neighbors, strength over time (build, peak, fade), its own random stream. Applied in
   `stepQuarter`. Spreads along land borders and shared languages. Proved by forcing one in a test
   campaign and comparing it with the same campaign without it: about a quarter of the region's
   fans lost by year nine or so.
   **Built 2026-12-28.** Config `reversals`: strength builds 4 years, holds 4, fades 4. At full
   strength the rival converts faster (casual +30%, hardcore +60%) and the player's hold loosens
   (casual conversion −30%, casual churn +50%, hardcore conversion −50%, turnover +150%). From
   year 2 to year 6 each neighbor rolls each quarter (15% × its link), up to 6 are reached, and
   strength there is at most 70% of the starting country's.
   - *Neighbors include short sea crossings.* Land borders and shared languages alone would keep
     a Japanese reversal in Japan: it has no land border and no other country has Japanese as its
     first language. The spread model's sea links count too (`spread.links.sea`, 0 switches them
     off). Only first languages count: English is a second language nearly everywhere.
   - *A neighbor needs player fans*, and for a rival's reversal that sport followed by 5% of its
     people.
   - *Measured* (builder, Nigeria, seed 4, preset 0, started on turn 100; the player's fans
     against the same campaign without it). Baseball from Japan reached Guam, Chinese Taipei and
     South Korea; China, Russia and North Korea have no baseball fans. The region was 10% down in
     year 4, 25.6% in year 9, 17% in year 12, 9% in year 15 and 2% in year 25. Japan alone was
     31% down, its neighbors 16–17%. Soccer from Germany, same sizes: England, Poland, Belgium,
     Czechia, Denmark and Luxembourg, 26.4% down in year 9 and the same recovery. One seed each.
   - *Not seen yet:* no league dropped a tier in either region. Poland's missed a promotion it
     had without the reversal. The player lost a place in Czechia and England, and later briefly in
     Japan, South Korea and Chinese Taipei.
   - `--experiment reversal --reversal japan:baseball:100` replays the comparison
     (`src/runner/reversal.ts`). With none running a campaign is identical to one played before
     (state hashes at turns 50, 100 and 150).
   - *Decided 2026-12-28:* sea crossings and the cap of six neighbors stay, and an ignored reversal
     should be able to drop a league a tier. Neither forced region did, so step 5 checks the sizes.
2. **When and what.** The chance rises with each quiet year, from 2040; one at a time, up to three
   near #1. Only where it matters (the region holds a real share of the player's fans) and only from
   true facts: a baseball star needs a country with baseball. First causes, eight: generational star,
   home championship win, underdog run, hit series; street version, their parents' sport, ignored
   small countries; schools choosing another sport.
   **Built 2026-12-28** (`src/sim/reversal-starts.ts`, config `reversals.start`, `facts` and
   `championships`). From 2040 each quarter with a place free rolls at 15% a year for each quiet
   year since the last start or end. One runs at a time, two from 60% of the best rival's Fandom
   Score, three from 85%. The group is drawn first (triumph 3, own success 2, wider world 1), then a
   cause that is true somewhere, then the place by the player's fans at stake.
   - *Where it matters:* the region holds 1.5% of the player's fans, the starting country 10% of its
     own people and 15% of the fans at stake (measured first without this: Macau and Bhutan started
     reversals on their neighbors' fans). Small countries never hold much together, so theirs needs
     0.5%. The same cause waits 8 years, the same starting country 20.
   - *Facts:* a star or schools need the sport followed by 20% of the people; a hit series 10% and a
     big media market; a street version many fans, few of them hardcore; the parents' sport a league
     20 years old; ignored small countries a league with no focus slot and no seat (20 million people
     at most); schools a league with no youth program.
   - *Championships:* from 2040 each rival edition draws a host and two finalists from its 16
     strongest countries, kept in `GameState.reversals.championships`. Earlier editions are left
     alone, since real hosts are known.
   - *Measured* (builder, 12 typical anchors × 3 seeds, 340 turns, nobody answering): median 10
     reversals a campaign, the first in 2043; 48% rivals' triumphs, 39% own success, 13% wider world;
     all eight causes; at most three at once. A market of a million fans or more fell 10% in 61% of
     five-year stretches, against 1% without reversals.
   - **The win suffers until answers exist:** 11 of 36 campaigns won by turn 340, against 26 with
     `--no-reversals`; #1 was lost before the win in 27 of the 35 that reached it (77%), against
     19 of 36 (53%). Step 5 tunes this with answers in; do not tune the contest before.
   - Until step 3 nothing on screen explains a reversal: the player only sees fans fall.
3. **Answers and what they leave.** The start and the turning point as decisions, the spread and the
   end as news. A focus answer holds the slot for its term, the flagship answer uses the opening
   month, the money answer is paid by the fund. A rivalry shelters hardcore fans; a scar keeps some
   with the rival. Bots answer by weights, so campaigns show whether any answer is always best.
   **Built 2026-12-29** (`src/sim/reversal-answers.ts`, `src/sim/reversal-cards.ts`, config
   `reversals.answers`, `risk` and `marks`; cards in `events.yaml`). The designer picked the pairing
   for each cause, money saving less, the same answers late at double the cost, and greyed-out
   answers with the reason (GDD v1.49).
   - *How it works:* an answer takes a share off the reversal's strength everywhere it runs:
     attention 75% early and 55% late, money 50% and 30%. Answered early it leaves a rivalry (rivals
     pull 25% fewer of the player's hardcore fans there); let run, or pulled out of, a scar (a tenth
     of its strength for good); late, nothing.
   - *Changed while building:* the money answer costs 4 quarters of the fund's income, not of the
     league's running cost: running costs level off while the fund's income grows, so it cost 0.6% of
     the fund. Rule answers have fallback rules, because the default sport already sits at the end
     of every rule first asked for.
   - *Measured, one reversal at a time* (builder, Nigeria, seed 4, turn 100), the share of the loss
     left in the worst year: attention early 20–32%, late 26–57%; money early 51%, late 73%.
   - *Measured* (builder, 12 typical anchors × 3 seeds, 340 turns): 25 of 36 campaigns won by turn
     340 (11 with nobody answering, 26 without reversals); #1 lost before the win in 18 of 36 (50%).
   - **For step 5:** the builder answered all 333 reversals at once, so a real market fell 10% in
     only 4% of five-year stretches (61% with nobody answering). Answering is too cheap to refuse.
     It picked focus 212 times (almost always where offered), the flagship 60, a star 59, money 2 and
     a rule never: late in a campaign a focus slot does little, and a rule's backlash can cost more
     fans than the reversal (in the smoke's save, 160M against 160M–260M at risk).
   - Pulling out at the turning point was nearly never worth it: the terms last 4 years at most, so
     by then little was left to give back. **Decided and built 2026-12-29 (with step 4):** keeping an
     answer going costs the same again (effect `reversalRenew`, at the first price, still "early"
     for what it saves and leaves); pulling out is free and the default (`pullOut`), since a default
     never spends anything.
4. **On screen.** The cards, the range of fans at risk, the countries marked on the map, and the
   strip above it (provisional until the UI pass). A smoke step and screenshots.
   **Built 2026-12-29** (`src/sim/reversal-snapshot.ts`, `src/renderer/src/reversals/`, the marks in
   `map/WorldMap.tsx`). A solid outline and a large falling mark where one started, dashed and small
   where it has spread, on every map view; a strip line gives the cause, how far it has gone, the
   range at risk (narrowing each quarter to the turning point) and the answer; the country card
   names the reversal, rivalry or scar there.
   - *Measured with the keep-going cost in* (builder, 12 typical anchors × 3 seeds, 340 turns): 25 of
     36 won by turn 340; #1 lost before the win in 17 of 36 (47%); a real market fell 10% in 1% of
     five-year stretches. Bots kept all 309 answers going, so **the renewed cost does not bite
     yet**: step 5 has to make attention scarcer or dearer. Focus 206, a star 68, the flagship 54,
     money and a rule never, let run 2.
5. **Tuning, first pass.** Builder campaigns: how many countries lose ground in each five years, how
   many reversals, what answering saves, then the win year and the #1 contest.
   **Built 2026-12-29.** The designer chose scarcer attention over weaker answers. Config
   `reversals.answers.attentionAtOnce` (1): focus, flagship, star and rule answers together can be in
   force on one reversal at a time (blocker `attentionBusy`); money is not limited. The strip also
   folds into one bar from two reversals up.
   - *Measured* (builder, 12 typical anchors × 3 seeds, 340 turns each):

     | | won by 340 | #1 lost before the win | stretches with a market 10% down | let run |
     |---|---|---|---|---|
     | step 4 (no limit) | 25 | 47% | 1% | 2 of 330 |
     | one reversal per kind of attention | 23 | 47% | 8% | 8 of 337 |
     | two reversals in all | 25 | 50% | 10% | 17 of 341 |
     | **one reversal in all (kept)** | 23 | 58% | 24% | 59 of 351 |

     The win's median is in-game year 72.5 (target 77.5, allowed 54–101). Answers: money 35%, focus
     32%, let run 17%, a star 9%, the flagship 8%.
   - *Open for step 8:* a rule is never chosen (its backlash costs too much), and "most stretches lose
     ground" is not met at 24%. Pushing further would take the contest past its 65% limit.
6. **Personal stories.** `src/sim/life-stories.ts`: up to two running, started from recorded facts.
   First three kinds: a director let go when the focus moves, a player who became a star late, the
   founder's heir. The return can start, worsen or soften a reversal. "The story so far" and the
   Almanac's Lives page. The heir's story ends the family being flavor only (GDD v1.40).
   **Built 2026-12-29.** `life-stories.ts` (state and readers) and `story-turns.ts` (starts, returns,
   ends, cards); numbers in config `lifeStories`. From 2036, at most two at once. What each choice does:

   | | keep them close | let them go (free, the default) |
   |---|---|---|
   | a director let go | a salary from their old league until the story ends; that rival's campaigns and surges there at half strength for ten years | starts a surge there with its own card, or strengthens one already running |
   | a star made late | the backing price and a backing slot; better young players from there for ten years | that rival's campaigns and surges there half as strong again for ten years |
   | the head's child | 5% of a season's gate; more casual fans at home for ten years, and they lead the family next | starts or strengthens a surge at home, and they never lead it |

   - *Changed while building:* the design said a return changes the rival's *next* push there. In the
     trial campaigns that next push almost never came in that exact country, so it is every campaign
     and surge there for ten years (`rivalPush`).
   - *Stories stay out of the reversals' draw:* one they start (cause `one-of-yours`) takes no place
     and does not restart the quiet years.
   - *Measured* (builder, 12 typical anchors × 3 seeds, 340 turns each):

     | | won by 340 | win, in-game year | #1 lost before the win | stretches with a market 10% down |
     |---|---|---|---|---|
     | step 5 | 23 | 72.5 | 58% | 24% |
     | step 6 | 22 | 71.9 | 50% | 26% |

     239 stories, a median of 7 a campaign, a card about every 3 years.
   - *Open for step 8:* the builder kept the person close in 219 of 239, so keeping may be too cheap;
     the harmful returns are seldom seen (7 surges started, 11 strengthened).
7. **Fan stories.** A mockup first. Then invented fans whose words are chosen by their market's state,
   read-only: no rule reads them.
   **Built 2026-12-29.** `src/sim/fan-voices.ts`, config `fanVoices`, words in `stands` in the
   locale file (12 jobs × 6 moods × 2 lines). Mockup picks: a for all four, with small countries
   left out (GDD). Two builder campaigns of 340 turns: about 55 regulars from the 2040s, about 70
   bubbles a campaign, and from 2066 about a third of readings neglected, a fifth to a third #1, a fifth
   challenged. A test plays the same campaign with and without them and gets the same state.
8. **More causes and the final pass.** The remaining eight causes, a second tuning run with stories
   on, documents and dashboard.
   **Built 2026-12-29.** Eight causes, each with its card, its fact (config `reversals.facts`,
   `causeHolds`) and, where it offers one, its rule wants:
   - rivals' triumphs: hosting (without winning; a host who won has its own card), a short new format
     (the rival's game is not short already), two rivals sharing one season (both followed by 20%,
     not fighting each other there; told about the bigger);
   - own success: one club always winning (3 of the flagship's last 5 titles; told abroad), too many
     matches (34 a club, in countries with an Elite league);
   - the wider world: hot summers (a sport played on grass or in the street, tropical or arid
     countries), no space to play (not a small or street game, 80% urban), a revived folk game
     ("other sports" followed by 5%). Heat and lack of space spread only where they are true.
   - *Tuning* (builder, 12 typical anchors × 3 seeds, 340 turns, one run each):

     | | Won | Win year | #1 lost before the win | Stretches with a big market 10% down | Reversals | Directors kept / let go |
     |---|---|---|---|---|---|---|
     | step 7 | 22 of 36 | 71.9 | 50% | 26% | 353 | 144 / 7 |
     | eight new causes, keeping someone costs 3× | 23 | 73 | 56% | 25% | 349 | 138 / 10 |
     | final settings | 23 | 73 | 58% | 36% | 463 | 93 / 52 |
     | even more reversals (not kept) | 21 | 72 | 58% | 36% | 510 | 102 / 42 |

     Final settings: 30% a year for each quiet year (was 15%), two at once from 40% of the best
     rival's Fandom Score (was 60%), three from 70% (was 85%); a director kept on costs five
     salaries (was one), the heir's opening day 15% of a season's gate (was 5%).
   - *Acceptance:* the win and the contest stay in their bands; no answer is almost always chosen
     (money 34%, let run 27%, focus 24%, flagship 10%, a star 5%). **Not met:** 36% of five-year
     stretches lose ground, not most; with nobody answering it was 61% (step 2), and starting more
     reversals does not raise it. The size of an unanswered one was not measured again: its numbers
     have not changed since step 1.
   - **The rule answer stays as it is** (decided 2026-12-29: with the rules as they are now, changing
     one is not meant to be a better answer). It is chosen once in 463. Its usual purist backlash falls on every
     country while the reversal is one region: late in a campaign the card offers to win back about
     half of 140–230 million fans for about 150 million hardcore fans turned casual. A backlash of a
     fifth was tried and still lost to a focus slot. The bot does not count the new rule's own fit.

Old saves: reversals and stories start empty, so a format 38 save still loads.

Accepted when, in builder campaigns: from 2040 on most five-year stretches have a region losing
ground; an unanswered reversal costs about a quarter of its region and an answered one much less; no
answer is chosen almost always; the win and the contest stay in `balanceTargets`' bands.

### 2.41 Build Plan: Rival Leagues, Stars and Culture (GDD v1.50)

Designed 2026-12-29; all six steps built 2026-12-29. Six steps; the game stays playable after each. Every number is
config. Each step adds its runner line, tests and dashboard entry; screens get a smoke step.

1. **Rival leagues, no effect yet.** `src/sim/rival-leagues.ts`: a league per country and rival
   where its hardcore fans meet the player's tier thresholds and ceilings, from 2026. Income by
   the player's revenue formula at a media multiplier of 1; costs that follow income (margin,
   years to rise and to fall, reserve); health once a turn on the player's rungs; collapse (one
   tier down, costs it can pay), climbing back. Landmarks for trouble, collapse and return.
   Starts at rest with every league Healthy; no randomness. An older save starts its leagues
   Healthy at its current fans.
   *Check:* the step 1 numbers against the reading made before the build (14 to 49 collapses of
   Professional and Elite leagues in 85 years), the no-player drift run (what trends alone
   break), and speed against `balanceTargets.secondsPer100Turns`: about 890 leagues each turn.
   **Built 2026-12-29.** Money runs at one scale at every tier (what the fans would pay an Elite
   league), so a change of tier never moves income; health improves a rung after a year of better
   money, and a league climbs a tier after ten Healthy years when its fans qualify. Twelve builder
   campaigns (12 anchors, 340 turns): a median of 24 Professional and Elite collapses (19–33), the
   first in 2062, 13 leagues back at their old tier (8–20), and 63 collapses counting every tier.
   Trends alone (no player, 2 campaigns): 5, the first in 2083; the drift check passes. Speed is
   unchanged at 2.4 s per 100 turns.
2. **What trouble does.** The demotion shares on that rival's hardcore fans; a cornered league's
   country comes first among its fronts; no broadcast deal or sponsor lockout there after a
   collapse until the old tier is back. The worldwide budget is untouched.
   *Check:* the drift check must pass; then the #1 contest (12 typical anchors × 3 seeds, 340
   turns, against 23 of 36 won, year 73 and 58% lost before the win at 2.40 step 8). The risk is
   a spiral: fewer fans, less income, another collapse. The knobs are the cost years, the
   reserve and the demotion shares, then `rivalAI.nearTop`.
   **Built 2026-12-29**, with no number tuned. An Amateur league that collapses has nowhere lower
   to go, so it is still at its old tier and loses no countermoves; deals already running when a
   league collapses run out their time. The drift check passes (3 campaigns, 5 Professional and
   Elite collapses each, no spiral). The contest, same 12 anchors and 3 seeds before and after: 24
   of 36 won against 23, and #1 lost before the win in 50% against 58%. Collapses stay at a median
   of about 20 a campaign (8 to 29); no rival is eliminated. Trouble never takes a sport below
   `turnover.floorShare` of a country, the floor aging and poaching keep.
3. **On screen.** The country card's league line and reason, the Leagues tab's Rivals view, the
   League health lens's sport menu, the three toasts, and the order of all rival news.
   **Built 2026-12-29.** Leagues fail in any quarter, but their news waits for the year's end, so
   it shares the year's two places in the agreed order and tells only what still holds. The Rivals
   view keeps a league that fell below Professional while it climbs back. In one builder campaign
   (Nigeria, seed 4, 340 turns): 97 rival news items, never more than two a year: 22 collapses, 32
   troubles, 10 returns (told before trouble, decided 2026-12-29), 22 new leaders, 8 passes and 3 break-ins. Its smoke step runs on a staged
   save (`SF_SMOKE_ONLY=rival-leagues`). Legend news joined the order in step 4, tradition news in step 5.
4. **Rival stars.** `src/sim/rival-stars.ts` on its own random stream: places by sport, the
   flagship's career rules, Player of the Year, champions from the 2030 editions and their MVPs
   (editions before 2040 drawn on this stream, so reversals keep their rolls), the
   once-in-a-generation star named, legends and their toast, names on the country card.
   **Built 2026-12-29.** The championship's card names the winner and the MVP. The reversal's card
   says the best player in the sport comes from that country, so its star is made exactly that, and
   a star older than `generationMaxAge` or in a final season is passed over for a new one: the
   decade is built on them. Twelve builder campaigns (340 turns, seed 1), median: 231 stars,
   careers of 10 years, 123 MVPs (73 breakthroughs), 37 legends of 203 retired. Of the legends, one
   campaign told 15 (Nigeria, seed 4), still at most two rival news items a year. No effect: the
   12 campaigns' wins match step 2's, and swapping the whole cast leaves every country identical
   over 340 turns (3 campaigns). Speed is unchanged at 2.4 s per 100 turns.
5. **Rival traditions.** Births, renewals, losses and the limit in play; the 27 starting ones move
   from flavor to state; names and song pools; the shelter effect at zero; toasts told with their
   moments.
   **Built 2026-12-29.** A moment renews a living tradition of its own kind there, a starting one
   included (Brazil's next legend renews the Samba Style). Legend, tradition and league news now
   all wait for the year's end, so the two places a year hold. One pushed out by a newer one is not
   news. Twelve builder campaigns (340 turns, seed 1), median: 53 born (20 home championships, 30
   legends, 4 #1s taken back), 6 lost with their fans, 0 with a league, 23 pushed out, 50 living at
   the end; the trial had 37 born and 10 pushed out. Losses by collapse are rare: most leagues that
   collapse are not where a sport has traditions. The wins match step 2's, and a campaign with no
   rival traditions at all has the same fans (60 turns). Speed is unchanged at 2.4 s per 100 turns.
6. **The Almanac wing and the final pass.** One sport at a time; the full smoke; a last contest and
   drift run; whether item 5 of 2.37 (the shelter) is needed; documents and dashboard.
   **Built 2026-12-29.** The wing opens on the strongest rival, with a button to it at the top of the
   Almanac (a long Hall of Fame pushes it far down). The snapshot gained legends and championship
   MVPs. The contest, the same 12 anchors and seeds 1 to 3: 4, 9 and 11 won (24 of 36), #1 lost
   before the win in 18 of 36 (50%), the median win in year 73; the runner's per-country results are
   identical to step 2's, so steps 3 to 6 moved no fans. Speed 2.4 s per 100 turns on the best of
   four benchmark runs (4.5, 3.7, 3.4, 2.4 on a busy computer).
   *Two decisions by the designer (2026-12-29),* measured on the same 36 campaigns:
   - *The shelter.* At 0.05 a tradition: 26 of 36 won and #1 lost first in 19, against 24 and 18.
     No difference beyond noise, and the contest is already mid-band. Decided: it stays off.
   - *The limit of four born in play.* Median pushed out a campaign, and living at the end: 21 and
     51 at four, 14 and 56 at five, 8 and 60 at six, 2 and 65 at eight. One pushed out has lasted a
     median of 28 years at four, 41 at six. Decided: six.

Accepted when: the drift check passes; the win and the contest stay in `balanceTargets`' bands;
no rival is eliminated; collapses follow the player's rise or a recorded event rather than chance;
stars and traditions change no fan number (a test plays a campaign with and without them).

**Checked 2026-12-29, all met.** Drift passes (5 campaigns, every sport within 4% of its projection).
The win and the contest are in band over the 36 campaigns; seed 1 alone reaches the win in 4 of 12,
as it did at step 2. No rival was eliminated in any. Collapses: with no player, 5 Professional and
Elite ones a campaign over 85 years, the same ones every time; with the player, a median of about 20.
Of 699 in the 36 campaigns, 544 came where the player's hardcore fans had grown by at least a quarter
of what the rival lost, 22 in a reversal or a fight between rivals, 121 more with the player
present or gaining, another sport gaining or the same trend that breaks it with no player, and 12
fit none of these rules. No randomness is involved. Stars and traditions: both tests pass.

### 2.42 Build Plan: The Turn Recap and Event Windows (GDD v1.51)

Designed 2026-12-29 in three topics; steps 1 to 3 built 2026-12-29. Five steps; the game stays playable after each.
Nothing here moves balance: which cards are offered, what they do and their free defaults stay as they are.
Every number is config, screens get tests and a smoke step, and strings go through i18next.

1. **The recap's facts.** `src/sim/recap.ts` gives `TurnSnapshot.recap`: the marks (kind, country,
   the old and new #1 sport, the event telling the story if there is one), each kind's count, how
   many marks were left out, and the change in fans. It reads the turn's landmarks and events and
   compares each country's fandom level and #1 sport with the turn's start. That comparison and
   the 8-quarter rule need a small record in `GameState` (each country's level, #1 sport and the
   quarter it last changed), which older saves start empty: no format change. Config `recap`:
   marks at most, the repeat window. The fandom levels are `heatBands` in `content/map.yaml`, which
   the sim does not read today: they need one home.
   *Check:* the seed-4 Nigeria campaign gives the marks the mockups showed (turns 24, 73, 187 and
   190), a loaded save keeps its repeat rule, and a test plays a campaign with and without the
   recap to the same fans.
   **Built 2026-12-29.** The record is `GameState.recap` (landmarks read, fans, each country's level and
   #1 sport, when that last changed, and the last recap, so the marks survive a load). The levels
   moved to `fandomLevels` in `config.yaml`; the map screen reads them through
   `src/content/fandom-levels.ts`. `recap.stories` names the cards that tell each kind of mark. A
   level counts as lost only from 0.1% of the people up: a few fans drifting away is not lost
   ground. Replaying the mockups' campaign: the same fans on all 340 turns; turns 73, 187 and 190
   as shown, turn 24 without its one lost-ground mark (Liechtenstein, a few fans under 0.1%); 98 quiet turns,
   23 over the limit, 76 marks on the busiest. The recap takes 0.26 ms of a 20 ms End Turn.
2. **The map plays it.** `WorldMap.tsx` fades the land from the old colors to the new and lands the
   marks in order (new followings, leagues, new #1s, lost ground) over two seconds; the #1 chip turns
   over. Marks stay until the next turn. The line sits in the bottom bar. Any click or key
   finishes it, Next Turn included. Event windows wait for it; a quiet turn does not wait.
   Reduced motion shows the end state at once. On the other lenses the marks show and the land keeps
   that lens's colors.
   *Check:* the frame rate on a busy turn at both window sizes, marks beside the rival rings,
   reversal outlines and fan bubble, and the smoke's hidden window (it never runs a fade-in).
   **Built 2026-12-29.** Timing is `recap` in `content/map.yaml`: the length, and the rest as
   shares of it, refused at load if anything would run past the end. `src/renderer/src/recap/` has
   the order and timing (`schedule.ts`), where marks sit (`layout.ts`), the clock and the ways to
   finish early (`useRecap.ts`) and the words; `map/recap-marks.ts` draws the marks.
   Decided while building: (a) *the offseason and World Championship pages wait for the recap, then
   for the news*, so a season's end goes map, news, page; (b) a turn ended from another screen does
   not play: the marks are there on the way back; (c) a mark sits on its country as in the mockups
   only where nothing else is drawn; over a ring, pennant, badge or another mark it is lifted off on
   a short stem; (d) the bottom bar has a second row, the date and the line, as the words did not
   fit beside the controls at 1280 × 800; (e) a regular's bubble waits too; (f) a click on a mark
   opens its country until step 3 gives it a story; (g) a reversal's small triangle gives way to the
   lost-ground mark in the turn that has one. The smoke runs with reduced motion, so only its
   `recap` step (`SF_SMOKE_ONLY=recap`) plays it; run alone it also shows the window and measures the
   frame rate: 58–60 a second at 1280 × 800 and 390 × 844, early (12 marks) and late (6 marks over
   the late game's rings), the slowest single frame 83 ms.
3. **One news page.** `MomentWindow` becomes a page of the turn's big and headline moments: the
   weightiest leads (headline before big, then the order they happened), then the rest, then "In brief" and the
   rewards in one line. One Continue collects them all. Rewards of minor moments bank themselves
   always; the toasts and the Auto-collect switch are removed. A gold mark opens its story.
   `COLLECT_NEWS` and the smoke steps that read `moment-window` or the toasts move to the page.
   **Built 2026-12-29** in `src/renderer/src/news/`. Decided while building: (a) the worker banks small
   rewards with the turn itself (and when a campaign starts or an older save loads), so no turn waits
   on them; a test plays 40 turns against a campaign collected by hand to the same fans and growth;
   (b) Continue is one action, `collectMoments`; (c) only the lead story shows its details (prize
   winners, a director's word), as a season's end did not fit otherwise; a Hall class always names
   its players, and the board has every story in full; (d) a long page scrolls between its masthead
   and Continue; (e) the page dims the map only when a headline leads; (f) "In brief" lists 6 stories,
   then counts the rest, and ten small cards got a one-line wording that names who and where;
   (g) the board no longer collects either: it says a story's reward is banked from the news page;
   (h) a reward that brings a growth track to its fork now offers the fork's card at once: it came a
   turn late, while the Growth screen already pointed to it.
4. **One decision window.** `EventLayer` shows one window with a tab per decision, new stars sharing
   one. Paid choices keep their review step. A decision whose every choice but the default is
   blocked is a line in "In brief" and stays on the board; its tab appears the moment a
   choice opens (a star dropped, money in). This is read from the snapshot's blockers, so the
   sim resolves it as today.
   *Check:* forks, reversals, "How much?" cards, personal stories and director asks each fit a
   tab at both window sizes.
   **Built 2026-12-29** in `src/renderer/src/decisions/`. Decided while building: (a) a tab is named by
   its country, or by its person, club, partner, growth track or a word for a season's story; (b) an
   answered tab stays, ticked, and says what was chosen; the window moves to the next open one and
   closes itself after the last; (c) several new stars take a level each and one total, refused past
   the purse or the free slots; those not picked are not backed; (d) both purses show at the bottom
   when something can be paid from them; (e) "Leave the rest" leaves every open tab for the turn, on
   every screen; the window opens again only for a decision it has not asked, such as a star once a
   slot is free; (f) a decision already on show keeps its tab when another answer uses up what it
   needed; (g) each choice lists all it does, in place of the hover detail; a long decision scrolls
   between the tabs and the purses; (h) as in the mockup the window sits on the side away from the open
   tab's country, so it can change sides between tabs; (i) on a season's end the offseason page still
   opens after the news and the decisions wait on the map.
5. **Measure and finish.** The runner prints windows a turn (news pages, decision windows, decisions
   with nothing to choose) and marks a turn. Full smoke, screenshots, dashboard and CLAUDE.md.
   **Built 2026-12-30** in `src/runner/window-facts.ts`, which asks the screen's own functions. Measured on
   the campaign the design read (Nigeria, seed 4, 340 turns): 390 windows where one a card would open
   1,064 (196 news pages with 626 stories, at most 10 on one; 194 decision windows with 367
   decisions, at most 5 tabs), 71 decisions with nothing to choose, no window on 29% of turns; 2.61
   marks a turn, none on 29% of turns, the 12-mark limit reached on 8%. The 12 pacing anchors (4,000
   turns to the win) agree: 1.11 windows a turn for 2.86, never more than two, at most 11 stories
   and 5 tabs; 2.89 marks a turn. Against the code from before step 1, the design's campaign has the same
   turn and country files to the last fan. The count is what opens after End Turn: a player who
   frees a backing slot in the same turn may be asked again.

Accepted 2026-12-30: no turn opens more than two windows; the campaign that opened 1,063 opens at most
393; Next Turn cannot pass unread news; every decision shown can be answered; no fan number differs.
Tabled for the UI pass: the news page as a stylized sports-news site (GDD v1.51).

### 2.43 Design Queue: The Jaapeli Playtest (2026-12-31)

*Nothing here is designed or built.* The designer's 24 points from the `jaapeli` campaign (Finland, ice,
184 turns, late 2071), each checked against the save and the code, and sorted into 13 sessions.
**Work them one at a time, in order, each in a fresh context.** The recommendations are starting
points, not decisions.

**How a session runs.** Read its entry and the GDD sections it touches; show HTML mockups of the
options in the game's look with real campaign data; settle the numbered questions one topic at a
time, with a recommendation each; record the decisions in the GDD at once; write a build plan (2.44
on); build and check it; mark the session here and on the dashboard. The next session starts after that.

**Decided 2026-12-31:** this queue comes before 2.37 items 7–12. It
changes money, the opening and the league system, so content, tuning and difficulty ratings done
first would be redone. Overlaps are named in the sessions.

**The evidence.** `Saved Games\Sports Founder\jaapeli.sfsave`: gunzip it, `JSON.parse`, and pass
`JSON.stringify(data.campaign)` to `deserializeSave`. "Replay" below is the same seed, anchor and genome run
48 turns with no player input, so forks went unanswered. Dollar figures are cash × 9,100.

| # | Session | Points | Status |
|---|---|---|---|
| 1 | Quick fixes | 5, 6, 16, 17, 18, 23, 24 | Done: built 2026-12-31 (GDD v1.52, build plan 2.44) |
| 2 | What things cost | 15, 22 | Built 2026-12-31 (GDD v1.53), build plan 2.45 |
| 3 | The first five years | 3 (timing), 4, 7 | Built 2026-12-31 (GDD v1.54), build plan 2.46 |
| 4 | Founding the sport | 1 | Parked 2026-12-31: a longer session of its own, later (GDD Open Design Questions) |
| 5 | The news page | 3 (look) | Built 2026-12-31 (GDD v1.55), build plan 2.47 |
| 6 | What an Elite league is | 2, 21 | Built 2026-12-31 (GDD v1.56), build plan 2.48 |
| 7 | Rivals that rise and fall | 19, 20 | Built 2027-01-01 (GDD v1.57, build plan 2.49) |
| 8 | The World Championship | 12 | Built 2027-01-01 (GDD v1.58, build plan 2.50) |
| 9 | Stars | 13 | Built 2027-01-01 (GDD v1.59, build plan 2.51) |
| 10 | Traditions with a story | 8 | Built 2027-01-01 (GDD v1.60, build plan 2.52) |
| 11 | People: fans, family, lives | 9, 10 | Built 2027-01-01 (GDD v1.61, build plan 2.53) |
| 11b | The fight for #1, retuned | (balance) | Built 2027-01-01 (GDD v1.62, build plan 2.54) |
| 12 | The Your Sport page | 11 | Built 2027-01-01 (GDD v1.63, build plan 2.55) |
| 13 | Introductions and page layout | 14 | Built 2027-01-01 (GDD v1.64, build plan 2.56) |

#### Session 1: Quick fixes

*Designed 2026-12-31 (GDD v1.52): every recommendation taken, except point 21, moved to session 6.*

Eight small changes. Only the marked questions need the designer; one mockup page covers the wording,
the button and the news grouping.

- **Championship headlines (5).** "Basketball crowns a world champion" is fixed text
  (`events.cards.rival-championship*`). The champion and MVP exist from 2030
  (`rivalStars.championshipsFromYear`); the runner-up is kept only in the reversals' draw (from 2040);
  there is no score. *Recommended:* every edition keeps its finalist, a score in that sport's
  own scale and a kind of game (thriller, rout, upset), and the headline is built from them: "USA beat
  China 82–80 in a thriller to win the Basketball World Championship".
  *Question 1:* the 2026 and 2027 editions were left out because they belong to real life. Invent them, or keep
  a headline without a result for those two years?
- **Repeated news (6).** Turn 9 led with "The world tunes in to" twice (cricket and rugby share a
  year), and turns 34 and 35 had 14 "A following of your own" each. 2.37 item 9 adds wording, not
  grouping. *Recommended:* cards of one kind in one turn become one story ("Your sport reaches 14 new
  countries", with the names inside), and two championships share one.
- **Silent youth loss (16).** `settleYouth` took Finland's level 1 on turn 28, its cash being under a year of
  upkeep. The `youthLost` landmark is told nowhere. *Recommended:* a warning on the youth card the
  offseason before, and a card when it happens. Venue levels never dropped (2, 3, 4 and 5 opened
  once each, turns 32, 76, 96, 120); the card goes from "opened" straight to offering the next level.
  *Recommended:* five pips with the open levels filled on both cards.
- **"Bring the game here" (17).** `grantAsk` adds the country to the World Championship bids only if they are
  open, and the host must still be picked on the offseason screen; otherwise it is an exhibition.
  China's director asked 16 times, bids were open for 3, and China never hosted. *Recommended:* ask only
  while bids are open, and granting awards the tournament.
  *Question 2:* does the exhibition stay as its own, differently named ask, or go?
- **Next Turn during the recap (18).** Any click, and Next Turn itself, finishes the two seconds.
  *Recommended:* the button is grey while it plays and clicks do nothing. This reverses GDD v1.51
  (the turn recap, topic 2, decision 4). *Question 3:* keep one key (Escape) to skip?
- **Small countries win too much (21).** Rivals (`drawChampionship`): strength is hardcore share ×
  √hardcore fans, so Papua New Guinea is the rugby favorite (28%; New Zealand 7%) and won 4 of 11
  editions; Latvia, capped at Professional, won hockey twice. The player's own
  (`nationalTeams`): population never counts, the hardcore term is full at 20%, every Elite league
  has the same base, so first to 32nd is 10.7 points against an `upsetScale` of 12. Bulgaria won as
  the 19th seed. *Recommended:* league tier and wealth in the rivals' draw; population and
  league income in the player's teams. Check title shares over many draws, without playing campaigns.
  *Question 4:* how often should a true outsider win: one in ten?
- **"Lives" (23).** The Almanac wing for finished personal stories was empty for 45 years: the only
  story, Joonas Heikkilä's, ends in 2076. *Recommended:* "People you knew", showing running
  stories, hidden until the first begins. Session 11 may move it.
- **Decisions can be passed (24).** Next Turn waits for news, not decisions, which take their free
  default. *Recommended:* it waits until every answerable decision is answered, "do nothing"
  being an explicit answer; "Leave the rest" only puts the window away. This reverses GDD v1.51
  (topic 3). *Question 5:* does "Leave the rest" stay at all?

#### Session 2: What things cost

- **Facts.** The fund holds $207 billion and earns $6.8 billion a quarter. Its prices are quarters of a
  country's *Amateur* running cost (`marketPrice`), cut to a twentieth in v1.34 while Elite was not.
  In the US: recruitment drive $124K, lavish community drive $186K, regroup $186K; an Elite league
  there costs $278 million a quarter to run. Regrouping Finland's Elite league costs $2,871 against
  $4.3 million a quarter. The seat's prices do follow its tier. Staging a World Championship is free,
  and leagues form by themselves at a fan threshold.
- **Questions.** (1) What a price follows: *recommended* country size, wealth and the league's tier, with a
  floor from the fund's income so late choices still hurt. (2) What the fund must pay for:
  *recommended* each World Championship, and founding and carrying Amateur leagues until they turn
  Professional (the designer's idea). (3) How that is steered with 200 countries: *recommended* one
  yearly budget and a priority list, not a card each. (4) What happens when it runs dry. (5) Whether
  effects shrink too: a lavish drive pays far too much for its price.
- **Goes with.** 2.37 item 10's "late money sink" and the reversals' money answer. Session 8 uses the
  championship's price. **Check:** the fund's balance by decade and the share of offers it cannot pay, in
  the runner; the #1 contest and early collapses stay in band.

#### Session 3: The first five years

- **Facts.** The dials start 40/30/15/15 but Media opens at tier 2 (turn 17 here), Institutions and Culture at
  tier 3 (turn 30), so until turn 17 they do nothing. 27 of the player's 37 home landmarks in the first
  20 turns fell in Q4 (76% over the campaign). In the replay 11 of the first 20 turns had no new
  decision and 7 had neither a decision nor big news.
- **Questions.** (1) Growth gates: *recommended* all four tracks open from turn 1 with small first levels, tiers
  unlocking the deeper ones; or no dials until there is a choice. (2) The season's rhythm:
  *recommended* opening day, a midseason title race and the final in different quarters. (3) What the
  player does each early turn: *recommended* founder's choices (whom to visit, which town, whom to hire)
  over more random cards. (4) A target, such as a real decision on at least 3 turns in 4 for five years.
- **Goes with.** Changes thresholds tuned to `balanceTargets.levelsAt`. **Check:** the replay's
  count against the target, and tier arrival in years.

#### Session 4: Founding the sport

*Parked 2026-12-31 by the designer: not now, and as a longer, dedicated session. Nothing was decided. What was measured
and the ideas shown are in the GDD's Open Design Questions; the first mockup is
`runs/mockups/session-4-founding-the-sport.html` (git-ignored). The queue goes on with session 5.*

- **Facts.** No rule was amended in 46 seasons. Birthplace and ethos only scale tradition births and
  betrayals (`content/identity.yaml`), by design never affinity, and are not seen again after setup.
- **Questions.** (1) What makes a genome feel different to play, beyond where it spreads: *recommended* each strong
  trait brings one perk, one problem and cards of its own. (2) Founding character: *recommended* a
  short founding story of three or four choices, each returning later. (3) Why amend rules: is it price, reward or
  visibility that stops it? (4) How much setup is too much before turn 1.
- **Goes with.** Session 3 (one opening) and session 11 (the family). **Check:** option
  dominance and differentiation still pass.

#### Session 5: The news page

- **Facts.** One page a turn works; it lacks impact. The sports-news-site idea sits in 2.37 item 12;
  this brings it forward.
- **Questions.** (1) The look, mocked up with a real season's end, a quiet turn and a crisis. (2) What earns a full
  front page. (3) Art without photographs: emblems, maps, scorelines, big type. (4) Motion.
- **Goes with.** Session 1 (grouping, headlines); sessions 8 and 10 tell their stories on it.

#### Session 6: What an Elite league is

*Designed and built 2026-12-31 (GDD v1.56, build plan 2.48). The facts and questions below use the old tier names.*

- **Facts.** In 2026 there are 127 Elite soccer leagues and 204 across all rivals; the player ended with 101.
  Elite needs 2% hardcore fans, 15,000 of them, and 5 million people: a test each country passes
  alone. Real soccer has about five.
- **Questions.** (1) *Recommended:* Elite is a few places per sport, held by the leagues that earn the
  most and lost to a better one. (2) How many, fixed or growing with the sport. (3) The tier names below.
  (4) What losing a place does. (5) What the flagship is, always one of them or not. (6) New goals for
  "100 Elite leagues" and tier 4's Professional leagues on three continents, if they no longer fit.
- **From session 2:** young leagues now live on the fund, in an order the player sets. The designer sees
  that as a way into this session too: which leagues the money carries upward.
- **From session 1: who wins championships (point 21).** The designer wants league strength to inform
  national teams, and rejected China at a 40% title chance. Session 1's suggestion (league tier
  and wealth level) does not work: on the save Papua New Guinea's rugby league is already Elite, so
  its title chance only falls from 30% to 24%. Weighing hardcore fans by income per person
  (√share × √(fans × income) × tier) gives 8%, with Australia 23%, South Africa 14%, France 13%, New
  Zealand 12%; Latvia's hockey falls from 3% to 1% or less. In the player's own championship today China has 31%, the United
  States 18%, Finland 16%, and teams outside the top 8 win 18%. Adding population or league income
  as a bonus puts China past 50%; a handicap for countries under 20 million people with
  `upsetScale` 10 gives China 40% and outsiders 11%. If Elite becomes a few places, tier may
  separate the teams by itself: remeasure then. *Question 7:* how strong may one favorite be?
- **Goes with.** The largest change here: revenue, costs, promotion, health, national teams, rival
  leagues and youth caps all read tiers. After session 2, as it moves the same money. **Check:** the
  2026 Elite lists read as true for every sport; pacing, collapse and the #1 contest rerun.

#### Session 7: Rivals that rise and fall

*Designed and built 2027-01-01 (GDD v1.57, build plan 2.49): every recommendation taken.*

- **Facts.** In the five years to 2051 the player grew 87%; soccer 2.1%, basketball 5.0%, every other rival
  within 2%. Rivals rest at their real shares (`fanCorrection`), trends fade, and countermoves
  run at a tenth of their first size to keep #1 reachable. Reversals, the designer's favorite, start
  from 2040; the first came in 2043 (turn 68), six in all.
- **Questions.** (1) *Recommended:* rival booms and slumps with causes, told in the news, that happen without
  the player. (2) How big: for example, one rival moving 10–20% in most five-year spans. (3) Should
  the player profit from a slump? (4) Smaller reversals from about 2032.
- **Goes with.** The drift check's bands (`balanceTargets.drift`) forbid this today and must change
  first. The #1 contest is steep: move in small steps.

#### Session 8: The World Championship

*Designed and built 2027-01-01 (GDD v1.58, build plan 2.50): every recommendation taken, and no training camp.*

- **Facts.** `playTournament` plays the whole bracket at once; a match keeps only its winner, no score. The
  format is fixed: 32 or 16 teams, knockout, every four years. Not in 2.37.
- **Questions.** (1) *Recommended:* a full-screen event advanced by click, round by round, with
  headlines between and the final played out. (2) Format choices: field size, qualifying, groups or round
  robin, how often; each needs a real trade-off (money, prestige, upsets, tired stars). (3) When they are
  set and changed. (4) What the player decides during it. (5) Skipping: a way to see only the result.
- **Goes with.** Session 1 (team strength, headlines), 2 (its cost), 5 (its news), 9 (its heroes).

#### Session 9: Stars

*Designed 2027-01-01 (GDD v1.59, build plan 2.51): every recommendation taken but one: as many stars as before, not fewer. The World
Championship is told inside it.*

- **Facts.** Backing has real effects (`backingEffects`); the Stars panel shows only an "influence" percent, never fans or
  money. At the end the save has 3 of 3 backing slots used and 34 stars on record. Star cards are single
  events (signing, move, succession, retirement); none leads to the next.
- **Questions.** (1) *Recommended:* say what each star is worth in fans and money. (2) What a star does besides:
  *recommended* running stories (rivalry, contract standoff, record chase, decline) with choices.
  (3) Fewer, bigger stars? (4) How much of 2.37 item 7 (contracts, transfers) belongs here.
- **Goes with.** 2.37 item 7. Star strength itself stays hidden (GDD v1.16) unless decided otherwise.

#### Session 10: Traditions with a story

*Designed 2027-01-01 (GDD v1.60, build plan 2.52): every recommendation taken but one: a lost tradition can return, by facts alone.*

- **Facts.** 172 born, 13 lost, 94 of them national names; 79 belong to Finland. Every tradition card
  is an announcement, none a decision.
- **Questions.** (1) *Recommended:* fewer births, each an arc of birth, test, and payoff or loss.
  (2) Which types get arcs (derbies, the curse, famous grounds, chants) and which become plain facts.
  (3) What the player decides, and what it costs. (4) How several at once are paced.
- **Goes with.** Rebalances shelter and betrayal, which add up over many traditions. 2.37 item 9.

#### Session 11: People: fans, family, lives

- **Facts.** A regular's line changes only with the market's mood, two lines a mood: Finland's has stood
  since 2064, and 29 of 51 have not changed since they were met. The family appears after setup only
  in the Almanac, the season review's signature and one minor card (2056).
- **Questions.** (1) *Recommended:* fans talk about what just happened (a title, a star leaving, a
  higher price), and plain lines rotate yearly. (2) Regulars who age and return? (3) The family:
  *recommended* a face on the Your Sport page and a voice in a few big decisions, still no numbers; or
  real effects. (4) One home for fans, family and "People you knew".
- **Goes with.** Feeds session 12. Fan stories stay presentation only.

#### Session 12: The Your Sport page

- **Facts.** Today: rulebook, field diagram, rule demands, lists of traditions. The save already holds
  46 champions, every tradition, tournament, amendment, milestone and yearly fan count.
- **Questions.** (1) *Recommended:* an illustrated tapestry that grows, the sport's life from left to right.
  (2) What it shows at year 1, 10 and 45. (3) What stays in the Almanac. (4) Where the rulebook goes.
- **Goes with.** 2.37 item 8. After sessions 4, 8, 10 and 11, which give it material.
- **Decided 2027-01-01** (first mockup page): a *book with chapters*, not a tapestry or a trophy room; *turning points*,
  about one every three years; *losses are in it too*, in red; *three tabs*: The story, The rules, Traditions, with the
  family card in the Almanac's People. Second page: *the family's scrapbook*; a chapter begins *at a turning point*;
  *every chapter along the bottom*.

#### Session 13: Introductions and page layout

- **Facts.** No card announces the players' agreement: the first two (turns 48 and 60) were signed on the
  union's terms with no offer made. The offseason screen stacks twelve cards of business in two
  columns under the season review, in a fixed order.
- **Questions.** (1) *Recommended:* one introduction pattern, shown once when a system opens: what it is, why now,
  what to do, with its place on screen lit up. (2) The offseason: *recommended* "needs you now" first, the
  rest folded with one line each. (3) Which other pages need the same. (4) A switch for returning players.
- **Goes with.** 2.37 item 12 keeps the full pass over every screen. Last, so it lays out the final
  systems; features built in sessions 2–12 ship with a plain introduction meanwhile.
- **Decided 2027-01-01** (first mockup page): *Next Turn waits* for the players' agreement and the World Championship's host,
  one click accepting what is asked; *a handwritten note* pinned to the card it explains, until closed, a "?" bringing it
  back; twelve systems get one; *each once, ever,* with a switch and a "bring them all back" button in the Campaign menu; the
  rule-change review sums up the offended traditions in a line ("See all") and takes the place of the rules list. Second
  page: the offseason is *four pages*, the first showing last season beside the year's agenda; what can be acted on is a full
  card, the rest one line, long lists cut to three; a note is *taped in*, about 40 words, signed by whoever leads the sport,
  with a dry last line, on its card, and "New" on the way there. Finer visual design waits for the UI pass (2.37 item 12).

### 2.44 Build Plan: Quick Fixes (GDD v1.52), all six steps built 2026-12-31

1. **Next Turn waits.** Grey while the recap plays, Escape skips; it waits for every answerable decision,
   and leads back to a window that was put away.
2. **Youth losses told, levels as pips.** A `youthLost` card, a warning on the youth card, pips on
   both cards.
3. **A showman's two asks.** Hosting settles the host; the exhibition is an ask of its own.
4. **People you knew.** Running stories in the Almanac's wing, hidden while there are none.
5. **Championship finals.** Finalist, score and kind of final for every edition, and their headlines.
6. **One story a kind.** Same-kind cards of a turn grouped on the news page, in brief and on the board.

*Check:* tests for each, the smoke's affected steps with screenshots, and no fan number changed by 1, 2,
4, 5 or 6.

### 2.45 Build Plan: What Things Cost (GDD v1.53)

1. **Prices and income.** `marketPrice` reads the league's own tier; the payout levy goes.
2. **The fund's budget** (`src/sim/budget.ts`). An order, pins, a share of income for new leagues (so
   founding never drains what cards need) and the world program from tier 4; the savings limit.
   Each quarter: support for young leagues, the program, money set aside for the championship and for
   new leagues, and the rest to spend.
3. **Founding and carrying.** A league abroad forms when its turn comes and the money is there. Hardcore
   fans without one drift casual; a league left unpaid falls a rung at a time, told by a card.
4. **The championship's bill.** Price by entrants, bids with amounts and a minimum, two sizes, calling it
   off. Founding keeps its price, six quarters of the fund's income; the first tournament is billed apart.
5. **On screen.** The budget card (offseason and Leagues tab), the country card's line, the bids.
6. **Bots and the runner**, then the checks: balances by decade, leagues waiting, offers the fund cannot
   pay, the #1 contest, early collapses and pacing.

*Built 2026-12-31, all six.* Measured on 12 anchors, one seed, 340 turns, against the
last commit: tier 4 at turn 100 (was 95), tier 5 at 187 (191), 2 wins of 12 (3), #1 lost before the win in 9 of 11
(11 of 12; the target is 35–65%, already missed before this). The first win and tier 2 miss their
pacing targets both before and after. Leagues waiting: 10 at turns 50 and 100, 77 at the most, none at 200. No league
lost support and the program never dropped; 14% of the fund's income went back to leagues; tournaments
138 of 32 teams, 3 of 16, 5 called off. Early collapses (300 naive campaigns, 60 turns): no safe anchor, as
before. Cards the fund could not pay: 262, was 46 (measured before the last change to money set aside).

### 2.46 Build Plan: The First Five Years (GDD v1.54)

1. **Growth.** `levelTiers` replaces each track's unlock tier; a track at its tier's last level holds.
2. **The season's calendar.** The season ends a quarter before the offseason opens, and is played in three
   quarters. Everything that read "the season just ended" from the open offseason is checked.
3. **Opening day and the title race.** Two moments and three decision cards (a runaway, a close race, the founding
   club in trouble), told from the table. A bet on the chase is settled by the champion.
4. **The founder's move** (`src/sim/founder.ts`): offers from true facts, returns years later.
5. **The measurement.** A line in every run: early turns with a decision, and with nothing. Judged on 12 anchors.
6. **On screen**, then the smoke, pacing, the contest and the documents.

*Built 2026-12-31.* Measured on 12 builder anchors, one seed each:
- First 20 turns: 16.8 ask something (target 15, fewest 16; about 7 in the playtest), and none outside the offseason
  has neither a decision nor big news. Met by 12 of 12.
- Against the last commit, on two seeds of 12 anchors: tiers arrive within about a year and a half of before, but #1 is
  first reached later (turn 300 against 258, and 256 against 225). Wins within 340 turns were 6 against 7 on one seed, and
  within 440 turns 6 against 8 on the other. Two seeds are a small sample; a run of 36 campaigns each was
  stopped for lack of memory. The gates are the likely cause: with the old ones and the new calendar, #1 came at
  turn 256. Nothing was retuned.
- Still missed, as before the session: tier 2 arrives early (year 5.5 to 6.5, target 7–13), and #1 is lost before the
  win in more campaigns than the target's half.
- The builder bot puts 60/40 in Grassroots and Media before tier 3. Spreading over four tracks at once slowed it.
- Fixed on the way: a flagship folding between seasons kept the old clubs' table, a trophy lost before it was named
  could still be named, and the growth board's key showed a missing string.

### 2.47 Build Plan: The News Page (GDD v1.55)

1. **One site.** The outlets, their word lists and the wire go; the masthead is named after the sport.
2. **What earns a front page.** `momentWeight`, `headlineStories`, the `milestone` cards
   (`src/sim/milestone-cards.ts`) and `market-lost` among the rival news.
3. **Three sizes.** `newsSize` and `unread` (`src/renderer/src/news/news.ts`), `NewsSlip` for one ordinary story.
4. **Pictures and crests.** `artOf` (pure) and `NewsArt`; `src/renderer/src/crests/`.
5. **Motion**, then the runner's News line, tests and the smoke.

*Built 2026-12-31.* Measured on 12 builder anchors, one seed each, 220 turns at most:
- Front pages on 11% of turns (target 5–15%), other pages on 24%, a card on 29%. A page that stops the player opens on 35% of
  turns. On two mockup campaigns of 300 turns, before this, it was 62–63%.
- Four campaigns of 300 turns had 28 to 45 front pages each; a World Championship led 12 to 14 of them, and bad news 1
  to 6.
- The first 20 turns are unchanged: 16.8 ask something, met by 12 of 12.

### 2.48 Build Plan: What an Elite League Is (GDD v1.56)

Plans before this one call the ladder's last two steps Professional and Elite: now Minor Pro and Professional.

1. **The names.** Tier ids and words; save format 40.
2. **Standing and places.** `src/sim/elite-places.ts`, `src/sim/elite.ts`, config `elite`, `GameState.elite`.
3. **What a place does.** Broadcast and media reach, talent from abroad, the fans and the player a loss costs.
4. **National teams** and rival championships on levelled standing.
5. **On screen.** `EliteCard`, `EliteStatus`, the `elite` cards, the leagues tables, country card and Almanac; the new
   legacy goal.
6. **Measure,** then the runner's Elite places line, tests and the smoke.

*Built 2026-12-31.* Measured on the builder bot:
- 24 pacing campaigns against the same 24 on the commit before: #1 reached in 23 (21 before), won in 3 (4 before) by turn 340, tiers
  4 and 5 at the same turns, no change in collapses. So few wins are not new: they need a session of their own.
- Front pages on 14% of turns (12% before; target 5–15%).
- Single campaigns of 280 turns: Brazil and Japan are Elite from about turn 90 and stay; Poland gains and loses the
  eighth place; Nigeria kept its place in one run and lost it twice in another; New Zealand, well built, ends 23rd. 18 to
  32 places won and 10 to 24 lost a campaign.
- Title chances of the strongest team at turns 140–280 (simulated 4,000 times): 8–23% in four of the five campaigns, with
  `nationalTeams.skillWeight` 0.025, 24–29% for a German flagship. At 0.05 one favorite reached 38%.
- The flagship's country wins far fewer World Championships: 5 of 304, from 31 of 315. Its flagship stars count for less.

### 2.49 Build Plan: Rivals That Rise and Fall (GDD v1.57)

1. **The swing.** `src/sim/swings.ts` and `GameState.swings` (own random stream), config `swings`: curve, size, home
   region, causes and their facts. Read in `quarter.ts` beside `rivalSurge`.
2. **The story.** Cards for the start, the height and the end, with the Elite places won or lost.
3. **Going after a slump.** One decision a slump; the rival's harder defense after it.
4. **Earlier reversals.** From 2032, the first two short, with new early causes.
5. **The checks.** The drift check with swings off and on; the runner's Swings line.
6. **Measure** against the commit before, then tests, smoke and docs.

*Built 2027-01-01.* Measured on 24 builder campaigns with booms and slumps on and off: some rival moves 10% in 64% of five-year spans (1% off) and 20% in 15% (0% off); at most 9% of countries change their leading rival; #1 is reached in 23 either way, won in 10 (9 off) and lost at least once in 15 (18 off). The drift check passes both ways. The first reversal comes in 2035 (2043 before). The screenshots found two faults no test would: a boom's end and its bust told on the same day
(a bust now waits a year), and the last page's facts missing unless it led the page. The #1 contest was already past its
target (35–65% of campaigns losing #1) before this session (18 of 23 that reached it
lost it with booms off, 15 with them on); a retune was suggested to the designer.

### 2.50 Build Plan: The World Championship, Played (GDD v1.58)

1. **The tournament.** `src/sim/championship-play.ts`: it opens with the offseason (`live`), and the `playChampionship` action
   plays a round, up to the final, or to the end. Scores, kinds of match, groups, the final in parts.
2. **The choice.** `pickHost` takes a size and a format; the bill, the bids and the savings follow.
3. **Prime time and tiredness.** Fans change at once; `tiredPlayers` is read by the match engine.
4. **The screen.** `TournamentScreen.tsx`, opened by `App.tsx` whenever a tournament is under way and the player is on the map.
5. **Measure** against the commit before, then tests, smoke and docs.
6. **The championship's deals** (broadcast, sponsors): `src/sim/championship-deals.ts`, offered with the bids, signed by `pickHost`.

*All six steps built 2027-01-01.* Measured on the same 28 builder campaigns of 300 turns as before: the championship is founded
12 turns sooner (turn 97, from 109). Fans differ by 1–2% at the median (single campaigns by −17% to +17%). #1 is reached in 25 (24 before), lost at least
once in 20 (18) and won in 5 (4). Of 326 tournaments a top-four seed won 42% and the flagship's country 15. Prime time, as the bots pick it: 52%
of matches won fans, 31% lost them. The contest for #1 is still above its target; its retune stays a suggestion of its own. The screenshots found
an unreadable title and a front page dated a quarter early, both fixed.
With the deals (the same campaigns): #1 reached in 25, lost at least once in 18, won in 5; tournaments called off 9, from 17 before the session.


### 2.51 Build Plan: Stars (GDD v1.59)

1. **Worth.** `backing` gains `fans` and `income`, counted in `quarter.ts`; effects tripled, plus `home` and `income`. The flagship keeps what one
   star at full influence would do now (`starWorth`), so the card can say what to expect.
2. **Contracts.** `Player.contract`; wages follow it. `src/sim/star-stories.ts` settles the ones that end; the random moves and the keep card go.
3. **Stories.** `GameState.starStories` on its own random stream, a `starStory` landmark and cards told by `star`, one `starStory` effect.
4. **Leaving.** Half of the fans he won go with him.
5. **The screen.** Goals a season, fans and money on the Stars panel; both players' seasons on a story's card.
6. **Measure** against d22a220, then tests, smoke and docs.

*All six steps built 2027-01-01.* Measured on the same 28 builder campaigns of 300 turns: #1 is reached in 24 (25 before), lost at least once
in 15 (18) and won in 5 (5); fans differ by about 1% at the median from turn 150 (single campaigns by −18% to +17%). The contest is still at its upper
edge (62% of those that reached #1 lost it, 72% before; target 35–65%) and its retune stays a job of its own. In 14 campaigns: 61 stars each, 3.5 star cards a season
(4.05 before); 8 stars change clubs and 7 go abroad a campaign. A backed star has earned back the price after
four seasons (median, wages not counted) and holds about 5% of the country's casual fans after five. Found by measuring: bots paid 280 of 289
contract demands because a wage followed running costs, a fifth of what a star earns a professional league; it now follows income there (53–80% in
each tier). Also fixed: World Championship records saved one field out of order (from 2.50).

### 2.52 Build Plan: Traditions with a Story (GDD v1.60)

1. **Places.** `culture.places` by the seat league's tier, one of each story kind; the other kinds are facts with no card, no decay and no weight.
2. **Effects.** One of its own for each kind, counted in `quarter.ts`; the protection is shared out between name, Hall and ground.
3. **Stories.** Questions, answers and endings on the tradition itself, a `traditionStory` landmark, cards told by `tradition`, one `traditionStory` effect.
4. **Loss and return.** Lifelong fans lost by age; the same facts bring the same tradition back.
5. **The screen.** What each has brought and what can end it on the Rulebook page; facts in the Almanac.
6. **Measure** against b9895e6, then tests, smoke and docs.

*Built 2027-01-01.* Steps 1–6 done; save format 44. 28 builder campaigns of 300 turns against the same seeds at b9895e6: casual fans +0.5%
and lifelong fans −1.0% at turn 300 (medians), 0.56 tradition cards a season (3.7 before), no invalid state and every save byte-identical after
loading. The #1 contest rose to 21 of 24 (15 of 24 before); four runs with nearby settings gave 72–88%, so it is not one setting.
Protection was split 60/20/20 after 40/30/30 left the world less sheltered than before; decay went from 5% to 4% a year and naming rights
wear a ground half as much, since a ground lived under ten years. Bots answer by what a card says; none waits or builds around a ground, so those
two answers are covered by tests and the smoke only.

### 2.53 Build Plan: Fans, Family and Lives (GDD v1.61)

1. **Fan news.** `src/sim/fan-news.ts`: what a landmark means to a regular (city, country, world), held for a year, and up to four kept as memories.
2. **Goodbyes.** A `regularLeft` landmark, two cards, and a successor with a tie to the one who left.
3. **The family.** Who speaks and what they care about come from the seed; going against them is read from the landmarks, never saved. The child's story starts close or distant.
4. **A fan's request.** A fourth kind in `lifeStories`.
5. **The screen.** The family's line at each decision, its card on Your Sport, People in the Almanac, one `Portrait` placeholder.
6. **Words,** about 200 lines. **Measure** against 5ad9d1e, then tests, smoke and docs.

**Built 2027-01-01.** All six steps. Save format 45. New: `src/sim/fan-news.ts`, `src/sim/fan-cards.ts`,
`src/renderer/src/people/`, `src/renderer/src/fans/words.ts`, `src/main/people-smoke.ts`, `tests/people.test.ts`.
28 builder campaigns against 5ad9d1e: median fans at turns 100–300 unchanged (0.1% at most); #1 lost at least once in
20 of the 23 that reached it (21 of 24 before), so the contest still needs its own retune (target 35–65%).

### 2.54 Build Plan: The Fight for #1, Retuned (GDD v1.62)

1. **Facts.** Ablations near #1 and the same campaigns on older versions: the loss rate rose from 57% to 81% across GDD v1.52–1.61, no single session to blame.
2. **Numbers.** `nearTop.peakRatio` 1.005 → 0.98, reclaim `sharePerQuarter` 0.005 → 0.003, world program `turnover` standard 1 → 0.9 and generous 0.8 → 0.7.
3. **Why it was lost.** `src/sim/top-fight.ts` counts what each cause moved, a year of it in `GameState.topFight`; `facts.topLoss` on the card; `LossCauses.tsx`.
4. **Every loss told.** The big card `sport-dethroned-again` while the front page rests.

**Built 2027-01-01.** All four steps. Save format 46. Tuned on 56 campaigns (57%, 35 won), then confirmed on 48 with unused
seeds: 26 of 48 lost #1 before the win (54%), 32 won, tiers 2–5 in years 4.5 / 7.8 / 17.5 / 37.8. Harder countries 6 of 10 won.
Drift check passed: leader changes 6% (8% with booms and slumps, limit 10%), 66% of five-year spans (target 50–75%).
Rejected: reclaims alone (64%), and a smaller World Cup as well (45%, 45 of 56 won: too easy).

### 2.55 Build Plan: Your Sport, the Family's Scrapbook (GDD v1.63)

1. **The reader.** `src/sim/story-book.ts`: candidates from the landmarks, each year's weightiest (config `storyBook`), cut into chapters. Never saved, no rule reads it; `TurnSnapshot.storyBook`. The retrospective's timeline is gone.
2. **The page.** `src/renderer/src/sport/`: `SportScreen` (three tabs), `StoryBook`, `Picture` and `drawings.ts` (objects only, drawn in code), `words.ts`. The hand is Patrick Hand, bundled (SIL Open Font License).
3. **What moved.** The overview dialog is the Leagues tab alone, with the focus slots on top; the family card is in the Almanac only; the book opens the retrospective.

**Built 2027-01-01.** All three steps, no save format change. On the real jaapeli campaign (46 years): 17 events in six
chapters. On the smoke's 87-year campaign: eight chapters, 25 events.

### 2.56 Build Plan: Introductions and the Offseason's Pages (GDD v1.64)

1. **What waits.** `src/renderer/src/offseason/matters.ts` (pure): each matter's page, state (`now`, `can`, `quiet`) and line; `needAnswer` is what Next Turn waits for. A gate on screen only: `endTurn`, the bots and the tests keep the silent defaults. `ChampionshipSnapshot.usual` is the host `settleHost` would pick.
2. **The pages.** `OffseasonScreen.tsx`: four pages, all mounted. The agreement and the host are one click; the levers and the directors' candidates are behind a button; long lists show three; the rule review replaces the list.
3. **The notes.** `src/renderer/src/notes/`: twelve notes, what is closed kept on the computer, never in a save.

**Built 2027-01-01.** All three steps, no save format change and no balance numbers.

---

## 3. Design Prerequisites (GDD Gaps That Block the Build)

These come from the GDD review. Items 1–4 must be specified before Phase 0 implementation begins.

| # | Gap | Why it blocks | Suggested direction |
|---|---|---|---|
| 1 | ~~**Genome mechanics**~~ | **Resolved 2026-09-12** — see GDD Sport Genome | ~10 discrete trait axes; accessibility traits drive casual conversion, depth traits drive hardcore; rival similarity eases casual, hinders hardcore; identity vs. rule traits |
| 2 | ~~**PP income source**~~ | **Resolved 2026-09-12** — see GDD PP Income | Base income from Fandom Score (diminishing returns) + moment bonuses as clickable map pickups; tier-scaled costs; quarterly sim step; turn length set by PP tier |
| 3 | ~~**Spread model**~~ | **Resolved 2026-09-12** — see GDD Spread Model | Only casual exposure crosses borders; proximity/language/media channels; focus slots; cold launches cost more; country-level granularity |
| 4 | ~~**Story → mechanics link**~~ | **Resolved 2026-09-12** — see GDD Event System | Moments + decision cards from recorded facts; closed effect vocabulary; decisions capped per turn; pickups auto-collect; negative events scale with tier |
| 5 | ~~**Fandom share definition**~~ | **Resolved 2026-09-12** — see GDD Fan Model | Three buckets (uninterested / casual / hardcore); hardcore exclusive and sticky; Fandom Score = hardcore + weighted casual |
| 6 | ~~**Rules-evolution trade-offs**~~ | **Resolved 2026-09-12** — see GDD Rules Evolution | PP cost, seasonal window, 1/year; backlash scales with hardcore base and rule age; global rules; proposals from player, broadcasters, sponsors, league directors (renamed from commissioners in GDD v1.11) |
| 7 | ~~**Turn anatomy**~~ | **Resolved 2026-09-12** — see GDD Turn anatomy | 5-step turn; per-tier targets for markets, slots, pickups, cards, real time; anchor starts with founding amateur league; league attention via map signals + seasonal windows + crisis cards (no inbox) |
| 8 | ~~**Campaign length & replay**~~ | **Resolved 2026-09-12** — see GDD Campaign length | ~10–15 hr to first win; anchor country + genome as replay levers; anchor difficulty rating + Easy/Normal/Hard; multiple save slots, no ironman |
| 9 | ~~**Late-game pressure**~~ | **Resolved 2026-09-12** — see GDD Late-Game Pressure | Anchor resentment; generational hardcore turnover; rising running costs by league tier; rivals defend hardest near #1 |
| 9b | ~~**Rival AI**~~ | **Resolved 2026-09-12** — see GDD Rival AI | Real-world sports as rivals (present-day start; 7 sports + combat sports bucket + passive "other"); defense budgets; per-country escalation ladder; closed countermove list; rival-vs-rival later |
| 10 | ~~**Delegation**~~ | **Resolved 2026-09-12** — see GDD Delegation | Standing policies with per-country overrides; window business surfaces only in focus countries; trait-driven commissioners in Phase 1 (renamed league directors in GDD v1.11; the player is commissioner of the flagship); player can always intervene |
| 11 | ~~**Showing the sport**~~ | **Resolved 2026-09-12** — see GDD Showing the sport | Rulebook page with dated amendments (Phase 0); field diagram (Phase 1); player-made logo/ball/kit + 9x16 image export (Phase 2) |
| 12 | ~~**Real vs. fictional world**~~ | **Resolved 2026-09-12** — see GDD Rival AI and Map and markets | Real sport names; generic/fictional leagues, governing bodies, tournaments, teams, players; all real-world-facing names in one moddable data file. Markets follow sports-body conventions; Natural Earth de facto boundaries with neutral hatching for contested areas. Get a legal check before the Steam page |
| 13 | **Standard production gaps** | Needed before Early Access | Onboarding/tutorial, UI information architecture, difficulty, audio, accessibility, localization, price/DLC, target audience, competitor analysis, playtest plan with success metrics |

As of 2026-09-13, items 1–12 are resolved in the GDD, along with all original parking-lot items.
Item 13 is resolved except commercial decisions (deferred by choice), competitor analysis
(research), and music (postponed). The win-hold measure was confirmed in balance runs on
2026-09-18: 36 turns at tier 5 (GDD v1.7), retuned to 30 on 2026-09-19 when the hold became a
contest (GDD v1.8).

---

## 4. Stack Decision & Rationale

### 4.1 Chosen: TypeScript + Electron

Ranked reasons, weighed for an AI-steered solo project:

1. **The AI can verify its own work.** During development the game runs as a normal web page. The
   AI can open it in a browser, click through screens, take screenshots, and read the console —
   often fixing bugs before the developer sees them.
2. **One language removes logic↔UI bridge bugs.** Simulation and UI share one type definition for
   every data structure. A renamed field fails the build instead of showing `undefined` in a panel.
   Critical for a game this data-dense.
3. **Mistakes are caught before playtesting.** TypeScript's checker rejects many AI errors before
   the game runs.
4. **Hot reload.** UI changes appear in about a second, without restarting or losing game state.
5. **Balance batch speed.** Loop-heavy simulation runs many times faster than Python, so batches of
   hundreds or thousands of campaigns stay practical.
6. **Steam Deck / Linux works.** Electron bundles its own Chromium, so it runs under Proton and
   natively.
7. **Free browser demo** from the same codebase — a marketing lever for a hook-driven game.
8. **Packaging rarely triggers antivirus.**
9. **Familiarity carries over.** Existing PixiJS/HTML/CSS experience applies directly.

**Accepted costs:** Larger download (~150–250 MB; irrelevant on Steam), scheduled Electron
upgrades (Section 8), Steam overlay configuration quirks, npm dependency noise.

### 4.2 Rejected Alternatives

| Option | Why not |
|---|---|
| **Python + pywebview** (previously used stack) | AI can't easily see or click the running UI (it depends on the Python bridge). Logic↔UI mismatches go undetected. Errors surface during play. Balance batches much slower. **WebView2 does not work under Proton**, so Steam Deck breaks by default. PyInstaller builds are commonly flagged by antivirus (Nuitka is better, not immune). Steamworks bindings have a smaller community. No browser demo path. Microsoft auto-updates WebView2 on players' machines, outside developer control |
| **Godot 4 + C#** | Editor-centric work (asset import, scenes, export setup) that AI can't fully do through text. Frequent Godot 3 vs. 4 API confusion from AI. Developer must describe visual problems to the AI. C# projects can't export to web in Godot 4 (at time of evaluation). Viable runner-up if console/mobile ports become firm goals |
| **Godot 4 + GDScript** | Godot's editor friction plus weaker AI fluency and runtime-only errors |
| **Unity** | Most editor-bound; hardest to steer purely through AI; heavy; licensing-trust concerns. Only justified for firm mobile/console plans |
| **Unreal** | Overkill for a 2D, UI-heavy sim |
| **Bevy / Rust** | UI tooling too immature for a UI-dominant game |
| **GameMaker** | Weak for data-heavy UI |
| **Tauri** | Uses the OS webview; WebKitGTK on Linux/Steam Deck is inconsistent. Electron's bundled Chromium is predictable |

**What Python still does best:** balance-data analysis (pandas, notebooks). It stays in the
toolkit for analysis scripts, not the shipped game (Section 9.3).

---

## 5. Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│  Electron main process                                          │
│   - window management, file I/O for saves                       │
│   - Steam adapter (the ONLY file that touches steamworks.js)    │
└───────────────┬─────────────────────────────────────────────────┘
                │
┌───────────────▼─────────────────────────────────────────────────┐
│  Renderer (UI)                                                  │
│   React screens + Tailwind  ·  PixiJS map  ·  GSAP moments      │
│   Zustand store (what the screen currently shows)               │
└───────────────┬─────────────────────────────────────────────────┘
                │ Comlink (worker calls look like normal functions)
┌───────────────▼─────────────────────────────────────────────────┐
│  Web Worker: SIMULATION CORE (pure TypeScript)                  │
│   - deterministic; seeded RNG; plain data in → plain data out   │
│   - no UI, no DOM, no Electron, no Steam imports                │
└───────────────┬─────────────────────────────────────────────────┘
                │ same code, different host
┌───────────────▼─────────────────────────────────────────────────┐
│  Node CLI: HEADLESS RUNNER                                      │
│   - batch campaigns for balance → CSV/JSON output               │
│   - analyzed with Python/pandas or DuckDB                       │
└─────────────────────────────────────────────────────────────────┘

Content (YAML: events, genome traits, countries, sponsors)
   → validated by Zod schemas at build/load → consumed by sim core
```

**Core principles:**
- The simulation core imports nothing from the UI, Electron, or Steam.
- All balance numbers live in content/config files, never hardcoded.
- The simulation is deterministic: the same seed and inputs produce the same campaign.
- The UI updates once per turn from a simulation snapshot rather than continuously.

---

## 6. Technology Stack

### 6.1 Summary

| Layer | Pick | Purpose |
|---|---|---|
| Project setup / dev server | **electron-vite** | Instant reload while developing |
| Packaging | **electron-builder** | Builds the Steam-ready app directory |
| UI framework | **React** | Panels, tables, menus, tooltips |
| Styling | **Tailwind CSS** (fully custom theme) | UI look via design tokens |
| Map & animation rendering | **PixiJS v8** | Heatmap map, effects, particles |
| Map projection & data | **d3-geo** + **world-atlas** (Natural Earth) + **mapshaper** | Country shapes and flat-map projection |
| Map pan/zoom | **pixi-viewport** | Smooth navigation |
| React ↔ Pixi | **@pixi/react** | Embeds the map in React screens |
| Choreographed moments | **GSAP** (now fully free, including plugins) | Tier-ups, championships, inductions |
| Sim threading | **Web Worker + Comlink** | Simulation off the UI thread |
| UI state | **Zustand** | Lightweight store |
| Tables & long lists | **TanStack Table + TanStack Virtual** | Sortable, virtualized rosters |
| Menus, dialogs, tooltips | **Radix UI** (unstyled) + **Floating UI** | Accessible primitives; nested tooltips |
| Charts | **D3** drawing SVG | Custom almanac-style charts |
| Content format | **YAML** | Human-friendly event/trait writing |
| Content validation | **Zod** | Catches bad content at load with clear errors |
| Localization | **i18next** | Strings in files from day one |
| Randomness | **pure-rand** (seeded) | Deterministic simulation |
| Player names | **Faker** locales (curated) | Country-appropriate names |
| Saves | **JSON + Node zlib** | Compressed, versioned saves; main-process gzip, no additional dependency |
| Audio | **Howler.js** | Music and SFX |
| Unit tests | **Vitest** | Simulation tests |
| End-to-end tests | **Playwright** (Electron mode) | AI drives the real game, screenshots, smoke tests |
| Type checking | **TypeScript strict mode** | Catches errors before running |
| Lint/format | **Biome** | One tool instead of ESLint + Prettier |
| Crash reporting | **Sentry** (Electron SDK) | Player crash reports with context |
| Steam | **steamworks.js** (fallback: **steamworks-ffi-node**) | Achievements, leaderboards, cloud, overlay |
| Fonts | **Fontsource** (bundled locally) | Offline-safe typography |

### 6.2 Key Choices Explained

**UI framework — React.** Largest AI training corpus and component ecosystem. Known pitfall
(excessive re-renders) is minor in a turn-based game where the UI updates per turn.
*Considered:* Svelte 5 (AI frequently mixes Svelte 4 and 5 syntax — the same version-confusion
problem avoided by skipping Godot), Solid and Vue (less AI fluency, smaller ecosystems).

**Map rendering — PixiJS.** Smooth pan/zoom and animated heatmap effects fit the stylized direction.
*Considered:* plain SVG + D3 (simplest hover/click, weaker for heavy effects — acceptable fallback),
Three.js globe (excellent for vertical-video key moments; optional later, not the main map),
deck.gl/MapLibre (dashboard aesthetic conflicts with illustrated art direction).
**Design note:** Microstates (Singapore, Malta, Caribbean islands) are too small to click. Plan
markers or a zoom treatment early.

**Animation — GSAP.** Timeline sequencing suits choreographed key-moment screens, and it animates
both DOM and Pixi objects. *Optional additions:* Motion (everyday UI transitions), Rive
(interactive artist-made vector animation — strong fit with an illustrator), Lottie (After Effects
exports).

**Content — YAML + Zod.** Content lives in files, not code. YAML supports comments and multi-line
text for event writing. Zod validates every file at load, turning AI typos into clear errors
instead of silent mid-campaign bugs. Also makes future modding nearly free.

**Story text.**
- *Primary:* custom event templates (conditions → text → choices → effects).
- *Headline variety:* Tracery-style grammars, **English-only flavor text** — grammar-assembled
  sentences break localization.
- *Optional:* Ink (inkjs) only if events grow into multi-step branching storylines.

**Localization — i18next from day one.** Near-zero cost now, painful retrofit later. Use its
plural/gender handling; never concatenate sentence fragments.

**Seeded randomness.** Every roll goes through one seeded generator so any campaign is reproducible
("seed 4471 collapses the anchor league in year 12").

**Player names — Faker.** Head start on names for dozens of locales; coverage varies, so curate and
fill gaps.

**Saves.**
- Compressed JSON (gzip through Node's built-in zlib in the Electron main process).
  Implemented 2026-09-26: `.sfsave` files wrap simulation format 7 in session format 1,
  preserving country history and pinned country. Existing plain JSON saves still import.
  This replaces the proposed fflate dependency; a future browser port will need a browser codec.
  Format 7 adds pending events, recent receipts, cooldowns and temporary local effects;
  format 6 migrates without replaying old landmarks as new rewards.
- Every save carries a format version, with migration steps so Early Access saves remain loadable.
- Atomic writes: write to a temp file, then swap, so a crash mid-save can't corrupt a campaign.
- Steam Cloud sync is deferred with Steam integration; current files are local.
- Never use formats that break when code changes.

### 6.3 Avoid List

| Avoid | Reason |
|---|---|
| Phaser or other full game frameworks | Competes with React for control of the screen; PixiJS already covers rendering |
| Pre-styled component kits (MUI, Ant Design, Chakra, default shadcn) | Instantly reads as a business web app |
| Additional native modules (e.g., `better-sqlite3`) | Each one reintroduces Electron-upgrade breakage; steamworks.js should be the only one |
| Redux | Excess boilerplate for a turn-based game |
| Remote fonts, CDNs, any online content in the game window | Must work offline; required for Steam overlay security posture (Section 8.4) |
| Generic icon packs as the primary visual language | Fine as placeholders; erodes illustrated identity if kept |

### 6.4 Adoption Timeline

| When | Add |
|---|---|
| **Phase 0 (day one)** | electron-vite, React, TypeScript strict, Biome, Git, PixiJS + d3-geo + world-atlas, Zustand, Web Worker + Comlink, Zod + YAML, pure-rand, Vitest, i18next |
| **Once the game is playable** | steamworks.js with a test achievement, Steam overlay in a packaged build |
| **As matching systems are built** | TanStack Table/Virtual (league sim), Radix + Floating UI (business layer), D3 charts, Faker names, GSAP key moments, save versioning/migrations |
| **Before Early Access** | Playwright smoke tests, Sentry, Howler audio, electron-builder packaging for Steam |
| **Optional / later** | Motion, Rive or Lottie (with an artist), Three.js globe moments, Ink, DuckDB balance analysis |

---

## 7. AI-Steered Development Workflow

**What the AI handles:** implementation, tests, running the game, screenshots via browser/Playwright,
reading errors, packaging.

**What stays with the developer:**
- Design decisions and playtesting — AI can build a system but can't judge whether it's fun.
- Recognizing loops: if the AI has tried three fixes for the same bug, stop it and ask it to
  explain the root cause before changing anything else.
- Judging balance through headless-runner output (e.g., "anchor collapse rate across 500 campaigns")
  rather than reading code.

**Safety nets:**
- **Git from day one.** Every AI change is reversible.
- **`CLAUDE.md` with architecture rules** (Section 10) to prevent drift across sessions — the
  largest long-term risk for a developer who doesn't read code.
- **Headless runner and tests early.** Catches plausible-looking but wrong balance math.
- **Pinned versions, deliberate upgrades** (Section 8).

---

## 8. Electron & Steam Version Policy

### 8.1 How Electron Updates Work

- Electron ships a new major version **every 8 weeks**, aligned with Chromium.
- Only the **latest three stable majors** are supported (~6 months of support per version).
- Changed/removed functionality is kept for at least two major versions when possible.
- **Nothing updates on players' machines on its own.** Players run exactly the Electron version
  that was shipped.

### 8.2 Where Problems Actually Come From

1. **Large upgrade jumps** stack many breaking changes (window behavior, fullscreen, file paths,
   startup).
2. **Chromium rendering changes** can affect PixiJS performance, font rendering, and especially
   the **Steam overlay**, which hooks into graphics and is already fragile in Electron (known
   issues: white overlay, video elements breaking it, Linux overlay problems).
3. **External forces** — OS updates, GPU drivers, SteamOS changes, packaging/signing tool
   requirements — can force an upgrade at an inconvenient time.
4. **AI traps:** writing code for the wrong Electron version (e.g., the long-removed `remote`
   module), or "helpfully" running `npm update` / installing the latest Electron mid-task.
5. **Steam library maintenance.** steamworks.js is built on Node-API (`napi6`), which stays
   compatible across Electron versions, so version *matching* is rarely a problem. The real risk is
   stagnation: the last npm publish is **0.4.0 (August 2024)**; repository commits continued
   through September 2025 without a new release. Achievements, leaderboards, and cloud saves are
   long-stable on Valve's side, so this is acceptable for now. **Fallback:** `steamworks-ffi-node`,
   or fork and build steamworks.js (requires Rust + CI).

### 8.3 Upgrade Rules

1. **Pin exact versions** of Electron, steamworks.js, PixiJS, and electron-builder. Commit the
   lockfile.
2. **Never upgrade** Electron or the Steam library unless explicitly requested. Never run
   `npm update` unprompted.
3. **Upgrade on a schedule:** roughly every 6 months or at milestones, jumping 2–3 majors.
   **Never within a month of a launch, sale, or major update.** Freeze versions before Early
   Access and before 1.0.
4. **Always upgrade on a Git branch.**
5. **Run the upgrade checklist** (automate via Playwright where possible):
   - Game launches
   - Steam overlay opens (Shift+Tab)
   - Test achievement unlocks
   - Save/load works; Steam Cloud syncs
   - Fullscreen and resolution changes work
   - A key animated moment screen renders correctly
   - Runs on Steam Deck
   - Mac build launches (if shipping Mac)
6. **Isolate Steam** behind a single adapter file so a library swap is a contained job.

**Expected cost with this policy:** a few hours, about twice a year. **Without it:** a large,
painful catch-up upgrade, likely at a bad time.

### 8.4 Security Posture

- The Steam overlay requires `contextIsolation: false` and `nodeIntegration: true`, and
  `electronEnableSteamOverlay()` called at the end of `main.js`. This is acceptable **only
  because the game never displays remote content.**
- **Never load online content in the game window** (remote news feeds, embedded web pages,
  downloaded mods that execute code).
- **Open all external links** (Discord, wiki, store page) in the system browser.
- Given the above, running a no-longer-supported Electron version is low risk for this offline
  game.

### 8.5 Contrast With the Rejected pywebview Approach

| | Electron | pywebview (WebView2) |
|---|---|---|
| Who controls the engine version | Developer | Microsoft |
| Upgrades require developer work | Yes | No |
| Engine can change without a game update | No | Yes |
| When an engine change breaks something | Found during planned upgrade testing | Found by players first |

---

## 9. Quality, Testing & Balance

### 9.1 Automated Testing
- **Vitest:** simulation rules (e.g., "a league with negative cash for 3 seasons drops a health
  tier").
- **Playwright (Electron):** launches the real game, clicks through screens, captures screenshots;
  also runs the upgrade checklist.
- **TypeScript strict + Biome:** checks run every session before a change is considered done.

### 9.2 Content Validation
All YAML content is validated by Zod schemas. Invalid content fails loudly with the file name and
field.

### 9.3 Balance Workflow
1. Headless Node runner executes N seeded campaigns with strategy bots that use only legal player
   actions (Section 2.1).
2. Results written to CSV/JSON.
3. Analyzed with Python + pandas (notebooks) or DuckDB.
4. Target metrics tracked per build, for example: anchor collapse rate, time to each PP tier,
   genome diversity of winning runs, late-game win certainty, rival share over time.

### 9.4 Crash Reporting
Sentry Electron SDK captures crashes with context. Disclose it in the privacy policy and provide
an opt-out.

---

## 10. Proposed `CLAUDE.md` Rules

To be copied into `CLAUDE.md` when the repository is created:

```markdown
## Architecture
- The simulation core is pure TypeScript. It must never import UI, DOM, Electron, or Steam code.
- The simulation is deterministic. All randomness goes through the seeded RNG. No Math.random().
- All balance numbers live in content/config files, never hardcoded in logic.
- All game content is YAML validated by Zod schemas.
- All player-facing strings go through i18next. Never concatenate sentence fragments.
- All Steam calls go through the single Steam adapter file.

## Versions
- Electron, steamworks.js, PixiJS, and electron-builder are pinned to exact versions.
- Never upgrade dependencies or run `npm update` unless explicitly asked.
- Dependency upgrades happen only on a dedicated git branch and must pass the upgrade checklist.
- Do not add native Node modules.

## Security
- Never load remote content in the game window.
- Open external links in the system browser.

## Saves
- Every save includes a format version. Format changes require a migration step.
- Saves are written atomically (temp file, then swap). Never use formats that break when code
  changes.

## Workflow
- Run type check, Biome, and tests before declaring a change done.
- For UI changes, run the game and screenshot the affected screen.
- If a bug survives three fix attempts, stop and explain the root cause before trying again.

## Avoid
- Phaser, Redux, pre-styled component kits (MUI/Ant/Chakra/default shadcn), remote fonts/CDNs.
```

---

## 11. Commercial Plan

### 11.1 Positioning
- **Primary audience:** strategy players (Plague Inc, Rebel Inc fans), *not* sports-management
  fans. The invented sport requires no real-sports knowledge — a strength.
- **Why not lead with sports management:** Football Manager fans expect to run a club; this game
  operates at the level of the whole sport. Marketing to both dilutes the message.
- **Hook:** "I invented a sport and it overtook soccer."

### 11.2 Market Context
- A quick search found no direct "invent a sport and spread it globally" competitor on Steam
  (closest: promotion builders such as *Pound for Pound*, and *Pro Wrestling Sim*'s editor).
  A thorough Steam tag sweep is still needed.
- Precedent: Plague Inc began as one person's evenings-and-afternoons project (released May 2012).
  *Plague Inc: Evolved* (PC/console) has sold 2M+ copies, though most of the franchise's success
  came from mobile.
- Management/sim niches on Steam tend to have demand exceeding quality supply.
- Typical indie games on Steam sell in the hundreds to low thousands of copies.

### 11.3 Realistic Outcome Ranges
(assuming polished execution, demo, Next Fest, and consistent short-form marketing)

| Outcome | Copies | Notes |
|---|---|---|
| Solid | 10k–50k | At $19.99–24.99 |
| Breakout | 100k+ | Requires a viral moment; plausible given the hook, not plannable |
| Net per copy | ~$8–12 lifetime | After Steam's cut, regional pricing, discounts, refunds |

### 11.4 Marketing Levers
- **9x16 key-moment screens** (GDD standing discipline) for short-form video.
- **Free browser demo** of Phase 0/early builds (itch.io).
- **Shareable sport identity:** procedural rulebook/field diagram/logo (see Section 3, item 11).
- **Early Access** suits a systems-driven sim.
- **Steam Next Fest** with a demo.
- **Steam Deck Verified** status helps strategy/sim sales.

### 11.5 Validation Before Committing Years
1. Publish a Steam page early (capsule + short hook trailer) and track wishlist conversion. Target
   **7–10k+ wishlists by launch at minimum**.
2. Post short videos of the Phase 0 prototype to test whether the hook lands.
3. Consider a free public browser build of Phase 0.

---

## 12. Risk Register

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Development length (4–9 yrs at spare-time pace) leads to burnout, market shift, or imitators | High | High | Phase 0 slice; early Steam page; Early Access |
| Genome choices feel cosmetic | Medium | Critical | Specify affinity model before building (Section 3) |
| Story content volume underestimated | High | High | Budget 300–800 templates; grammar variety for English flavor; time limit per phase |
| Player sim depth becomes a time sink | High | Medium | Build only depth that stories consume |
| Late game lacks stakes / snowballs | Medium | High | Global pressure source (Section 3, item 9); track late-game win certainty in balance runs |
| Micromanagement at scale | Medium | Medium | Deep management only at the flagship (the player's seat); elsewhere standing policies and league directors |
| steamworks.js stagnates | Medium | Medium | Steam adapter isolation; steamworks-ffi-node fallback |
| Steam overlay breaks after Electron upgrade | Medium | Low–Medium | Upgrade checklist; scheduled small upgrades |
| Architecture drift across AI sessions | High | High | `CLAUDE.md` rules; tests; headless runner; Git |
| Trademark exposure (World Cup, Olympics, league brands) | Medium | High | Fictional names throughout |
| Single-campaign structure hurts replay reviews | Medium | High | Anchor-country and genome choice as replay levers in main mode |
| Positioning dilution (strategy vs. sports-management audiences) | Medium | Medium | Market as strategy-first |

---

## 13. Next Steps

1. ~~**Resolve design prerequisites 1–4**~~ — done 2026-09-12 (GDD v1.1), along with items 5–12.
2. ~~Define Phase 0 exit criteria in measurable terms.~~ — done 2026-09-13 (Section 2.1).
3. Create the repository: Git, electron-vite + React + TypeScript strict, Biome, Vitest, and
   `CLAUDE.md` from Section 10.
4. ~~First technical proof: Steam test achievement + overlay~~ — deferred 2026-09-13 until the
   game is playable.
5. Build the headless runner and seeded RNG before any UI polish.
6. Stand up the Steam page once Phase 0 has a presentable map.
7. Compile the real-world dataset (AI research session, sources file, tagged estimates) alongside
   the genome and spread work, which proceeds on invented placeholder countries. The developer
   spot-checks ~10 key markets before the data feeds balance runs.

---

## Appendix A — GDD Review Summary

### Pros (concept)
- Distinctive, easily pitched hook in a seemingly open niche.
- Proven spread/heatmap fantasy applied to a theme that fits it.
- No real-sports knowledge required.
- Turn pacing mirrors the inventor-to-operator arc.
- Anchor-country loss condition creates meaningful attention tension.
- Rivals that defend (not hunt) fit the theme and reduce AI cost.
- Built-in marketing via the 9x16 key-moment discipline.
- Dry almanac humor is cheap to produce and hard to copy.

### Cons (concept as designed)
- Plague Inc (short, replayable) and Football Manager (deep, long) references pull in opposite
  directions; single-campaign structure undercuts replay.
- Deep player sim with low direct player agency.
- Late game risks having no stakes.
- Turn compression thins stories out exactly when scale peaks.
- Per-country cash management scales into micromanagement.
- Currency terms conflated (country popularity, PP, fandom share); venue attendance feeding
  popularity conflicts with "Cash does not feed back into PP."
- Deferring black-hole analysis leaves obvious risks unmanaged.

### What the GDD does well (craft)
- Testable north star and a clear filter for features.
- Dependency-based phasing that suits spare-time development.
- Tiered simulation depth as the answer to scale.
- Both good-run and bad-run textures described.
- Disciplined scope instincts (scripted tournaments, lightweight national teams).
- Explicit parking lot; design separated from build planning.
- Minor housekeeping: "Section 7 Notes" references numbering the GDD doesn't use.

---

## Appendix B — Sources

- [Electron Releases / timelines](https://www.electronjs.org/docs/latest/tutorial/electron-timelines)
- [New Electron Release Cadence](https://www.electronjs.org/blog/8-week-cadence)
- [Electron release schedule](https://releases.electronjs.org/schedule)
- [Electron end-of-life dates](https://endoflife.date/electron)
- [ceifa/steamworks.js](https://github.com/ceifa/steamworks.js/) · [Cargo.toml](https://raw.githubusercontent.com/ceifa/steamworks.js/main/Cargo.toml) · [commits](https://github.com/ceifa/steamworks.js/commits/main) · [overlay issues](https://github.com/ceifa/steamworks.js/issues?q=is%3Aissue+electron+overlay)
- npm registry data for steamworks.js (registry.npmjs.org/steamworks.js)
- [Electron Integration – steamworks.js (DeepWiki)](https://deepwiki.com/ceifa/steamworks.js/6.1-electron-integration)
- [steamworks-ffi-node](https://dev.to/arty_prof/steamworks-ffi-node-a-steamworks-sdk-library-for-javascript-game-frameworks-15h1) · [overlay docs](https://github.com/ArtyProf/steamworks-ffi-node/blob/main/docs/STEAM_OVERLAY_INTEGRATION.md)
- [philippj/SteamworksPy](https://github.com/philippj/SteamworksPy)
- [WebView2 on Linux+Proton discussion](https://github.com/MicrosoftEdge/WebView2Feedback/discussions/3076) · [issue #3127](https://github.com/MicrosoftEdge/WebView2Feedback/issues/3127)
- [Steam discussion: WebView2 doesn't run under Proton](https://steamcommunity.com/app/3451970/discussions/0/669472405704577652/) · [WebView2 on Linux/Steam Deck](https://steamcommunity.com/app/3537690/discussions/0/592902882169193340/)
- [pywebview WebView2 initialization issue](https://github.com/r0x0r/pywebview/issues/1012)
- [PyInstaller antivirus false positives](https://www.pythonguis.com/faq/problems-with-antivirus-software-and-pyinstaller/) · [PyInstaller issue #6754](https://github.com/pyinstaller/pyinstaller/issues/6754) · [PyInstaller to Nuitka](https://dev.to/weisshufer/from-pyinstaller-to-nuitka-convert-python-to-exe-without-false-positives-19jf) · [MeCopy Steam discussion](https://steamcommunity.com/discussions/forum/0/6725643950984147994/)
- [Plague Inc: Evolved 2M copies (Ndemic)](https://www.ndemiccreations.com/en/news/140-plague-inc-evolved-goes-double-platinum-with-2-million-copies-sold) · [Plague Inc. (Wikipedia)](https://en.wikipedia.org/wiki/Plague_Inc.) · [Ndemic – About](https://www.ndemiccreations.com/en/18-about-us)
- [Indie game sales statistics 2026](https://www.steampageanalyzer.com/blog/indie-game-sales-statistics)
- [Pro Wrestling Sim on Steam](https://store.steampowered.com/app/1157700/Pro_Wrestling_Sim/) · [Sports management sim roundup (Mega Cat Studios)](https://megacatstudios.com/blogs/game-culture/be-like-coach-cat-ter-the-best-sports-management-simulation-games)
