# Sports Founder — Cheat Sheet

**Core Fantasy:** An underdog visionary turns a backyard game into a global religion, one earned
story at a time.

**Player Role:** The Naismith of your sport — inventor first, operator second, inventor identity
never fully retires (rules can always be revisited).

**Primary Loop:** Global layer splits Prestige (PP) income across the growth tracks (v1.44); country layer handles operator decisions
(sponsors, rules responses, rivalries).

**Turn Structure:** Every turn is one quarter, four turns a year, at every PP tier (v1.45; tiers
used to lengthen turns). A longer campaign is a feature: room for news. Turns always complete; league
health moves at most one step per turn, so collapse always gets a warning turn.
Turns stay turns (v1.25): a Play / Pause clock was built and dropped after playtest (choppy,
jarring stops). Next Turn stays, the date is the bottom bar's headline. After each turn its
decisions pop up one at a time as event windows over the map, in the order they happened. Once a
year the offseason screen opens on the season review, then all league business in one place
(stars, rules, promotions, the seat, the trophy; sponsors and TV later), prices against PP on hand.
Moments have weight (v1.26): minor ones are toasts; big ones (champion, new star, tradition born,
world championship, tier-up, #1) get a back-page window, and headlines a front page over a dimmed map
(flagship big moments become headlines at Minor Pro/Professional). Big moments come first and must be
collected before Next Turn.

**Win Condition:** #1 sport by global Fandom Score (hardcore + weighted casual fans, raw
population), held for X turns (30) at PP tier 5 — a turn below #1 or below tier 5 restarts the
hold. The hold is a contest: rivals defend hardest from just before #1 on, and about half the campaigns that
take #1 lose it at least once before winning; the news says what did it (v1.62). Rivals win ground back: near #1 they reclaim your
hardcore fans where they were the incumbent, and their quadrennial world championships lift them
everywhere for a year (v1.17). Play continues past the win: legacy goals, rivals can retake #1, anchor collapse no longer
ends the run, and a Retire option plays a final retrospective.

**Fan Model:** Per country, per sport: Uninterested → Casual (non-exclusive, churns) → Hardcore
(exclusive, sticky; lost only by demotion to casual through specific causes). Poaching is slow and
two-way: where a sport is strong, a few of another sport's hardcore fans demote to casual each
quarter and can then convert. The "other" bucket loses fans this way but never defends.

**Genome:** 10 discrete trait axes × 6 country attributes = affinity. Identity (locked): surface,
equipment, physical profile, field footprint. Rule (evolvable): contact, team size, match length,
scoring frequency, rules complexity, play structure. Each option carries its own accessibility
(wins casuals) and depth (wins hardcores) modifiers, conditioned on country attributes (numeric
conditions relative to the world's average country; every option must help and hurt in real
countries). Rival
similarity = weighted share of matching options. Every combination is legal.

**Countries:** Climate (Tropical / Arid / Temperate / Cold), wealth and urban density (real data →
0–1 via config curves), sport culture (derived from starting fans), media market (population ×
wealth), language (primary + optional secondary sphere), neighbors (land borders + sea links),
continent (6).

**Real-world data (built 2026-09-15):** 213 markets — FIFA's members minus Kosovo and Palestine,
plus Tuvalu, Jersey, Guernsey and the Isle of Man; the UK's four home nations, not the UK. World
Bank 2024 population, GNI per capita (Atlas) and urban share, national statistics offices filling
gaps; GeoNames land borders plus hand-listed sea links; 15 broad language spheres. Soccer/cricket
fan buckets from interest surveys ("very interested" → hardcore), gaps modeled on a named neighbour
and tagged; "other" bucket per-continent default with overrides. `content/sources.yaml` carries
every source and year and is validated at load. Soccer: grass, ball only, endurance, large,
incidental, large team, standard, low scoring, simple, continuous. Cricket: grass, bat, precision,
large, no contact, large team, long, high scoring, intricate, innings.

**Spread:** Casual exposure crosses borders via proximity, language, and media; hardcore is built
locally. Player pushes markets with limited focus slots (more at higher tiers).

**PP Income:** Base income from Fandom Score (diminishing returns) + story/milestone bonuses
collected as clickable map pickups. Costs rise per tier. All numbers in config.

**Business Layer:** Per-country cash. Gate (hardcore × wealth, venue-capped), TV (casual ×
media market), sponsors (reach × wealth); multi-year deals in offseasons, some with demands.
Flagship deals (v1.28): flagship only; no deal = a share of today's media line; a deal
locks a value set at signing (capped by PP tier) for 1–5 seasons; TV + sponsor slots by league
tier (main sponsor first; gear brand an option) + naming rights per famous or founding ground;
2–3 offers per open slot each offseason; renewal at market value with a loyalty edge; no early
exit except by breaking a demand. Demands: rule change, tier floor, seat lock, TV exclusivity;
they never block, doing the thing breaks the deal (forced breaches count): remaining value lost,
~a season's value in cash penalty, the partner shuns you. Demands raise offers; the gear brand is
demand-free and smallest. Naming rights on a famous or founding ground is a betrayal. Signed deals
survive rival countermoves; a lockout shrinks new sponsor offers, a rival broadcast deal leaves no
TV offers. Pay-TV fork = bigger, often exclusive TV offers; Free-to-Air = smaller, never
exclusive. No new cash spend yet; a full ordinary slate ≈ 100–120% of today's media line. Rule
demands move one rule one step by partner kind, and are rare: every slot always has an offer
without one, at most one per offseason, none while one is due. Bots take the best offer per slot.
Offseason screen Deals section; breach = big moment; partners invented; save format 20.
Clauses (v1.29): TV wants competitive balance (no runaway/foregone season), sponsors a star at
the seat, any partner fans not falling (0.5% tolerance); judged each season end: met = bonus and a bigger renewal
edge, two misses in a row = the partner walks (no penalty). Rule demands kept at half the chance.
Venues (v1.30): flagship only, levels 1–5; gate paid only up to capacity (a population share);
built with cash in the offseason over seasons, priced by the tier each level serves, upkeep when open; conversion boost fades when
overflowing; record crowds are fame facts, past level 3 offends famous venues; levels stay with
their country's league; promotion at the seat needs venue level 1/2/3 for Semi-Pro/Minor Pro/Professional,
and its review shows costs against capped revenue. Youth programs parked. Payroll (v1.30): flagship running cost splits into
operations + payroll (same total without stars); each star adds a wage rising with seasons as a
star and backed influence, shown in the Stars panel, never from skill (a contract's pay since v1.59).
Standing policies cut (v1.40); youth programs at the seat and in focus countries (v1.40: conversion and homegrown players drawn after a level opens, upkeep from league cash); flagship ticket pricing: cheap, standard or premium at the seat, set in the offseason; raising it demotes hardcore fans (v1.40) until the cap is measured.
Costs: payroll, operations, venues. Cash builds local hardcore via venues/youth, never PP. No
cross-country transfers; bailouts from the federation fund (v1.44; PP-funded before). Phase 0: gate + one media/sponsor line.

**Growth Tree:** Branching tree per category (~8–12 nodes), global nodes conditioned on country
attributes, exclusive forks, no refunds, cost = PP income per quarter × the node's quarters of income
(Grassroots 3–6, Media 6–12, Culture 10–16), +5% (config) per node owned; no tier multiplier on
any PP price (v1.34: focus, backing, amendments, bailouts and card choices use the same rule). Phase 0: 20
Grassroots and Media nodes, 4 forks (where to play, roots, TV deal, coverage); a category is
buyable only while the current tier unlocks it (demotion keeps nodes, blocks new buys); conditions
never turn a bonus into a penalty.

**Events:** Moments (auto) + decision cards (capped per turn), built only from recorded sim facts,
using a closed list of effect types. Negative events grow with tier.
Each flagship season ends in a champion moment and at most one story decision (dynasty, underdog,
first title, close finish, repeat final); runaway champions raise pressure cards. Club strength is
the one effect only season cards use.
**Flagship broadcast (v1.23, v1.27):** where the seat's media reaches, the seat league multiplies
all media reach by its tier's ceiling × the last season's interest (gripping full, ordinary part,
dynasty/runaway/foregone little) × health (Near-Collapse none), most where the link is strongest;
a seat in a small media market reaches nowhere. Season ends pulse more abroad (none after runaways). A
Near-Collapse flagship drains casual fans where its reach lands. Kept to ~5–15% of world media
exposure. Talent pull (Premier League/NBA-style) is parked until other leagues have named players.
Pressure drains land on arrival (paying fixes the league, never the drain); season-card cooldowns
count in seasons.

**Time (v1.19):** Turn-based, not real-time. An optional auto-advance (Play / Pause, a few speeds)
ends turns on its own and stops whenever something needs the player; any time, low priority.

**Big and rich markets (v1.21):** A giant is many audiences: genome fit softens with population.
Four wealth levels (Shoestring, Modest, Comfortable, Affluent) weigh Prestige income and where
rivals defend hardest. The race for #1 counts raw fans.

**Sport identity (v1.18):** Name the sport (generated default), the founding club (a real flagship
club in a real town of the anchor) and its ground; birthplace and ethos; what a score, match and
season are called (preset nouns); a preset emblem. A Rulebook page in "Your sport" with almanac
prose and a field diagram. Editor and image export in Phase 2.

**Rivals:** Real-world sports, present day — soccer, cricket, basketball, American football,
baseball, ice hockey, rugby, combat sports, plus a passive "other" bucket. Defense budgets,
per-country escalation (Watching → Defending → Entrenched), closed countermove list. Real sport
names; generic leagues/orgs/teams, all in one moddable names file. Rivals hold their ground: their
real starting shares are home, they never spread or grow past it on their own, and they lose ground
only to the player. The six beyond soccer and cricket (v1.45, tech plan 2.36) are designed:
researched fan data reviewed before balance runs, "other" shrinking by subtraction, world
championships for basketball, baseball, ice hockey (half size) and rugby, none for American football
or combat sports, combat sports a full rival that never copies rules, a glyph per sport.
Direction (v1.46, staged, not built): rivals compete with each other, every sport can grow beyond
its home markets, and rivals run leagues by the simple model, with invented rival stars (an MVP at
each rival championship) and rival traditions born from their facts, shown in an Almanac "Rival
sports" wing and a few capped toasts; a small sheltering effect only after the stages are
measured; no crossovers. Rival commissioners running a flagship are ruled out.
The rivals compete (v1.47, designed, build plan 2.38): one fan model for every sport, the player's rules plus a
per-country correction so the real 2026 world rests; competition and sourced real trends move it;
rivals spread through the same channels fed by their own fans and draw from "other sports"; a
no-player run must stay inside drift bands, tuned on the rivals' side only.
Rivals poach each other by the same rule, escalate against any sport gaining on their ground (near
#1 they turn on you first), aim reclaim, blitzes and youth programs at anyone, keep a countermove
character per sport, and never fall below the poaching floor.
Calibration: an exact per-country correction (rivals and "other" only) makes 2026 rest; researched
trends by sport and region fade with a ~25-year half-life; a no-player `drift` run must keep world
fans within ~±25% of the trends' projection, ≤~10% of countries changing leader, before balance
runs count. Rival rule copying: per-sport locked traits, one step at most, two traits at most.
The win is unchanged against the moving field; the near-#1 ramp follows whichever rival is best;
the contest is tuned only by nearTop and championship sizes, never the trends; same bands; #1 lost
after the win is reported, not judged.
On screen: capped minor rival toasts in your markets (a new #1, a rival breaking in), rings only
for fronts against you, "contesting" on the country card, measured five-year direction in the
standings and on the card, a wire toast and chart mark when a sport passes another worldwide.

**Rules Evolution:** PP cost, offseason only, max 1/year. First build (v1.20): one rule trait
per amendment, priced and punished by the jump; purists turn casual everywhere, more in the anchor,
where the old rule fit better and the older the rule; the review shows price, loss and hints for
the anchor and top five markets; dated amendments in the Rulebook; world proposals come with deals. Backlash scales with hardcore base
and rule age (tradition). Global rulebook. Proposals from player, broadcasters, sponsors,
league directors (v1.40: one card a year at most, no PP price; declining a partner is a clause miss).
v1.41: deal partners only, one in about 8 seasons, one step on a trait not changed in that window.
Directors push their own league instead: one ask an offseason (promotion push, hold the money,
community drive, keep our star, host something), two declines in a row and the director resigns.
Club relocation (v1.41): a flagship club bottom-two ~3 seasons running, with a bigger clubless
town at the seat, has its owners ask to move. Moving keeps name and record, lifts its rating and a
year of casual conversion, betrays its old town's traditions and costs hardcore fans; declining
costs the league the owners' losses, and the ask returns after the next bad season.

**History:** Permanent landmarks, season summaries, career totals, records, and yearly world
fan snapshots; match detail pruned per season. Headlines may only claim what records prove.
Almanac screen in Phase 2.

**Late-Game Pressure:** Anchor purists resent neglect, the seat away and TV-friendly rule changes (v1.40: a stored 0–1 value on the anchor card, demoting hardcore fans and dragging league health; focus and the seat home ease it); hardcore fans
age out (yours and rivals', demoting to casual; rivals recruit replacements, you don't; "other"
is exempt); pro leagues cost more and fall faster, with a minimum cost even in tiny countries;
rivals defend hardest when you near #1.

**Rival leagues (v1.50, build plan 2.41; built):** Each rival runs a league per country. Costs follow income but take ten years to come down, so a fast decline breaks it. In trouble, its hardcore fans turn casual by the same rule as yours and the rival defends that country first; after a collapse it drops a tier and cannot buy broadcast or sponsor deals there until it is back. Seen on the country card, a Rivals view on the Leagues tab, the League health lens and a few toasts. Rivals have 28 invented stars between them, with MVPs and Players of the Year; they change nothing, and a legend's retirement is news. Rival traditions are born from a home championship, a legend or #1 taken back from you, and lost when their home breaks. The Almanac's Rival sports wing shows one sport at a time, the strongest first: stars, legends, traditions kept and lost, championship finals and MVPs and leagues in numbers. Every championship from 2026 has a finalist, a score in its sport's scale and a kind of final (v1.52).

**Turn recap and event windows (v1.51, build plan 2.42; built):** After Next Turn the map takes two seconds to show the turn's turning points (new followings, leagues, new #1s, lost ground; at most 12 marks), then one news page and one decision window with a tab per decision. Rewards bank themselves; toasts and Auto-collect are gone. A quiet turn does not wait. Since v1.52 (build plan 2.44, built) Next Turn waits for the recap (Escape skips) and for every decision that can be answered, "do nothing" included; "Look at the map" puts the window away. Cards of one kind in a turn are one story.

**Reversals (v1.49):** From 2032 (v1.57) another sport's triumph or the player's own success turns a region away for about 12 years, the first two for 6. Nineteen causes, each true where it starts, with two answers that cost attention (focus slot, flagship's opening month, a rule, a star), one paid by the fund (a year of its income) and letting it run. Attention keeps about three quarters of the fans at risk, money half; at the turning point the same answers cost double and save less, and keeping an early answer going costs the same again. Attention can answer only one reversal at a time. Answered early it leaves a rivalry, let run a scar.

**Personal stories (v1.49, v1.61):** From 2036, up to two at once: a director let go when the focus moves, a star made late, the head of the family's child, and a regular in the stands known 20 years or more who asks for something once. The child starts close to the sport, or distant if you went against the family twice: turns you down, and costs two opening days a year later. One choice: pay to keep them close, or let them go. They come back 4–7 years later, for you or for a rival, in one country. Cards tell the story so far; the Almanac's "People you knew" keeps them, running or finished.

**Fan stories (v1.49, v1.61):** First what just happened, near or far; now and then a memory; otherwise how things are. At 75 they say goodbye and someone they know takes over. In each large market with a league, and wherever your attention is, one regular says how the sport is doing there: growing, #1, challenged, slipping, neglected or steady, with the real fact below. On the country card, and about once a year as a bubble on the map. No effect.

**The family (v1.61):** A relative who is not in charge cares about three things of six (rules, old grounds, home, prices, players, the World Championship) and says so where the decision is made. No price or fan changes. People in the Almanac holds the family, the stands and the people you knew. Faces are a neutral placeholder until a tool is chosen.

**Leagues:** One top league per country, forming at a hardcore threshold and rising through
Amateur → Semi-Pro → Minor Pro → Professional (player-chosen promotion). One player-assigned flagship
league worldwide, and the player is its commissioner: it starts at the anchor and is the only league
with deep management (named teams, standings, stars, real sponsor and TV deals with demands).
Moving the seat happens only in the offseason and costs purists in the old country, whose league
drops to the simple model. Only the flagship signs deals (v1.40). The birthplace outlived after the
win moves the seat free by decision card; a seat league stepping down below Minor Pro loses it. Flagship sim depth grows with tier: teams → stars → full rosters
(contracts drive payroll cost, not negotiation); other leagues stay simple. Delegation: no standing
policies (cut v1.40); league directors only in focus countries, one trait each bending the simple
model, paid from league cash, replaceable in the offseason; intervene anywhere anytime. No inbox: the map signals trouble, business happens in
offseasons, crises arrive as decision cards.

**Culture:** Never bought. Traditions (derbies, styles of play, nicknames, rites) emerge from real
sim facts and are held by fans in particular countries: they make fans stickier and make them resist
rule changes, cheapening deal demands and seat moves. The Culture tree category nurtures traditions
that exist. Artifacts are traditions that are things: famous venues (earned from finals and
record crowds, never bought; fans resist naming rights and moves; can be lost), the named trophy,
chants and anthems; the homegrown gear brand is a deal partner only (a small, demand-free
sponsor at the flagship, always offered; not a tradition, v1.31). Founding character at creation (birthplace, ethos, colors and emblem, the sport's own
terms) seeds which traditions form, never affinity.
First build (v1.22): derby (3 of 5 top-two finishes), club rite (founding club's first title),
star legacy (long star career or all-time record), national name (first Minor Pro league),
famous venue (titles and finals at a ground) and the trophy (named on the first champion card).
Strength 0–1 renews from facts and decays; loss is a landmark. Weight cuts hardcore turnover and
rival poaching/reclaim (by kind since v1.60, below). Each tradition remembers its rulebook: offending amendments multiply
backlash and wear it down; seat moves and trophy renames cost more. Birthplace biases births,
ethos the betrayals (balanced to ~1). Rivals have flavor-only content traditions. Culture tree
(tier 4): strength, reach, protection, hold; fork Heritage trust / Living game.
Chants (v1.31): a club's terrace song, born from an underdog title or a first title in a close
finish; the first is the anthem (stronger, a headline). The only tradition that spreads on its own:
one linked country a year, a few at most, dropped where the player's hardcore fans fall away. Clubs'
titles renew it; modernizing grounds (levels 4–5) betrays it. A first title counts only once the
league has 10 seasons of history (a young league's titles are all firsts).

**Stars:** Full squads at the flagship (later; Phase 1 has one named leading player per club,
whose scores are recorded); a few lazily named standouts in every other league. A season's top
scorer with a big share of their club's scores becomes a star when one of the few star places
(1-4 by tier) is open; stars strengthen their club, age, move up and retire a season after
announcing it. The
player backs a few as faces of the sport (slots grow with PP tier): they drive spread and seed
traditions. Backing takes seasons to pay off; dropping a beloved star costs goodwill; exits can be
honored (final season, retirement, mentoring a successor).

**Loss Condition:** Your starting/anchor country's league fully collapses.

**Setup:** Pick any anchor country (auto 1–5 star difficulty with deadpan reasons) → design
genome with anchor-only hints → name sport and founding club, preset, optional seed. Focus slot
starts on anchor.

**Campaign:** ~10–15 hours to first win (~120 in-game years; you're the founding family).
Replay via anchor country + genome; anchor difficulty rating + Easy/Normal/Hard. Multiple save
slots.

**Phase 1 Systems (playable core):** World map + popularity, sport creation/genome, PP growth
tree, persistent league/team/player sim, event/storytelling generator, rival-sport AI,
business layer (sponsors/TV/Cash), rules-evolution system.

**Phase 2 Systems (later, same build):** Venue growth, Hall of Fame, press coverage,
World Championship (player-founded and named, every 4 years, player picks host), national teams
(best players by nationality), awards, scenarios (YAML data files, scenario-only leaderboards, suspend-save ranked runs with fixed seeds,
Weekly Challenge, ~6–10 at launch incl. 1900 start), 9x16 camera-friendly design pass.

**Playtest follow-ups (v1.32):** no deal offer below a minimum value; minor news collects itself
(option, on by default); front pages only for rare stories (first title, underdog, dynasty,
foregone; the first star; the first Hall class or one with the current record holder); the first
record crowd counts once its league is Minor Pro; the offseason shows last season's scores.
Card PP scaling was tried and reverted (it ended the #1 contest); late rewards in what is scarce
late are parked.

**Money (v1.34):** US dollars on screen through one config conversion (`dollarsPerCash`), tuned
to a sourced benchmark of real leagues by tier; no offer under $10,000. A rival's TV lockout cuts
TV offers (fewer, 50% smaller), never blocks, and is told as a big moment.
Venues show Attendance against Max capacity (grounds 3K–80K by level; modernizing tears old ones
down). Scorelines are realistic by scoring rule (about 1.5 / 20 / 90 a side), score-counted
numbers normalized by the rule's average.
Press is digital and weighted (push, article, breaking banner); one site, "{Sport} Insider" (v1.55);
the season in review is a stats recap. No Britishisms by default. A leagues overview promotes all
eligible leagues by tier. Firsts take no moment slot and are skipped when stale.

**Third playtest (v1.35):** league tiers are capped by population (under 50K Amateur, under 500K
Semi-Pro, under 5M Minor Pro, Professional from 5M); the flagship is exempt and steps down to its
ceiling when the seat leaves. Bulk promotion skips capped leagues and flags projected losses.
A players' union CBA is parked as the late cash sink.
National names are born when the sport becomes a country's #1 (lost when it isn't), from pools by
language sphere without repeats. New traditions: curses (negative; breaking one is a headline),
eras (3 straight titles), the Invincibles, signature moves named after stars, matchday food
(flavor). Target: one tradition beyond national names every 2 seasons.
Stars come from any standout season (Player of the Season, top scorer, a club's dominant scorer),
several a season; places 2/3/5/6 by tier, so stars outnumber backing slots (1/1/2/2/3). Stars
move clubs when a contract ends (v1.59). Breakout cards offer Back directly.
The Hall counts careers (scores in rule units, all-time top 10), aims at about one player a season
from Minor Pro on, and votes from a ballot (above half the bar; drop off after N classes).
Firsts move to the Almanac's "{Sport} History" timeline; the Hall is players only. A star legacy
is born when its player enters the Hall.
The growth tree becomes tracks: cheap small steps, a permanent fork every 3–4 levels that shapes
the sport (fit, institutions, style of play); a purchase every 2–3 turns; effects previewed.
Four tracks × 12 levels, mandatory forks at 4/8/12: Grassroots (gear, indoor/outdoor, courts or
clubs), Media (free or pay TV, breaks, stars or clubs), Institutions (draft or open market,
expansion or compact, cap or star pay), Culture from tier 3 (attacking or defensive, heritage or
living game, local or global).
Settled (v1.43): Infrastructure folds into Institutions; no Global track; tiers stay 1/2/3/3. A
fork is balanced when each side is the better pick for about a third of starts (forced-side
measurement). Institutions level 12 becomes fan-owned clubs (no relocation asks, club traditions
protected, less investor money) or private investors (more investor money, relocation sooner and
costlier); level 10 becomes the Youth Development Office (cheaper youth programs). Prices stay.
Investment, not purchases (v1.44): dials split Prestige income across the open tracks (100%; PP
never banks). Thresholds follow the campaign's milestones, not turns: of 48 levels about 4–8 open
at tier 2, 8–14 at tier 3, 16–24 at tier 4, 24–32 at tier 5, 34–42 at the win, the rest after;
tier arrival turns wait on the remaining rivals. A level unlocks when the track's investment crosses its threshold (config, in quarters
of base income); a fork arrives as a decision card and the track waits for it. Investment also
raises a steady efficiency on the track's rates, and keeps doing so (more slowly) after level 12.
Card PP rewards become investment in the card's track (sport: Grassroots; season, star, rival:
Media; business: Institutions; tradition, hall: Culture). Every other PP price becomes money:
the seat league pays for the flagship (backing, signings, season/star/business cards), a new
federation fund (3% dues from every league's revenue from day one, championship
revenue, seed money) pays for the world (focus
launches, bailouts, the championship, cards abroad). Cards can ask "how much?" (cheap out, back
it, throw money at it; big never always wins). Unaffordable choices greyed out; amendments free.
Prices: the fund pays by market (a launch or a card abroad costs quarters of that country's
own league's running cost (v1.53); a bailout costs its grant; founding the championship costs quarters of fund
income); the seat league pays quarters of its running cost. Tuned to today's focus pace. The runner checks the dial is a real
choice (best split differs by anchor and phase); if not, efficiency gets upkeep.
The fund's budget (v1.53): it founds each league abroad and carries it until Professional or its
country's ceiling, in an order the player sets, with pins; from tier 4 a world program keeps
hardcore fans; savings stop at two years' income. No debt: new leagues wait, the program drops,
then the bottom of the order loses support. Each World Championship costs a quarter of its entrants'
running costs, less the host's bid: 32 teams, 16, or called off.
The first five years (v1.54): all four growth tracks are open from turn 1 and tiers unlock depth (4, 8, 12
levels). Every quarter has one job: the offseason, opening day, the title race (at most one
decision), the champion. Until the sport reaches tier 2, a turn that asks nothing else offers the
founder's move: three ways to spend their time, free, some of which come back years later.
The news page (v1.55): one site for every story, "{Sport} Insider", with a picture drawn from the lead's facts
(crests and a score, a map close-up, a big number, a title history, a stamp). Front pages are rare (about one
turn in ten) and include bad news: a big market, #1 or a season lost, a flagship near collapse. A season's end or
several big stories get a page; one ordinary story is a card beside the map that Next Turn ignores.
Rivals that rise and fall (v1.57): a rival sport booms or slumps by itself for ten years, at most two at once, for one of ten
causes that fit it, strongest in one home region. A page at the start and the end, a line at its height. Some rival moves 10% in
most five-year spans. In a slump one of the player's countries can be gone after for money; the rival then defends it harder.
The World Championship, played (v1.58): a full-screen event in its own turn, as the offseason opens: a click a round, a headline
each, the final in three parts, or only the result. With the host the player picks 16, 32 or 64 teams, and a straight
knockout or groups first (half as much again, and the flagship's players come back tired). Each round one match can go in prime
time: close or an upset wins fans in both countries, one-sided loses some. Founding costs half as much as before.
Its deals are signed with the host: a broadcaster (pay channel, a network that picks prime time, a regional network, or the public one: the more
money, the fewer fans) and a sponsor, whose better money waits for something delivered. Each can be asked for more once.

Stars (v1.59): a star's card says what they are worth: fans won and money earned so far, next season's outlook, wage, and each season's
scores. A backed star wins casual fans at the flagship and where they were born, three times as many as before, more when they play
well. Stars have four-season contracts and move only when one ends. Four running stories ask something and come back: a rivalry, a
contract, a chase for the record, a decline (two at once at most; a contract always). A star who leaves takes half of the fans they won;
retired with honors, the fans stay. A world champion is news at home and asks for more.

Traditions (v1.60): four kinds have a story, one of each: a derby (money and casual fans), a famous ground (keeps hardcore fans), a chant
(wins hardcore fans wherever it is sung) and a curse (costs them until a title lifts it, then wins a crowd). Two places in a small league, three at
Minor Pro, four at Professional. Each card counts what it has brought and says what ends it. At most one question a season: a weekend
for the derby, the falling rival, selling the curse, building around the old ground, the phone company and the song. A lost one costs hardcore
fans and returns only if it happens again, never for money. Everything else is a fact in the Almanac; a country's own name for the sport is on
its card. Protection is shared: 60% that name, 20% a famous ground, 20% the Hall.

Elite leagues (v1.56): a place above the ladder (Amateur, Semi-Pro, Minor Pro, Professional). At most eight a
sport, for rivals too, by share of the country × √(people up to 100 million × income per person), settled each
offseason with a year's notice. What the player has built lifts the flagship by up to half. A place widens broadcasts and
draws stars; losing one costs 5% of the hardcore fans there and perhaps the best player. A card on the Flagship tab and
the offseason screen always says whether the flagship is Elite. National teams follow the same standing, levelled
at the top.
Saves live in Saved Games\Sports Founder with a Load screen and 3 rotating autosaves. Clicking the
top bar rank opens Standings (every sport's Fandom Score, fans, #1 countries, trend chart); the
country panel shows each sport there and the map has a "#1 sport" view.

**The world stage (v1.37, topic 1):** Minor Pro and Professional leagues other than the flagship have
named standouts (2 / 3): persistent, a hidden skill on the flagship's career curve, no matches, no
effect on their own. Talent pull: each offseason the best standout abroad may join a flagship club
as its leading player; the home country follows through the broadcast and they keep their
nationality. Player of the Year (built): skill × tier weight × form, ×1.25 for the flagship's
candidate, who wins about six in ten. A signing card lets the player pay PP to bring one in. (Built: a newcomer replaces
a retired leader's untried replacement; 1 / 2 an offseason at a Minor Pro / Professional seat; the
home country's broadcast link gains 0.25, 0.5 for a star.) Player of the Year is a line
(flagship Player of the Season against the standouts, by tier). The Hall stays the flagship's.
National teams (topic 2): any country with a Semi-Pro or better league fields one; strength
follows its league's standing (v1.56) plus its best 3 named nationals wherever they play;
assembled from the records when a championship begins, never kept between; a ranked list on
screen with numbers hidden; no cost to flagship clubs. (Built: tier base 20 / 35 / 45, up to 15
for hardcore share, 0.15 × skill for each of three players; listed in the Almanac. Late on the
top 32 are within a tenth of each other.) The World Championship (topic 3): founded
in an offseason for PP once 16 countries can field a team, named by the player, first played the
year after and then every 4 years, rival years or not; 3–4 countries bid to host and the player
picks; it plays in one turn on its own championship page (draw, bracket, champion) plus a headline
and story cards; a casual lift by how far each team went, a big boost for the host and an
underdog, casual losses at home for a top seed out in round one; Hall points for flagship players
who win it. Remeasure the #1 contest after building. (Built: founding for 6 quarters of
PP, the calendar on flagship seasons, bids and the host; a seeded knockout of 32 or 16 played
in the turn its season ends, lifts by round for a year, the host's boost, the underdog bonus and
the flop; three cards; its own page with the bracket and the draw; 4 Hall points for a world
title; bots found it. Contest with it: #1 lost before the win in 20 of 35.)

**Late game (v1.38):** seven legacy goals, listed from the start, earned at any time, met for
good, no reward but a headline and an Almanac line: #1 on every continent, lead soccer in its 10
heartlands, 100 Professional leagues (raised from five: bots reached five by turn 68), a league in
every market, 100 years as #1, host on every continent, the birthplace wins the championship.
Retire, any time after the win, behind a confirmation: it ends the campaign for good and opens a
one-page retrospective (stats, fans by year, a timeline of turning points, legacy goals, world
champions, Hall of Fame highlights, rule amendments); the save stays loadable and opens on that
page. (All built; the six decisions were confirmed 2026-10-13.)

**The late surplus (v1.39, designed, nothing built):** the surplus is cash, not PP
(turn 200: the flagship holds $260–647B against $0.5B of costs a year; the other leagues $10
trillion). Decided so far: a collective bargaining agreement closes it. Players claim a share of
revenue; you negotiate it at the flagship every few seasons, a strike or lockout if talks fail;
other leagues pay a fixed share with no decision. Players take about half of revenue; the league
keeps a reserve of a few years of costs and pays everything above it out to the clubs (gone from
the game), so venues and bailouts need saving up. The talks have four levers: the players'
share (about 45–55% of revenue), the term (3, 5 or 7 seasons), a salary cap (on: closer clubs
and limited star wages, but the union dislikes it, more with more stars) and a minimum wage
(low, standard, high: a high floor draws standouts from abroad). A review step shows the union's
read (will sign, on the edge with the chance as a number, will refuse); one roll on confirming.
A stoppage loses the whole flagship season (no champion, no gate or TV, the broadcast dark, deal
clauses missed, hardcore fans at the seat turn casual, players age) and ends on the union's ask.
The union forms when the flagship reaches Minor Pro; Amateur and Semi-Pro leagues pay as today.
Late cards: early tiers keep PP; from tier 4 a card pays by its kind (season and business: cash
into the flagship's reserve; tradition: tradition weight; star: a season more of pull; rival and
sport: casual fans there). No PP sink is added: bots show no PP surplus since the growth tracks.

**Awards (v1.33):** the flagship's Player of the Season (composite of scores, club finish, playoff
and final scores) and the top scorer's prize; Hall of Fame points; named after the first Hall of
Fame player once there is one; lines on the champion card, season review, Almanac and Stars panel,
no new cards. Player of the Year parked until other leagues have named players. Press (v1.33; outlets replaced by one site in v1.55): an
invented outlet per country (its biggest place + a sports-paper word) once its league forms, the
sport's own paper before; mastheads show the outlet; 2–3 headline variants for frequent cards; the
offseason's season in review is the seat outlet's front page; presentation only. Save format 24
stores each season's Player of the Season (no retroactive awards); the top scorer's prize is "the
{Score} Crown"; the Almanac lists the most awarded players. Built: the Hall bar rose to 24 to keep
classes at 17–20 players a campaign once awards counted.

**Legacy & Flavor:** Hall of Fame (auto classes from records; inductees add hardcore stickiness at
home; v1.40 adds a Builders wing for league directors, from their recorded terms, and a Family wing: each founding-family head inducted at hand-over; v1.31 lightweight build: Players and Moments wings, players on points from star seasons,
titles, top-scorer seasons, awards and the scoring record (bar 24), eligible 2 seasons after retiring, at most 2 a
class; Moments are a list of firsts, one a class; each player inductee adds permanent shrine weight
at home inside the tradition weight cap; a class each offseason; lives on a new Almanac tab with
Records and a Waiting list, the future home of all-time leaderboards; one big card per class,
headline for the first; save format 23, no retroactive inductions), awards (Player of the Season/Year), press (presentation only, fictional outlets, front
pages). Lightweight versions in Phase 1. Venues and youth programs are league-level 1–5 ratings
bought with cash.

**Economy:** PP (global; since v1.44 it only feeds the growth tracks, every other price is money) → unlocks better Cash opportunities (per-country,
league business). One-directional. 5 PP tiers = "growing pains" tension: Backyard Game → Local
Curiosity → National Pastime → International Sport → Global Religion. Tier-ups need Fandom Score +
a breadth condition; automatic, telegraphed, can't be delayed. Demotion only for sustained severe
failure (wide gap, N-turn countdown, cooldown). League
Health Ladder per country: Healthy → Struggling → Near-Collapse → Collapsed.

**Tone:** Dry sports humor, deadpan, almanac-with-a-wink.

**UI & Onboarding:** Map is home; panels overlay it; every screen one click away. Six map
lenses (fandom, rivals, league health, finances, spread, affinity), chosen from a "Map shows" menu,
each with a key that names where to look (v1.48). Notes that introduce
each system (v1.64); quick-start genome templates; plain-language tooltips. Steam Deck and
controller from day one. Accessibility baseline (colorblind-safe patterns, scaling, rebinding,
reduced motion). English for EA; 1.0 languages by wishlist geography. Music postponed; SFX late.

**Your Sport (v1.63):** The founding family's scrapbook, in chapters that begin and are named at turning points: about one event
every three years, losses in red, a note from whoever led the sport. Two more tabs: The rules, Traditions. The finished book
opens the retrospective.

**The offseason (v1.64):** Four pages: The season (with the year's agenda), Your league, Money and stadiums, The world. What can be
acted on is a card, the rest one line. Next Turn waits for the players' agreement and the World Championship's host.

**Notes (v1.64):** Twelve systems introduce themselves with a handwritten note on their own card, signed by whoever leads the
sport. Each shows once, ever; a "?" brings it back, and the Campaign menu turns them off or brings all back.

**Showing the Sport:** Genome-generated rulebook with dated amendments (Phase 0), field diagram
(Phase 1), player-made logo/ball/kit + 9x16 image export (Phase 2). Markets: FIFA associations
with real sports salience (UK home nations separate; no Kosovo/Palestine; Tuvalu kept);
contested and unlisted land neutral.

**References:** Plague Inc. × Football Manager × Capitalism Lab.

**Stack:** Desktop, Steam target. Solo dev. Open-ended timeline. TypeScript + Electron + PixiJS
(see `sports-founder-tech-plan.md`).

**Design North Stars:**
- The heatmap must be *earned* by story — never let growth feel like a bare number climbing.
- Rival sports are the antidote, not the villain — they defend turf, they don't hunt you.
- Every system serves the inventor→operator arc; if it doesn't, question why it's there.
- Force hard decisions — no refunds, no delaying tier-ups, no dodging growing pains.
- Choose pain — when a design question has an easier and a harsher answer, pick the harsher one.
