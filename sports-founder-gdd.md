# Sports Founder — Game Design Document
*Version 1.64 | January 1, 2027 — all core and Phase 2 design decisions made; Phase 0 build gaps being closed (v1.4: slow hardcore poaching between sports; v1.5: Phase 0 growth tree, generational turnover rules, "choose pain"; v1.6: the real-world dataset as built; v1.7: the win needs tier 5, rivals hold their ground; v1.8: the win hold is a contest; v1.9: growth node prices grow with the sport; v1.10: climate conditions are relative to the world; v1.11: the player is commissioner of the flagship league; v1.12: culture emerges as traditions, founding character, backed stars, artifacts and famous venues; v1.13: the seat moves only to Professional leagues and returns home when a flagship folds; v1.14: the flagship season — club counts by tier, a European or American format chosen at creation, drifting club strength, the purist cost of moving the seat; v1.15: the flagship season as event cards; v1.16: flagship stars; v1.17: rivals win ground back near #1 — reclaim and world championships; v1.18: sport identity — names, founding club and ground, founding character, terms, emblem, rulebook and field diagram; v1.19: turn-based core kept, auto-advance as the real-time feel; v1.20: rules evolution, first build — amendments, purist backlash, dated rulebook; v1.21: big markets are many audiences, wealth levels weigh Prestige and rival defense, purists remember the founding rules; v1.22: culture, first build — six tradition types born from facts, stickiness, betrayal, founding character, the Culture category; v1.23: the flagship broadcasts — media reach earned by season interest and league health, season pulses, a ripple when it fails; v1.24: living time — play and pause with speeds, cards pop up as they happen, the offseason screen; v1.25: the clock is dropped after playtest — Next Turn stays, cards pop up after each turn; v1.26: moments have weight — minor toasts, big back pages, headline front pages, flagship scaling with its tier; v1.27: the broadcast lifts all media where it airs; v1.28: flagship deals — slots, offers, locked terms, demands that never block, rule demands rare; v1.29: partners want the product — balance, star and fan clauses, satisfaction instead of a cliff; v1.30: venues — a hard gate cap, built over seasons, record crowds and modernization; payroll — star wages that rise with careers; standing policies parked; v1.31: what the sport remembers — a lightweight Hall of Fame and the Almanac, chants and anthems; the gear brand stays a deal partner; v1.32: playtest follow-ups — no worthless deal offers, minor news collects itself, front pages for rare stories only, firsts with scale; card PP scaling tried and reverted; v1.33: awards and lightweight press; v1.34: second playtest follow-ups — PP prices in quarters of income, money in dollars benchmarked on real leagues, rival TV lockouts cut offers instead of blocking, attendance against max capacity, realistic scorelines, digital press by weight, a leagues overview with bulk promotion, stale firsts skipped; no Britishisms by default; v1.35: third playtest follow-ups — league tiers capped by market size; v1.36: fourth playtest follow-ups; v1.37: the world stage — standouts in other leagues, talent pull, a signing card and Player of the Year; national teams assembled for each championship; the World Championship founded, hosted and played on its own page; v1.38: a late game with an ending — legacy goals, retiring and the retrospective built; v1.39: the late surplus — a collective bargaining agreement at the flagship and late card rewards by kind, built; v1.40: the parked items reviewed — league directors in focus countries, rule proposals from directors and deal partners, a Builders wing; standing policies cut; only the flagship signs deals, a forced free seat move when the birthplace is outlived, a seat league stepping down below Professional loses the seat; youth programs at the seat and in focus countries, paying off in generations; flagship ticket pricing with a cost for raising it; the founding family as flavor, with a Family wing; regional name pools and outlet words by language; water, term points and the sim in dollars cut; anchor resentment as a stored value; v1.41: directors push their own league, not the rulebook: one ask a year from a list by trait, patience that runs out, and rule proposals rare, small and from deal partners only; owners ask to move a failing flagship club to a bigger town; v1.42: youth program sizes, losing a level, the community drive opening a level, the builder buying them, one Youth card; v1.43: the growth tree settled — Infrastructure folded into Institutions, no Global track, tracks open at tiers 1/2/3/3, forks judged situational, the pay fork and youth academies to be replaced; v1.44: investment, not purchases — Prestige income split across the tracks by dials, levels unlocking at thresholds, forks as cards, efficiency between notches, every other PP price becomes money from the seat league or a new federation fund (dues from every league, a payout levy), "how much?" cards; v1.45: the remaining modeled rivals — basketball, American football, baseball, ice hockey, rugby and combat sports; v1.46: the rivals' end state set as the direction — rivals compete with each other, sports grow beyond their home markets, and rivals run leagues by the simple league model, with lightweight rival stars and culture; rival commissioners running a flagship as the player does are ruled out; staged, not yet built; v1.47: the rivals compete, designed (stages a and b, build plan 2.38) — one fan model for every sport, calibrated so 2026 rests and moved by rival competition and sourced real trends fading over decades, rivals poaching and countering each other with a character per sport, rule copying with guardrails, a no-player drift check, the win and contest bands unchanged, capped rival toasts and measured direction on screen; v1.48: the map lenses — league health, finances, spread and affinity, chosen from a "Map shows" menu, each with a key that names where to look, built; v1.49: reversals and personal stories, designed (build plan 2.40) — other sports' triumphs, your own success and the wider world take ground back for years at a time, answered with attention or money; people from your game return years after one choice; ordinary fans speak for their market; v1.50: rival leagues, stars and traditions, designed (build plan 2.41) — each rival runs a league per country whose costs follow its income slowly, a league in trouble fights hardest before it breaks, 28 invented rival stars, rival traditions born and lost from facts, a Rival sports wing in the Almanac)*

---

## Core Fantasy

You are the Naismith of your sport — inventing a backyard game and growing it into a global
phenomenon. You start as inventor, then become operator, but the inventor identity never fully
retires: you can revisit and evolve your sport's rules throughout the game. The stories your sport
generates — rivalries, breakout stars, championship moments — are what make the heatmap's global
growth feel *earned* rather than just a number climbing. Rival sports are the antidote: entrenched
incumbents actively defending their turf as your creation encroaches.

**North star sentence:** *An underdog visionary turns a backyard game into a global religion, one
earned story at a time.*

**Holistic design rule: choose pain (decided 2026-09-13).** When a design question has an easier and
a harsher answer and nothing else settles it, choose the harsher one: rivals stay entrenched,
setbacks stick, shortcuts cost. The game is about earning a global sport against real resistance.

---

## Game Loop

**Primary loop (two-tier):**
- **Global layer:** Split Prestige (PP) income across the growth tracks (grassroots, media,
  institutions, culture; v1.35, settled v1.43; investment dials since v1.44).
- **Country layer:** Operator decisions within each active market — sponsor deals, rule-change
  responses, rivalry management, reacting to rival-sport pushback.

**Turn structure:** Variable-pace turns, with turn length set by the current PP tier (1–5). Tier 1
runs on quarters — fast, granular, matches the scrappy inventor era. Higher tiers use longer turns,
reaching full years at the top — macro, operator era. Exact turn length per tier is a config
value. This pacing shift directly mirrors the inventor-to-operator arc.

**Simulation time step:** Regardless of turn length, the simulation always advances in in-game
quarters. PP income, fan conversion, churn, and decay accrue per quarter and are summed across the
turn. Longer turns change how often the player decides, not the economy's math.

**Time advancement rules:**
- **Turns always complete.** Nothing interrupts a turn mid-simulation.
- **Guaranteed warning.** The League Health Ladder moves at most one step per turn, and a league
  must spend a full turn at Near-Collapse before it can collapse. No run ends on a collapse the
  player never saw coming, at any turn length.
- **Tier-ups mid-turn:** the new turn length applies starting next turn.
- **The offseason (renamed from the seasonal window, v1.24):** one per in-game year, opening on
  the first turn that starts after the flagship season ends. At quarter-length turns it is one
  turn in four; at year-length turns every turn starts with one.
- **Auto-advance (dropped 2026-10-05, v1.25; see Living time below):** an optional "advance until something happens" control that
  always stops for decision cards, offseasons, League Health Ladder changes (anchor always;
  others in focus countries), PP tier-ups, rival moves in focus countries, and the start of the win
  hold / the win. Interrupt list lives in config.
- **Turn-based, not real-time (decided 2026-10-04, v1.19).** Real-time with pause (Paradox style)
  was considered and rejected for the core. That model works when many fine-grained things move
  at once and attention is the scarce resource; here spread moves by the quarter, league business
  and seasons by the year, and decisions are few and deliberate, so a running clock would mostly
  be waiting. Several rules are defined in turns (the decision cap, End Turn settling defaults,
  turn length by PP tier, the win hold, every pacing target), and "choose pain" relies on
  deliberate tradeoffs, not reflexes. The living-world feel comes from **auto-advance** instead:
  a Play / Pause control with two or three speeds that ends turns on its own and stops on the
  interrupt list above (plus a star who can be backed in the offseason, and any card that
  needs an answer), like Football Manager's Continue or Plague Inc's speed controls. It is a
  presentation layer over End Turn: no simulation, balance or save change, so it can be built at
  any time. Open when it is built: the speeds, whether it is on by default, and whether the map
  animates between auto-played turns.
- **Living time and the offseason (decided 2026-10-05, v1.24).** The first full playtest loved
  the game but found the turn clicking flat, the choice board stiff and the seasonal window never
  usable. Measured in the real game: the window opened on turns 3 and 7, but the first star
  arrived on turn 4 (the season ends inside the window's turn, so its cards land after it
  closes), nothing announced the window, and on turn 7 backing cost 60 PP against about 39.
  - *Turns stay turns (revised 2026-10-05, v1.25).* A Crusader Kings clock was built (Play /
    Pause, three speeds, the date ticking quarter by quarter with the heat blending, self-pausing
    on an interrupt list and resuming after an answer) and played. It was removed the same day:
    the quarter-by-quarter replay was choppy and the self-pauses were jarring. The game keeps
    Next Turn with tier-scaled turn lengths (no balance change). What stays: the date is the
    headline of the bottom bar (the turn number below it), and the v1.19 auto-advance idea is
    dropped with the clock.
  - *Choices pop up after each turn.* After Next Turn, the turn's decisions appear one at a time
    as event windows over the map, with their country highlighted, in the order their facts
    happened (each card records its quarter): the story, then two or three choice buttons, each
    with a one-line effect and the full detail on hover. No separate review step, except a confirm
    when a choice costs PP. Moments without a choice are map pickups and toasts. The board becomes
    the journal of past cards. Answers take effect from the next turn, as before.
  - *The offseason screen.* When the offseason opens, the turn opens on one screen in a set order:
    the season review (champion, new star, stories), then everything the offseason allows in one
    place — back or drop stars, amend a rule, promote leagues, move the seat, name or rename the
    trophy — each showing its price against the PP the player has ("60 PP · you have 39"). It
    stays open until the player plays the next turn. It is the home of future league business: sponsors, TV
    deals and the rest of the business layer arrive here. With it, locked controls elsewhere need
    no countdowns. *Built 2026-10-05 (step 5):* it opens by itself only when the player is on the
    world map (taking over another screen mid-task was disruptive); elsewhere its tab appears in
    the nav while the offseason is open. The Flagship tab and the Rulebook show stars, the seat,
    the trophy and the rules read-only. Promotions list the five leagues with the biggest
    followings, with the rest a click away; the season's decisions stay on the map, and the review
    says how many wait there.
    *In four pages since v1.64 (build plan 2.56; decided 2027-01-01 from two mockup pages):* one long page had grown to
    between five and nine window-heights. Now: *The season* (last season beside the year's agenda), *Your league*
    (agreement, stars, youth, rules, Elite), *Money and stadiums* (deals, tickets, the venue, home and trophy) and *The
    world* (promotions, the fund's budget, directors, the World Championship). What can be acted on is a full card, two side
    by side; the rest is one line that says how it stands and opens. Long lists show three. In a quiet year you read one page.
    *Next Turn waits* for the two matters it used to settle without the player, the players' agreement and the World
    Championship's host; one click accepts what is asked, or takes the host you would have got. A rule change's review takes the
    place of the rules list and sums up the traditions it offends in a line. Rejected: one page with folding cards; a page that
    skips what is quiet. The finer visual design waits for the UI pass.
  - *Offseason timing.* The offseason opens on the first turn that starts after the season ends,
    so the season's cards and its new star are in front of the player while it is open.
    Offseason actions take effect when it closes, before the next season's first matches (a seat
    move included). This is a small sim change; the win contest is remeasured once.
    *Built 2026-10-05 (step 1):* a season started by closing the offseason lasts a full year, so
    with every turn length dividing a year it ends on a turn boundary (after a tier change, at
    most one season ends mid-turn and the rest of that turn is a break with no matches). The
    campaign's first season, and one restarted when the seat is sent home, run to the configured
    quarter. Retired players are replaced when the season ends, so the offseason shows every
    club's new leading player; the club count follows the tier when it closes. A star dropped in
    the offseason is recorded against the season just finished.
  - *The backing price stays (choose pain).* 60 PP base: the first star is usually not affordable
    in their first offseason, and the screen shows the gap as a goal to save toward.

**Turn anatomy:** (v1.25: decisions pop up over the map after Next Turn, in the order they
happened; the offseason gathers league business on its own screen.)
1. **Recap** — map animates the elapsed quarters; pickups appear; headlines.
2. **Decisions** — 0–3 decision cards.
3. **Global** — spend PP on growth nodes, reassign focus slots, change rules.
4. **Leagues** — operator decisions in active markets (see League attention below).
5. **End turn** — simulation runs the turn's quarters.

| | First 10 min (tier 1) | Mid game (tier 3) | Late game (tier 5) |
|---|---|---|---|
| Turn length | Quarter | ~Half-year | Year |
| Active markets | 1 (anchor) | 6–12 | 30+ |
| Focus slots | 1 | 3 | 5–6 |
| Pickups per turn | 1–3 | 10–15 | 20–40 |
| Decision cards | 0–1 | 2 | 2–3 |
| Target real time per turn | ~1 min | ~3–5 min | ~5–8 min |

**Campaign setup:**
1. **Choose the anchor country** — every market is selectable (yes, Tuvalu). Each shows an
   automatic 1–5 star difficulty rating with short deadpan reasons ("Isolated: few neighbors."
   "Cricket is not a hobby here."), computed from population, wealth, rival hardcore saturation,
   neighbor/language connectivity, and media market size (weights in config). A few recommended
   starts are highlighted for first-time players.
2. **Design the genome** — with qualitative hints (+ / ++ / −) for the anchor country only. No
   world affinity preview; where the sport catches on abroad is discovered in play.
3. **Name the sport and the founding club** (generated default, editable); choose difficulty preset
   (Easy / Normal / Hard); optional visible, shareable seed. **Choose the season format (decided
   2026-10-02):** *European* (the league table decides the champion) or *American* (the same
   regular season, then playoffs). It is identity, not a genome trait: it never touches affinity,
   and it applies to the flagship wherever the seat goes.
4. **Founding character (decided 2026-09-26)** — gives the sport color beyond its rules:
   birthplace (e.g., schoolyard, factory, beach, barracks), ethos (e.g., gentleman's game,
   working-class game, rebel game), colors and a simple emblem (pulled forward from the Phase 2
   editor), and the sport's own terms (what a score, a match and a season are called). Birthplace
   and ethos seed Culture (which traditions tend to form and how fans react to change). They
   never touch affinity, so genome balance is unaffected. Terms are nouns placed into complete
   templates, never sentence fragments.
5. **Sport identity, as built first (decided 2026-10-04, v1.18).** One build covers names,
   founding character, terms, a preset emblem, the rulebook page and the field diagram; the full
   logo and kit editor and image export stay Phase 2.
   - *Names:* the sport's name (a generated default from the seed, editable, with a re-roll), the
     founding club and its ground. Free text is trimmed and length-limited (config).
   - *The founding club is a real flagship club at the anchor:* the player picks its town from the
     anchor's real places (places.yaml) and names it; its ground is named too, the first candidate
     for a famous venue. It plays like any club: its strength is rolled as founding clubs' are.
   - *Founding character:* a birthplace (schoolyard, factory, beach, barracks, village green,
     docks) and an ethos (gentleman's game, working-class game, rebel game, family game), chosen
     at setup now. Since v1.22 birthplace biases which traditions form and ethos how fans take betrayal (Culture).
   - *Terms:* what a score, a match and a season are called, chosen from preset nouns that carry
     singular, plural and title forms in the locale file; used only as nouns inside complete
     templates. Free text terms are not offered (they read badly in templates).
   - *Emblem:* a preset shape, icon and two colors from a palette. Shown in the campaign identity
     on the map, the flagship screen, the founding club's table row and the rulebook.
   - *Where it lives:* a Rulebook page under "Your sport": emblem, name, founding facts, the
     genome as almanac prose (odd trait pairings earn deadpan lines from content), and the field
     diagram drawn from surface, footprint, team size, equipment and play structure. Rule
     amendments join it with rules evolution.
   - *Saves:* older saves load with generated defaults (the anchor's first club becomes the
     founding club with its name unchanged).
   - *Built 2026-10-04:* setup is two pages (the sport, then the founding), each fitting the
     window. Players a side by team size: 5 / 8 / 11. The league's text (flagship screen, Stars
     panel, season and star cards) uses the sport's terms; the offseason keeps its name.

**Starting state:** the anchor country has a tiny founding Amateur league, a tiny hardcore base
(the founder's friends and family), and a small casual base. The player has a small PP stash. The
single focus slot starts on the anchor but can be moved, so attention tension begins on turn 1.
The loss condition is live from the start; early tuning keeps early collapse very unlikely. All
starting values in config.

**League attention (no inbox):** League operator decisions surface through three mechanisms, with
no list or inbox anywhere:
- **The map is the signal.** Countries needing attention show it directly on the map (pulsing
  border for a health drop, icon for a sponsor offer, rival color creeping in). A "next country
  needing attention" key prevents missed issues.
- **The offseason.** League business (sponsor and TV renewals, etc.) happens in the offseason
  rather than trickling in every turn — quiet turns punctuated by a busy offseason (v1.24).
- **Crises become decision cards.** Urgent league problems compete for the capped decision-card
  slots; anything that doesn't surface takes its free default (standing policies parked, v1.30).

**Delegation (scaling to 30+ markets):**
- **Standing policies (cut 2026-11-01, v1.40; parked 2026-10-07, v1.30):** league directors'
  traits replace them. As first designed, a small set of global
  defaults with per-country overrides (minimum acceptable sponsor offer, ticket pricing stance,
  routine-crisis response) resolving offseason business the player doesn't touch. Since v1.11 there
  is nothing to delegate: other leagues run on the simple model with no business of their own,
  untouched flagship offers lapse, and event cards fall to their free defaults. Policies return if
  other leagues ever gain business. Cut in v1.40: directors' traits bend the simple model instead.
- **Focus slots define hands-on involvement.** Offseason business surfaces to the player only
  in focus countries, through their league directors (v1.40); elsewhere leagues run on the simple model. Focus means both
  "where I push growth" and "where I personally operate," which feeds anchor-neglect pressure.
- **The player is the commissioner of one league: the flagship (decided 2026-09-26).** Deep league
  management (named teams, standings, stars, real sponsor and TV deals) happens there and only
  there; see Flagship league. Every other league runs on the simple model.
  "Commissioner" is the player's title alone.
- **League directors (Phase 1, not Phase 0):** hireable per country for leagues other than the
  flagship; execute policies with trait-driven bias (e.g., Frugal banks cash and skips marginal
  sponsors; Showman pushes early promotion; Scandal-prone gets results but generates story
  events). Paid from league cash. They are also the advisor voice for league issues. (Named
  "commissioners" before v1.11.) Revised in v1.40, below.
- **Parked items, topic 1: other leagues' people (decided 2026-11-01, v1.40).** Every number is
  config (`directors`); trait names and effects are content.
  - *Directors only in focus countries.* A league in a focus country, other than the seat's
    league, has a league director while the country holds a focus slot. Focus already means
    "where I personally operate"; a director is that attention made a person, and the cap keeps
    it manageable (1 to 5 directors). A focus country with no league has none.
  - *Arrival and departure.* When a focused country's league forms, or focus lands on a country
    with a league, a director is drawn on the directors' own random stream. When the focus slot
    leaves, the director leaves with it (their term ends; no severance) and their trait stops
    applying. Focus that returns draws a new director.
  - *One trait, no policies.* Each director has one trait that bends the simple model's numbers
    for their league only (rates, income lines, costs, promotion readiness) and may bring story
    cards. Starting set: Frugal (lower costs, slower conversion), Showman (more gate and media,
    higher costs), Grassroots (faster hardcore conversion, less revenue), Scandal-prone (better
    results, scandal story cards). The list is content and tuned by measurement.
  - *Salary from league cash,* by tier (config), a money sink where cash piles up late.
  - *Replacing a director* is an offseason action: severance (quarters of salary, config) from
    the league's cash, then a choice among a few drawn candidates (`directors.candidates`)
    with their traits shown.
  - *Advisor voice.* A league's cards in a director's country carry the director's name.
  - *Faces of the past.* Every director's term is recorded (league, tier on arrival and on
    leaving, promotions, years); the Builders wing reads those records.
  - *Built 2026-11-21 (directors, tech plan 2.26 step 1):* arrival, departure, traits, salary,
    replacing, the scandal card and the advisor voice. A director arrives when End Turn runs
    with the country in a focus slot. Asks and patience built 2026-11-21 (tech plan 2.26 step
    2); partner rule proposals built 2026-11-21 (step 3), from partners whose deal has a
    clause, so declining is a miss on that clause; the Builders wing built 2026-11-21 (step 4).
  - *Directors' asks (decided 2026-11-21, v1.41), replacing their rule proposals.* Directors care
    about their own league, not the global rulebook: the sport cannot be reshaped every decade.
    - *One ask an offseason across all directors:* the most pressing wins, so each stays an
      event. Asks are decision cards from a list in content, each tied to traits:
      **promotion push** (showman: the league qualifies or nearly does and wants to go up now;
      accepting promotes it with less from investors), **hold the money** (frugal: skip a
      promotion it qualifies for, or bank cash; the payout and promotion wait a year),
      **community drive** (grassroots: PP for a year of faster hardcore conversion there; a youth
      program once those exist), **keep our star** (any trait: the flagship's talent pull is
      after their best standout; accepting blocks it, and the flagship club takes a young
      replacement), **host something** (showman: bid for the World Championship, or stage a
      flagship exhibition there that lifts the broadcast). More asks are content.
    - *Patience (choose pain).* Each director has patience: two declines in a row and they
      resign. The term ends with no severance, a new director is drawn with a random trait, and
      the league takes a small health hit from the turmoil.
    - *Scandals stay* as the scandal-prone trait's cost, not an ask.
    - *Moving an underperforming team* belongs to the flagship, the only league with named
      clubs; see Club relocation below.
  - *Club relocation (decided 2026-11-21, v1.41).* A new voice at the flagship: a club's owners.
    - *When:* a seat club finishes in the bottom two for `relocation.badSeasons` seasons running
      (about 3) and a bigger real town in the seat country has no club. At most one ask an
      offseason, as a decision card from the owners.
    - *Moving:* the club keeps its nickname and its record and moves to the bigger town. Town
      size changes no number today, so the move brings what a bigger market brings in the
      model: new owners' money (a club rating lift) and a year of faster casual conversion in the
      seat country. In the old town the club's traditions are betrayed (its derbies, chants,
      club rite and famous ground) and part of the seat's hardcore following turns casual.
    - *Declining (choose pain):* the owners' losses, a cash hit to the flagship league. The ask
      returns after the next bad season. Like declining a partner's rule proposal, the free
      default here is not free.
    - *Built 2026-11-21 (tech plan 2.33).* Bots take every move, about 5 a campaign; the #1
      contest holds (lead lost before the win in 19 of 35 pacing campaigns).
- **The player can always intervene** in any country directly. Delegation is a default, not a
  lock.

**League tiers:** Each country has a single top league (no multi-division pyramid, no promotion/
relegation). That league progresses through professionalization tiers, giving football-pyramid-
style gradations of maturity: **Amateur → Semi-Pro → Professional → Elite**.

- **Formation:** a country has fans only (no league) until its hardcore fans cross a threshold;
  then an Amateur league forms automatically (milestone pickup) and the country becomes an active
  market. The anchor country starts with an Amateur league.
- **Promotion is the player's call.** Once a league qualifies (hardcore fan base + cash reserve
  thresholds), the player may promote it during the offseason. Promotion costs cash and
  raises running costs — going pro too early can sink a league. (Contrast: PP tiers promote
  automatically.)
- **Relationship to the League Health Ladder:** health is the league's condition within its tier.
  - *Voluntary step-down:* a league at Near-Collapse may restructure one tier down, resetting to
    Struggling at the lower tier, with hardcore demotion and a major Moment. Can endanger a PP
    tier's breadth condition.
  - *Non-anchor collapse:* the league folds; fans remain; an Amateur league can re-form later.
  - *Anchor collapse:* ends the game at any league tier.
- **Flagship league:** one league worldwide is the sport's "top" league, designated by player
  assignment. The flagship attracts the best talent (stars transfer toward it), boosts the media
  reach spread channel from its country, and carries higher stakes (more revenue; its troubles
  ripple to fans worldwide). Multiple leagues can reach Elite.
- **The commissioner's seat (decided 2026-09-26).** The player personally runs the flagship. It
  answers playtesting that found the game thin: one league to care about, with the planned league
  and business depth concentrated where the player sits instead of spread thin across 30 markets.
  The depth must feed the global spread (talent, media reach, stories), never compete with it; the
  map stays the game.
  - *Starts at the anchor.* The anchor league is the flagship from turn 1, which fills the long
    Backyard Game stretch and ties the deepest league to the one whose collapse ends the run.
  - *Moving the seat hurts (choose pain).* The flagship is reassignable only during the
    offseason. The former flagship's country pays a purist cost (it feeds anchor resentment when the
    anchor is left), and its league drops to the simple model (with a league
    director if the country holds a focus slot, v1.40).
  - *Only Professional or Elite leagues can take the seat (decided 2026-10-02).* The anchor is the
    one exception: it holds the seat from turn 1 at any tier. Moving the seat abroad needs a
    league that has already professionalized, so the player cannot park the seat in a fresh
    Amateur league to dodge the anchor's troubles.
  - *A folded flagship sends the seat home (decided 2026-10-02).* When a non-anchor flagship
    collapses, the seat returns to the anchor at once, outside the offseason. The return is
    free: the collapse itself is the pain (its fans, cash and stories are lost), and the anchor
    gets its commissioner back.
  - *Parked items, topic 2: seat follow-ups (decided 2026-11-01, v1.40).*
    - *Only the flagship signs deals, for good.* Deals are the commissioner's work; other
      leagues keep one combined revenue line, bent by a league director's trait (topic 1).
    - *The birthplace outlived sends the seat abroad, free.* When the anchor league folds after
      the win while holding the seat, a decision card asks where the seat goes among the
      Professional and Elite leagues; its free default is the eligible league with the most
      hardcore fans. The move is immediate, outside the offseason, with no purist cost (the
      collapse is the pain). With no eligible league the seat waits dark at the anchor and the
      card returns once one qualifies. If a league re-forms at the anchor first, the seat stays
      home with it. Built 2026-11-21 (tech plan 2.27): up to three leagues offered.
    - *A seat league abroad that steps down below Professional loses the seat (choose pain).*
      The seat returns home when the offseason closes, and the league pays the purist cost of
      being left, as for any seat move. This closes the loophole around seat eligibility. The
      anchor stays exempt: it holds the seat at any tier. Built 2026-11-21: a move to another
      eligible league asked for in that offseason still goes ahead instead.
    - *Too few decisions or nothing to get attached to?* Closed as a design question: the seat,
      stars, traditions and the offseason answer it. The next playtest watches for it.
  - *First build of the seat's depth:* named teams, results, standings and a few named stars
    (system 4), plus real sponsor and TV deals with length, annual value and demands (system 7).
    Venues, youth programs, expansion teams and full rosters come later.
  - *The flagship season (decided 2026-10-02).* One season per in-game year; the offseason
    follows its end (v1.24). Every club plays every other club home and away. European format: the top
    of the table is champion. American format: the top clubs (4 when there are 8 clubs, 8 from
    12 up) play single-match knockout playoffs, with the higher seed at home. Club counts grow
    with the league tier: 8 Amateur, 12 Semi-Pro, 16 Professional, 20 Elite (config); promotion
    admits generated expansion clubs, and a step-down drops the newest. Clubs are based in real
    towns and cities of the flagship's country with invented nicknames (no real clubs, and no
    invented places).
  - *Club strength (decided 2026-10-02).* Each club has a rating that drifts randomly every
    season and is pulled toward the league's financial health, so dynasties form and fade and a
    struggling league plays worse. Stars plug into this rating when they arrive.
  - *The purist cost of moving the seat (decided 2026-10-02).* The country the seat leaves loses
    a config share of its player hardcore fans to casual, a larger share when it leaves the
    anchor, and more where traditions are held (v1.22). Anchor resentment replaces the anchor share
    (v1.40, Late-Game Pressure). The return home after a folded
    flagship costs nothing.
  - *Every other league* stays on the simple model: fan buckets, one cash line, the League Health
    Ladder, promotion and bailouts.

**Simulation depth by league tier** (the flagship; other leagues stay on the simple model):

| Stage | Simulated |
|---|---|
| No league | Fan buckets only |
| Amateur | Named teams, results, standings, one named leading player per club |
| Semi-Pro | + more star places (see Flagship stars) |
| Professional / Elite | Full rosters (a later phase; Phase 1 keeps one leading player per club, decided 2026-10-03) |

Even full rosters carry only what stories, records, and costs use: ratings, stats, careers,
transfers, and **contracts**. Contracts exist to build up the league's running cost (payroll
scales with player quality and league tier) — the player does not negotiate them. No training or
tactics. Phase 0 remains abstract (no individual players).

**Secondary loop:** Hitting popularity goals in specific countries/regions and watching the
resulting visible movement — new leagues forming, heatmap shifting, stories emerging. This is the
session-level payoff between "spend PP this turn" and "win globally."

**Primary decision:** Which country/market to push into next.

**Win condition:** Become the #1 sport by global Fandom Score (see Fan Model below) and hold #1
for X consecutive turns (X is a config value, set during balancing). Winning does not end the
campaign — the player can keep playing past the win.

- **The hold counts only at tier 5 (decided 2026-09-18).** A turn counts toward the hold only if
  it ends with the sport #1 *and* at PP tier 5 (Global Religion); a turn short of either starts
  the hold again. A Backyard Game cannot be the world's sport: a tiny anchor whose league never
  goes Semi-Pro stalls the tier track, and must not be able to win around it.
- **X = 30 turns** (set 2026-09-18 at 36, retuned 2026-09-19 once the hold became a contest). #1
  arrives a few turns after tier 5 on a typical anchor, and rivals then fight for it, so 30 puts
  the first win at about turn 200 (inside the pacing tolerance of the ~180 budget). Tier 5 turns are years: the hold is about 30 years.
- **The hold is a real contest (decided 2026-09-19).** Of the campaigns that take #1, about half
  lose it at least once before the win. See Late-Game Pressure.
  - *Rivals must be able to win ground back (decided 2026-10-04, v1.17).* Measured: once the
    player first passed the best rival, the lead only grew (about +1% of the rival's score every 5
    turns); every loss of #1 was a wobble in the first few turns at parity. Rivals that hold their
    ground and only slow the player cannot make a contest, and stronger defense made losses rarer.
    Two mechanisms fix it (choose pain): **reclaim**, a countermove near #1 that wins the player's
    hardcore fans back where a rival is the incumbent, and **world championships**, the rivals'
    dated quadrennial tournaments that lift them everywhere for a year. The target stays about
    half. Details under Rival AI.
  - *Built 2026-10-04:* a world championship lifts its rival's world Fandom Score about 1% at the
    peak (soccer 1.1%, cricket 1.4%) and fades over about three years, so the player must pull
    about 1% clear to ride one out. Reclaim acts only once the player is past #1 (the top of the
    near-top ramp), at 0.5% of their hardcore fans there per quarter for 12 quarters. Measured
    (pacing, builder, 12 anchors × 6 seeds, 200 turns): #1 lost before the win in 36 of 68
    campaigns (53%, was 33%); first win median turn 159–164 (was 158). A stronger first build
    stopped every campaign short of #1.
  - **The fight for #1, retuned (v1.62, build plan 2.54; decided 2027-01-01 from a mockup page, option 2 of 3).** The
    sessions since had made it too hard: #1 was lost before the win in 81% of the campaigns that reached it, and 21 of 56
    won. Every loss was to soccer, by about 1%, and most came in its World Cup year.
    - *The defense peaks just before #1,* not just past it, so the hardest part is the climb and a narrow lead is no longer
      met by a new wave. *Each reclaim takes less:* 0.3% of the hardcore fans there a quarter (was 0.5%).
    - *The world program is worth its money:* standard keeps some hardcore fans (they age out 10% slower) and generous
      more (30%, was 20%). Bare and the prices are as before.
    - *The news says why #1 was lost:* how far ahead the rival is, and up to three things that moved it over the past
      year, biggest first, with the fans each really moved: a world championship, a boom, youth programs and media blitzes,
      fans won back, reversals. If nothing stands out, the lead was too thin to last an ordinary year.
    - *Every loss is told.* The front page rests five years; a loss in between is an ordinary story with the same reasons.
    - *Measured* (builder, 340 turns, 48 campaigns on seeds never used for tuning): #1 lost before the win in 26 of 48 (54%,
      target 35–65%); 32 won, the median in year 70. Harder countries: 6 of 10 won (4 before). Tier arrival has not moved,
      and the no-player drift check passes.
- Taking #1, losing it (and to which rival), and the win itself are permanent landmarks, recorded
  at any tier.

**Post-win play:**
- **Anchor collapse no longer ends the campaign** after the win. It becomes a major Moment ("The
  sport has outlived its birthplace") recorded permanently.
- **Legacy goals:** optional post-win targets (e.g., #1 on every continent, overtake soccer in its
  heartlands, Elite leagues (100 since v1.38), a league in every market, a century as #1). Natural Steam
  achievements.
- **Rivals can retake #1.** Losing #1 is a Moment and it can be regained; the original win stays in
  the Almanac.
- **Retire:** available any time after the win; plays a final retrospective (heatmap timelapse,
  rulebook amendment history, Hall of Fame highlights) as a 9x16 key moment.

**A late game with an ending, topic 1: legacy goals and retiring (v1.38, 2026-10-13).** The six
decisions were first taken on the recommended option because they were not answered; *the
designer confirmed all six on 2026-10-13*, and asked for the Elite goal to be harder (below).
- *The goals (1a):* the five above plus two from the world stage, as one checklist: #1 on every
  continent; lead soccer in its heartlands; 100 Elite leagues; a league in every market; a
  century as #1; host the World Championship on every continent; the birthplace wins the World
  Championship.
- *Seen and earned at any time (2a):* listed from the start, earned before or after the win.
  This replaces "post-win targets" above. A goal once met stays met, even if the lead is lost.
- *No reward (3a):* a permanent landmark, a headline card and a line in the Almanac. Nothing
  that makes #1 easier.
- *Retiring (4a):* any time after the win; it ends the campaign with the retrospective and the
  save stays loadable.
- *The retrospective (5a):* one page from retained records: the timeline of landmarks (since v1.63 the book of the sport), the fan
  chart by year, the rulebook's amendments, Hall of Fame highlights, the world champions and
  the legacy goals met. The animated heatmap timelapse waits.
- *The late PP and cash surplus (6a)* is its own topic, after this one.
- *Built 2026-10-13 (the goals):* how each is read, with numbers in config (`legacyGoals`). A
  continent is led when the sport's Fandom Score there beats every rival's. The heartlands are
  the 10 markets where soccer started with the most hardcore fans. Years as #1 are the yearly
  records in which the sport was first, not in a row. Hosting counts tournaments played. In two
  200-turn bot campaigns three goals were met by turn 94 (five Elite leagues, a league in every
  market, the birthplace's title) and four were not: 3 of 6 continents, 4–5 of 10 heartlands,
  36–45 of 100 years, 5 of 6 host continents. Five Elite leagues and a league in every market
  come early (turns 53–77); they may want to be harder.
- *The Elite goal is 100 leagues (2026-10-13, the designer's call to raise it).* Measured in four
  200-turn bot campaigns before choosing the number: bots promote in bulk, so a small raise does
  nothing (5 leagues at turns 52–68, 15 at 56–72, 30 at 58–74). 100 comes at turns 72–88, about
  twenty turns later than five did; all 127 markets big enough for Elite come at 110–120; the win
  at 144–162. A league in every market stays as it is, the list's early goal.
- *Built 2026-10-13 (retiring and the retrospective).* Retire is offered on the world map's
  objective card once the sport has won, behind a confirmation that says it cannot be undone.
  It ends the campaign: no more turns and no more actions. The campaign is autosaved as it
  ends, can be saved by hand, and a retired save opens on its retrospective. The page: years,
  fans, world rank, leagues, flagship seasons and Hall of Fame members; the fans-by-year chart
  against the rival sports; a timeline; the legacy goals with the years they were met; every
  world champion and host; the six most decorated Hall of Fame players; the rule amendments.
  The timeline keeps turning points only: the founding, the first star, the first league abroad,
  each new tier, the first Elite league, the championship's founding, every time #1 was taken or
  lost, the win, seat moves, the birthplace outlived, legacy goals, the retirement. The world
  map can still be looked at; the offseason screen no longer opens. Bots never retire.

**A late game with an ending, topic 2: the late surplus (v1.39, designed 2026-10-13; built
2026-10-30 to 10-31; build plan in tech plan 2.25).** Measured first, in two 200-turn bot campaigns (Nigeria, Germany): the
surplus is in cash, not PP. At turn 200 the flagship league held $260–647B against $0.4–0.5B of
costs a year (income $4.5–10.2B a year); all other leagues together held $10–11 trillion and
added $190–205B a year. PP on hand was 1–2 turns of income with 23–26 of 60 growth levels still
unbought, so bots show no PP surplus; the third playtest did (about 100K banked), and that half
is the second part of this topic. Cash comes first.
- *Decision 1, what closes the cash gap (1a):* a collective bargaining agreement. Players claim
  a share of league revenue. At the flagship the player negotiates it every few seasons, and
  talks that fail mean a strike or a lockout. Every other league pays a fixed share with no
  decision (the flagship is deep, the others stay simple). Not chosen: a silent revenue share
  everywhere (no gameplay), new things to buy with cash (spending would have to grow 10 to 20
  times), flattening late income (undoes the v1.34 money scale).
- *Decision 2, where the rest goes (2a):* a players' share alone leaves about half the surplus
  piling up, so the clubs take the rest. Players get their share (about half of revenue). The
  league keeps a reserve of a few years of costs; anything above it is paid out to the clubs and
  leaves the game. Cash becomes a cushion that can be lost, not a score that only grows. Venue
  building and bailouts are paid from the reserve, so big projects need saving up. Not chosen:
  clubs take everything each quarter (venues would need a new way to be paid for), a players'
  share only (the problem returns later), a share set to close the gap alone (about 90%, far
  from any real league).
- *Built 2026-10-30 (tech plan 2.25 step 1, the payout and the fixed share):* every league keeps
  a reserve, the larger of 3 years of its costs and its next venue level's price; a quarter's
  profit above it is paid out to the clubs, never more than that quarter's profit, so a one-off
  windfall (hosting) stays until it is spent or lost. From Professional up the players take
  50% of income in place of the payroll baseline; the flagship runs on a default agreement at
  50% until the talks. A payout is not a loss: league health reads operating flow, payouts
  added back. Measured in three 200-turn builder campaigns: Elite league cash at the end fell
  from $10.6T to $0.44T a campaign (834 to 3.0 years of costs), the seat's from $5.5B to $0.3B;
  wins 3/3 both, the win median turn 146 to 153 (the seat promotes later), #1 lost before the
  win in 2/3 (1/3 before); no folds and no Near-Collapse; the collapse experiment unchanged.
  The league card shows the reserve and what is paid out. Away from the seat the reserve still
  counts the next venue level, which only the seat builds, so small leagues never pay out.
- *Built 2026-10-30 (tech plan 2.25 step 2, the agreement and the talks):* the levers are a
  share of 45–55% in whole points, a term of 3, 5 or 7 seasons, the cap off or on, and a low,
  standard or high minimum wage (1 point less, nothing, 2 points more on the payroll; live
  now). The union counts an offer in share points: the share, plus the minimum wage's cost, less
  1 point for the cap and half a point for each star playing, less 1 or 2 points for a 5- or
  7-season term. Its ask is the shortest term, no cap, a standard minimum wage and a share of
  50 + 10 × (the seat's operating margin before the players − 0.5), kept in range: late, rich
  leagues are asked 55%. An offer short of the ask by g points is refused with chance g ÷ 3,
  shown as the levers move: will sign, on the edge with the chance, will refuse. The default
  terms before the first agreement are the middle of each lever. Between talks the card shows
  the terms in force and when talks reopen.
- *Built 2026-10-31 (tech plan 2.25 step 3, what the levers do):* with the cap in force, club
  ratings revert to the league mean 50% harder at each season's end and drift at random 25%
  less, and no star's wage rises past 1.5 times a new star's. The growth tree's Salary Cap and
  Star Pay no longer touch the players' share from Professional up (the agreement owns pay
  there; they still scale star wages and the payroll baseline below Professional), and the
  agreement's cap stacks with the node's. The minimum wage scales the chance that an opening
  draws a standout on its own: × 0.6 low, × 1 standard, × 1.4 high. Because a high floor now
  buys something, the union counts minimum-wage points at half a share point: a high floor costs
  the player a net point at the table, and a low one saves half a point. Measured in three
  200-turn builder campaigns, the builder taking the cap while the union counts it at 3 points or
  less: the cap was in 5 of 79 agreements (15 seasons, early, while few stars played), the most
  successful club's share of titles fell from 15% to 12%, close finishes stayed at 41%, star
  wages stayed at 7% of the seat's costs, and talents pulled went from 60 to 54 a campaign
  (low minimum wage in 2 agreements, high in none). Wins 3/3 both, win turn median 151 to 145,
  #1 lost before the win 2/3 to 1/3. Late, the cap cannot be bought safely: 6–8 stars make it
  worth 4–5 points to the union while the ask is already at the top of the share range.
- *Decision 3, how the talks work (3b, against the recommendation of a single answer to the
  union's ask):* several levers on the table. The player sets the players' share, the term
  length, a salary cap and a minimum wage, each with its own effect. Deeper and closer to real
  bargaining; it is several times the build and balance work of one answer, and four numbers to
  explain. Not chosen: one answer to the union's ask (accept, meet in the middle, hold the
  line), and no talks at all (the share drifting by itself, strikes as event cards).
- *Decision 4, what the levers do (4a):* each lever touches one system, and the union weighs all
  four when it answers.
  - *Share* (about 45 to 55% of revenue): the cost, and the union's main want.
  - *Term* (3, 5 or 7 seasons): longer buys quiet, and the union wants more for it.
  - *Salary cap* (off or on): on, the flagship's clubs stay closer in strength, so title races
    are tighter, and star wages are limited. The union counts it against the offer, more so the
    more stars the league has.
  - *Minimum wage* (low, standard, high): costs up to a few points of revenue; a high floor makes
    standouts abroad more willing to join the flagship (talent pull).
  Not chosen: fans taking sides over a stingy deal (hardcore loss at the seat even when the
  union signs), and levers that move only money and strike odds.
- *Decision 5, how the union answers (5a):* a stated risk, then one roll. As the levers move, a
  review step shows the union's read: will sign, on the edge (the chance of a stoppage as a
  number), or will refuse. The player confirms once and the roll is made then, on the
  agreement's own random stream. Certainty can always be bought by giving more. Not chosen: no
  dice (a shown line the union signs at, so a stoppage is only ever chosen), and a mood in words
  with the odds hidden.
- *Decision 6, what a stoppage costs (6a):* the season is lost. No flagship season that year:
  no matches, no champion, no gate or TV income at the seat, and the broadcast into other
  markets goes dark. Deal clauses count as missed. Hardcore fans at the seat turn casual, as
  after a betrayal. Players age a year. It ends with the union's ask as the deal, on a short
  term: the fight and the season are both lost. Not chosen: a stoppage that runs on until the
  player gives in or wins (a second lost season), and a shortened season with a champion.
- *Built 2026-10-31 (tech plan 2.25 step 4, the stoppage):* as decided, with these calls. The
  lost season is a gap in the league's history (no champion, its number spent), not a season
  with no champion. 8% of the hardcore fans at the seat turn casual as it would have begun. The
  seat keeps its sponsors and naming rights; the gate, the media line and the TV deal stop, and
  no players are paid (a strike pays nothing). The term signed after a refusal counts the lost
  season as its first, so talks reopen two played seasons later. National teams are not on
  strike: a World Championship due that year is still played. Shown as a headline card, a notice
  and a dark broadcast on the Flagship tab, the season in review, and a line in the Almanac's
  roll of champions. Measured in three 150-turn media-rush campaigns (the bot accepts up to a
  40% chance of refusal), same seeds before and after: 22 stoppages in 52 agreements (median 6
  seasons lost a campaign, max 10). The seat's reserve absorbs the year (a median 3.0 years of
  costs as one began, 3.3 after), but its health fell to Struggling in 16 of 22 (2 before); no
  league folded. Wins by turn 150 fell from 3/3 to 1/3, #1 was lost 6 times instead of 3, the
  longest hold max 43 to 39 turns. Stoppages make the late cap matter more: it was already priced
  past the safe range late (6–8 stars), and a refusal now costs a season, so it is out of reach.
  *Decided 2026-10-31:* a late cap that is hard to get is fine; it stays as it is. Bots' stoppage
  risk is not tuned (media-rush's 40% is a bot's choice, not a balance target).
- *Decision 7, when the union arrives (7a):* at Professional. Amateur and Semi-Pro players are
  not professionals, and those leagues pay as they do today, so the fragile early game is
  untouched. When the flagship reaches Professional the union forms and the first agreement is
  negotiated that offseason. Other leagues pay the fixed share from Professional up. The payout
  above the reserve applies to every league at every tier (it does nothing while a league has
  no surplus). Not chosen: at Elite only (cash would still pile up through the Professional
  years), and from the first season (the whole early economy would need retuning).
- *Starting numbers, not decided (tuning, to be set in config and measured):* other leagues' fixed
  share 50% of revenue; a reserve of 3 years of costs. The reserve must still let a league save
  for its next venue level; if 3 years of costs is less than that price, the reserve is the
  larger of the two.
- *Decision 8, late rewards (8a):* the PP half, measured before deciding. Bots show no PP surplus
  since the growth tracks (1–2 turns of income on hand at turn 200, 23–26 of 60 levels unbought);
  the playtest that showed one predates the tracks. What is broken is that late cards pay noise:
  a champion card paid 22.5 PP against about 4,700 PP of income a turn. So early tiers keep PP,
  and from tier 4 a card pays in what its story is about: season and business cards pay cash
  into the flagship's reserve; tradition cards add a little tradition weight where they
  happened; star cards extend a star's pull for a season; rival and sport cards win casual fans
  in the card's country. All small, all local, none of it PP, so the #1 contest is not sped up
  scaling card PP up ended it, v1.32). Not chosen: cash only, new PP sinks (no surplus to sink
  yet), and waiting for a playtest. No late PP sink is added; revisit after a long playtest with
  the tracks.
- *Built 2026-10-31 (tech plan 2.25 step 5, late card rewards by kind; 2.25 is complete):* from
  PP tier 4 a card that pays PP pays one quarter of a league's running cost into its cash
  (season, business and star cards: the flagship league; rival and sport cards: the league of
  the card's country) or 0.05 strength to a tradition (tradition cards: their own, else the
  strongest at home in the card's country; the Hall's class: its inductees' legacies first). A
  card that paid no PP pays nothing, and a reward with no target (no league, no living weighted
  tradition) pays nothing. Reward cash is not profit, so the payout leaves it: it stays above
  the reserve until it is spent or lost. The card says what it pays, cash in dollars, and no PP
  line is left from tier 4. Measured in 200-turn builder campaigns on the same seeds as HEAD. As first specified (cash, tradition weight, a star's pull, casual fans; card PP gone), #1 was lost before the win in 19/24 against 12/24. Isolated on seeds 1–24: removing the card PP alone 18/24 (about 6,000 PP a campaign, roughly 1% of late income), a star's pull or casual fans with PP kept about 18/24, cash or tradition weight with PP kept no change. Fans won near #1 feed the rivals' gain-keyed defense. Decided 2026-10-31: no reward grows fans (star cards pay seat cash, rival and sport cards cash into their country's league), and the card PP becomes base income × 1.01 from tier 4 (prices measured without it). Then: wins 24/24 both, win turn median 152 to 153, first #1 turn 114 to 113, longest hold median 78 both, #1 lost before the win 12/24 to 13/24; the income share added 6,011 PP a campaign against the 6,028 cards had paid. Per campaign the cards paid 519 rewards: $0.16B into the seat league, $3.65B into other leagues, 12.7 tradition strength. The plain 3-campaign run (seeds 1–3): wins 3/3 both, win turn 145 to 155, #1 lost before the win 1/3 to 2/3 (noise at three seeds), PP on hand at turn 200 7,937 / 5,351 / 6,955 to 6,079 / 6,018 / 5,291, seat league $0.3B to $0.4B.

**Loss condition:** Before the win, the game ends if your *starting/anchor country's* league collapses (see League
Health Ladder below). A collapse on the turn the hold would complete still ends the game: the loss
is judged first. Other countries' leagues can collapse without ending the run — losing your
anchor market specifically ends it, because it's the soul of the sport you built.

---

## Systems — Build Phasing

*Note: this project has no fixed deadline and is built in open-ended, phased spare-time
development. Systems are not divided into "must have" vs. "cut" — they are sequenced by
dependency. Systems 1–8 constitute the point at which the core loop becomes playable/testable.
Systems 9–16 are real, planned, later-phase work in the same continuous build.*

**Phase 1 — Core loop (playable after this point):**
1. World map + country popularity — foundational; nothing else functions without it.
2. Sport creation/genome — the player's first real input; genome data feeds all downstream systems.
3. PP growth tree — the core global spend loop.
4. Persistent league/team/player simulation (tiered depth — see Progression & Economy).
5. Event/storytelling generator — what makes growth feel earned.
6. Rival-sport AI — the "antidote"/tension system.
7. Sponsor/TV/advertiser business layer — the operator-phase engine.
8. Rules-evolution system — the inventor identity's ongoing hook, available post-creation.

**Phase 1 additions (decided 2026-09-13):** lightweight versions of Hall of Fame, awards, and press
coverage move into Phase 1 — they are how stories reach the player, so the event generator can't
be judged without them. A simple venue capacity level is also needed in Phase 1 because gate
revenue is capped by it. Fuller versions remain in Phase 2.

**Phase 2 — Depth & richness (later-phase, same continuous build):**
9. Venue growth (mechanical — attendance accelerates casual → hardcore conversion; built
   alongside the business layer, not standalone).
10. Hall of Fame — a global "shrine," a persistent visible store of accumulated legacy/popularity
    over time.
11. Press coverage — flavor layer riding on top of the event generator.
12. World Championship — the sport's own World Cup-style tournament: scripted, single-elimination,
    every 4 years, using existing team-strength ratings (not a full qualification simulation). No
    multi-sport Games/Olympics equivalent.
13. National teams — lightweight roster-pull from top club players, built to support the
    World Championship.
14. Awards (e.g., league MVP) — pure content flavor.
15. Custom scenarios/challenges + Steam leaderboards — replayability layer, depends on a complete,
    tunable core loop. Planned scenario: a historical start (~1900) where the player's sport
    globalizes alongside real sports.
16. 9x16 camera-friendly design pass — not a standalone system; a visual discipline applied across
    key moment screens (see Tone & Art Direction).

---

## Progression & Economy

**Fan Model (per country, per sport):** Every country's population sits in three buckets for each
sport, your sport and rivals alike.

| Bucket | Meaning | Movement |
|---|---|---|
| **Uninterested** | Unaware of the sport, or aware and indifferent | Spread and media exposure move people out |
| **Casual** | Follows it sometimes | Converts fast, churns fast; decays back to uninterested without ongoing exposure |
| **Hardcore** | It's *their* sport | Converts slowly; very hard to lose |

- **Casual is non-exclusive.** A person can be a casual fan of several sports at once, including a
  sport another person — or they themselves — are not hardcore about.
- **Hardcore is exclusive.** A person is hardcore about at most one sport. Each country's hardcore
  population is a zero-sum pie split among sports, plus people with no hardcore sport. The
  casual → hardcore conversion is where sports actually compete, so rival defense emerges from
  the model.
- **Hardcore loss is demotion, not disappearance.** Hardcore fans drop to casual, never directly to
  uninterested, and only through specific causes: scandals, unpopular rule changes (purists),
  league health decline, or rival poaching. Casual loss is routine churn; hardcore loss is a
  visible event. The hardcore base is how the game represents strength built over time.
- **Winning over rival hardcore fans is slow (decided 2026-09-13).** Poaching works both ways and
  follows the same rule. Where a sport is strong, a small share of another sport's hardcore fans
  in that country demote to casual about the sport they held. From there they can become hardcore
  about the stronger sport through normal casual → hardcore conversion. The pull scales with local
  strength and is deliberately slow (rates in config): overtaking an entrenched sport takes decades,
  not seasons. The "other sports" bucket loses fans the same way but never defends. Rival defense
  slows the pull further.

**Fandom Score:** `hardcore fans + (casual fans × casual weight)`, using raw population counts,
summed across all countries. The casual weight (e.g., 0.3) is a config value. Casuals count, but
breadth alone cannot win — depth is required.

**Sport Genome:** The sport is defined by 10 trait axes (Phase 0), each with 3–4 discrete options
(decided 2026-09-13):

| Axis | Options | Kind |
|---|---|---|
| Surface | Grass field / Indoor court / Street / Ice | Identity |
| Equipment | Ball only / Ball + stick or bat / Protective gear | Identity |
| Physical profile | Speed / Strength / Precision / Endurance | Identity |
| Field footprint | Small / Medium / Large | Identity |
| Contact | None / Incidental / Full | Rule |
| Team size | Small (2–5) / Medium (6–9) / Large (10–15) | Rule |
| Match length | Short / Standard / Long (multi-hour or multi-session) | Rule |
| Scoring frequency | Low / Medium / High | Rule |
| Rules complexity | Simple / Moderate / Intricate | Rule |
| Play structure | Continuous / Stop-start / Innings | Rule |

Water as a surface option was cut (2026-11-01, v1.40): it would mostly measure coastline and turn a field sport into another genre.

- **Affinity = genome traits × country attributes.** Phase 0 country attributes: climate, wealth,
  urban density, existing sport culture (also the source of rival strength), media market size,
  language group.
- **Two conversion levers.** *Accessibility* (cost, simplicity, where it can be played) mainly
  accelerates uninterested → casual. *Depth* (strategy, skill ceiling, drama) mainly accelerates
  casual → hardcore. Wide-and-shallow vs. narrow-and-deep is a real strategic identity.
- **Levers attach to options, not whole axes.** Each option carries its own accessibility and
  depth modifiers, plus conditions on country attributes. Examples: Street is +accessibility in
  dense, lower-income countries; Ice is +affinity in cold countries and −affinity in hot ones;
  Intricate rules are +depth and −accessibility. All modifiers live in config.
- **Rival similarity.** Resembling a country's dominant rival makes casual conversion easier
  (familiar) and hardcore conversion harder (they already have that sport). Similarity is the
  weighted share of axes on which two genomes choose the same option (0–1), with per-axis weights
  in config. Every rival has its own genome in content.
- **No universal best option.** Design rule: every trait option helps in some countries and hurts
  in others. Verified in balance runs by the genome diversity of winning campaigns.
  - *Checked against the real countries (decided 2026-09-14):* content validation requires each
    option to help in, and hurt in, a real share of the actual countries. It is a guard so every
    choice stays a trade-off, not a literal law.
  - *Numeric conditions are relative to the world (decided 2026-09-14):* wealth, urban density,
    sport culture and media market conditions are neutral at the world's population-weighted
    average country and apply in full at the most extreme country. An option conditioned on wealth
    helps in richer-than-average countries and hurts in poorer ones, whatever the data's scale.
  - *Climate conditions are relative to the world too (decided 2026-09-21):* a climate condition
    is centred on the world's people, so an option's climate map averages out to nothing across the
    world and says only where the sport does better or worse than its own average. Geography
    decides *where* a sport catches on, never *whether* it can. Written literally, climate was a
    flat handicap that numeric conditions never had: the world's people are 45% tropical and 4%
    cold, so an option asking for cold paid its penalty across almost everyone and collected its
    bonus almost nowhere. The four options with the largest handicaps (Ice, Strength, Long, Continuous)
    were the four that balance runs never chose, and because an axis's top-quartile shares must add
    up to one, their dead weight was what pushed their neighbours past the dominance limit.
  - *Judged globally (decided 2026-09-14):* the no-dominant-genome check ranks campaigns by global
    Fandom Score, so a niche option must pay off enough in its niche to reach the top campaigns.
- **Identity vs. rule traits.** Identity traits (surface, equipment, physical profile, field
  footprint) are locked at creation and keep the sport recognizable. Rule traits (contact, team
  size, match length, scoring frequency, rules complexity, play structure) can change later
  through rules evolution, at a cost to hardcore purists.
- **All combinations are legal.** Odd pairings (ice with innings) earn deadpan rulebook lines;
  affinity handles the balance.

**Country attributes (Phase 0, decided 2026-09-13):** What affinity and spread read from each
market. All stored in content; every conversion curve and weight lives in config.

| Attribute | Values | Source |
|---|---|---|
| Climate | Tropical / Arid / Temperate / Cold | Main climate zones (Köppen groups) |
| Wealth | Real income per person → 0–1 score via config curve | Real-world data |
| Urban density | Real % urban population → 0–1 score via config curve | Real-world data |
| Existing sport culture | Share of population already hardcore about any sport (rivals + "other") | Derived from starting fan data |
| Media market size | Population × wealth score, shape set in config | Derived |
| Language group | One primary media sphere (~15 broad spheres) plus an optional secondary one | Content |
| Neighbors | Land borders plus hand-listed sea links (so islands have proximity spread) | Natural Earth + content |
| Continent | Africa / Asia / Europe / North America / South America / Oceania | Content |

- The secondary language sphere counts toward the language channel at a config weight (e.g.,
  India: Hindi-Urdu + English; Canada: English + French).
- Continent is what the tier-4 condition "pro leagues on N continents" counts.

**Big and rich markets (decided 2026-10-04, v1.21).** Every sport wants the population giants;
the game does not stop that, it makes them play differently.
- **A giant is many audiences.** Tastes vary inside India or China, so no rulebook can suit them
  strongly: a country's genome fit (every option's lever deltas) is softened the bigger its
  population is beyond a reference size (config). Giants are won by breadth and patience; fit
  is sharpest in mid-sized and small markets.
- **Wealth levels.** Each market has one of four wealth levels, named for what fans can spend on
  sport: **Shoestring, Modest, Comfortable, Affluent**. The income per person in the data is the
  World Bank's GNI per capita (Atlas method), the measure it classifies by, so the levels are its
  income groups (FY2026 thresholds for the 2024 figures). Each level carries config weights.
- **Wealth weighs Prestige.** PP income counts each market's Fandom Score × its wealth level's
  weight: a fan in the US earns more Prestige than a fan in India. The race for #1 still counts
  raw fans.
- **Rivals fight hardest where it matters most.** Rival defense is weighted by population ×
  wealth weight: rivals escalate sooner and spend first in big rich markets, so those are where
  the contest is fought.
- **Measuring:** genome differentiation is judged on the sport as invented (bots that never
  amend); the convergence that amendments cause is reported, not failed, because every sport
  adapting toward the same giant markets is natural.
- *Built 2026-10-04:* fit × min(1, (50M ÷ population) ^ 0.3), floor 0.3 (India about 0.36);
  Prestige weights 0.5 / 0.75 / 1 / 1.5; rival market value (population × weight ÷ 50M) ^ 0.15 in
  0.67–1.5, dividing escalation thresholds. Rich-market defense pushed #1 lost before the win to
  75%, so the world championships were scaled back (about a 0.75% lift): 37 of 70 (53%), first win
  median turn 163–169. Differentiation as invented 5 of 6 pairs (as before); with amendments the
  pairs share 3.8–7.2 top markets (reported).

**Real-world data (Phase 0, decided 2026-09-13):**
- **Markets:** FIFA member associations plus any cricket country missing from FIFA, limited to
  places with real sports salience (see Map and markets). Every addition or omission is noted with
  its reason.
- **Attributes:** population, income per person, and % urban from World Bank data, using one data
  year for all markets; national statistics offices fill gaps (UK home nations, some
  territories). Climate is the main zone where most people live, not most land (Australia is
  Temperate). Every field records its source and year.
- **Starting fan buckets (soccer, cricket):** published survey figures on sports interest where
  they exist ("very interested" → hardcore, "interested" → casual). Countries without surveys copy
  a similar neighbor. Every value is tagged with its source or "estimate: modeled on X".
- **"Other sports" bucket:** a default hardcore share per continent, overridden per country where
  another sport clearly dominates (e.g., the US, where Phase 0's "other" holds American football,
  basketball, and baseball).
- **Rival genomes:**

| Axis | Soccer | Cricket |
|---|---|---|
| Surface | Grass field | Grass field |
| Equipment | Ball only | Ball + stick or bat |
| Physical profile | Endurance | Precision |
| Field footprint | Large | Large |
| Contact | Incidental | None |
| Team size | Large | Large |
| Match length | Standard | Long |
| Scoring frequency | Low | High |
| Rules complexity | Simple | Intricate |
| Play structure | Continuous | Innings |

- **Compilation:** an AI research session builds the dataset as YAML plus a sources file, with
  estimates tagged. The developer spot-checks ~10 key markets (recommended starts, the biggest
  soccer and cricket countries) before the data is used for balance runs.
- **Built 2026-09-15 — 213 markets.** FIFA's 211 member associations minus Kosovo and Palestine,
  plus Tuvalu (an OFC associate, kept as the signature hard anchor) and the three ICC members
  outside FIFA (Jersey, Guernsey, Isle of Man). Saint Helena is left out: inactive ICC membership,
  about 4,000 people. The United Kingdom is not a market; its four home nations are. Population,
  income per person (GNI per capita, Atlas method) and urban share are World Bank 2024 figures,
  with national statistics offices filling the gaps; land borders come from GeoNames; climate,
  language spheres, sea links and the fan buckets are hand calls. `content/sources.yaml` records
  the source and year of every field, tags every estimate with what it was modeled on, and lists
  every addition and omission with its reason; content validation rejects a market missing any of
  it. A country's hardcore shares across all sports may not exceed `worldChecks.maxSportCulture`.

**Spread Model:** How the sport moves between countries.

- **Only casual exposure crosses borders.** Hardcore fans are always built locally (leagues,
  attendance, stories). A country's outbound spread strength = its hardcore + weighted casual fans
  (same formula as the Fandom Score), so hardcore fans are stronger evangelists.
- **Phase 0 channels:** *proximity* (neighbors: land borders plus hand-listed sea links),
  *language group* (shared primary or secondary media sphere), *media reach* (long jumps between
  large media markets). Diaspora and trade ties
  are later additions (they require per-country-pair data). PP growth nodes strengthen specific
  channels (e.g., media node → media reach, grassroots node → proximity).
- **Focus slots.** Pushing into a market means assigning it a focus slot, which boosts inbound
  spread and conversion there. The player starts with 1–2 slots and earns more at higher PP tiers.
  Slot scarcity keeps attention limited, which is what puts the anchor country at risk.
- **Cold launches allowed.** A country with zero exposure can be focused, but it is slower and more
  expensive in PP. Existing casual exposure makes a push cheaper, so organic spread shapes choices
  without dictating them.
- **Granularity:** country-level only for Phase 0, including large countries as single nodes.
  Sub-national regions are a possible later addition. Microstates use map markers.

**PP Income:** Two streams.

- **Base income:** earned every quarter, scaled to the Fandom Score with diminishing returns (each
  additional fan is worth slightly less PP).
- **Moment bonuses:** one-time PP for story beats and milestones — e.g., first league forms in a
  country, a country reaches 1% hardcore, a championship final, overtaking a rival in a country it
  held. Growth is literally earned by story.
- **Presentation:** moment bonuses appear as clickable pickups on the map (Plague Inc-style), each
  tied to its story.
- **Snowball control:** the primary lever is costs rising with each PP tier ("growing pains");
  diminishing returns on base income is the secondary lever.
- **Banking:** PP can be saved without a cap. No upkeep costs in Phase 0 — focus slots already
  limit attention. Revisit if balance runs show hoarding is a dominant strategy.

**Story → Mechanics (Event System):**

- **Two event kinds, both built from recorded simulation facts** (conditions → text → effects),
  referencing the real teams, players, and outcomes involved. Text never invents results.
  - *Moments* report something that happened (a final, a breakout star, a fan milestone) and apply
    effects automatically, often with a PP pickup.
  - *Decisions* are choice cards with trade-offs (e.g., shorter halves: +casual reach, −purist
    goodwill).
- **Closed effect vocabulary (Phase 0):** temporary casual/hardcore conversion modifier in a
  country; spread channel boost; one-time fan shift between buckets; PP bonus; rival setback;
  hardcore demotion (scandals); league health nudge; club strength (flagship season cards only,
  added 2026-10-03). Content selects from this list and is
  validated at load. Effects are local and temporary by default; permanent effects are rare and
  clearly flagged.
- **Volume per turn:** moment count scales with turn length and number of active markets, so
  long late-game turns don't thin out. Decision cards are capped (~1–3 per turn, config).
  League management in active markets supplies additional per-turn activity, while global
  decisions stay macro.
- **Pickups:** clicking opens the story and collects the PP immediately; uncollected pickups
  auto-collect at end of turn. No lost rewards.
- **Moments have weight (decided 2026-10-05, v1.26).** A first thousand fans in a small country
  is not your Elite flagship's new star. Every moment card has a weight in content: *minor*,
  *big* or *headline*.
  *How they arrive changed with the turn recap (v1.51): one news page a turn, no
  toasts. The weights stay.*
  - *Minor* moments stay toasts on the world map (collect with a click; Next Turn collects them).
  - *Big* moments get a window over the map styled as a back page: date line, large headline,
    the story, the reward and a Collect button, with a pulsing ring on the country.
  - *Headline* moments get a front page: the map dims behind it, the sport's emblem and colours
    frame it, and the country bursts when it is collected.
  - *The flagship scales with its tier.* A big flagship moment (the champion, a star breaking
    out) becomes a headline when the flagship is Professional or Elite (config). The sport's
    first-ever star is always a headline.
  - *Card families look different* so the news has variety: season cards read as the sports
    page, star cards as a player profile, tradition cards as heritage, rival cards as world news,
    the rest as the sport's own paper.
  - *Order:* after Next Turn, big and headline moments come first, in the order they happened
    (the champion and a new star explain the season's decision cards), then decisions, then
    minor toasts.
  - *Big moments cannot be skipped (choose pain on attention).* They have no dismiss; Next Turn
    stays locked until each is collected. Only minor moments are collected by Next Turn.
  - *Built later (v1.32):* minor moments collect themselves (an option, on by default).
- **Negative events** (scandals, star injuries, rival coups) occur throughout and grow more
  frequent at higher PP tiers, reinforcing growing pains and feeding late-game pressure.
- **Reversals: when the world pushes back** (topic 1 decided 2026-12-28 from an interactive mockup,
  tech plan 2.40; built 2026-12-29). The designer's
  playtest: the game feels thin where victory feels
  inevitable. Measured on three builder campaigns: from turn 40 to turn 100 no country of the 213
  lost ground over any five years, and almost none did until about turn 180. Reversals fill that
  stretch, and they are mostly other sports doing well, never clichéd scandals.
  - *Shape:* a surge that starts in one country, grows for years, spreads to its neighbors, then
    fades. Acting early costs less than acting late.
  - *Causes:* about half rivals' triumphs (a once-in-a-generation star, a home World Cup win, an
    underdog run, hosting, a short new format, a hit series about a rival club, two rivals sharing
    one season), a third the player's own success backfiring (a street version with its own rules,
    "their parents' sport", smaller countries feeling ignored, one club or country always winning,
    too many matches), a sixth the wider world (schools picking another sport, hot summers, cities
    with no space to play, a revived folk game).
  - *Answering:* each offers two answers that cost attention (moving a focus slot, committing the
    flagship, a rule or players) and one that costs money, plus the free default of letting it run.
    Money is plentiful late in a campaign, so its price barely hurts today; the designer may adjust
    late money later (tech plan 2.37 item 10).
  - *Timing:* every quiet year makes one more likely, from about 2040 (2032 since v1.57): one at a time at first, up to
    three close to #1.
  - *Size:* ignoring one costs about a quarter of the player's fans in the region, for about ten
    years, and can drop a league a tier or lose #1 in a country; answering well saves most of them.
    To be tuned in bot campaigns, with the win and the contest re-checked.
  - *How one plays out* (topic 2 decided 2026-12-28 from an interactive mockup): in chapters. It
    starts, spreads, reaches a turning point and ends; the start and the turning point are
    decisions, the spread and the end are news.
  - *Changing the answer:* once, at the turning point. Stepping in late costs more and saves less
    (about half is won back). An answer given at the start lasts to the turning point: keeping it
    going costs the same again (decided 2026-12-29), so it is a real choice; pulling out is free,
    the losses resume and it ends in a scar. A card left alone pulls out, because nothing is ever
    spent without the player's word.
  - *What the player is told:* a range of fans at risk ("Could cost 16M to 33M fans"), narrowing as
    it unfolds, never the exact number.
  - *The answers, cause by cause* (decided 2026-12-28 from an interactive mockup, tech plan 2.40
    step 3). Money in brackets:
    - a once-in-a-generation star: send your own star, or a focus slot (free clinics);
    - a home championship win: the flagship opens its season there, or a focus slot (the airtime);
    - an underdog's run: a star, or the flagship (fund local teams);
    - a hit series: a star, or the flagship (make your own series);
    - a street version: a rule change, or a focus slot (sponsor the street league);
    - their parents' sport: a rule change, or a star (let the young in free);
    - ignored small countries: the flagship, or a focus slot (share the money);
    - schools choosing another sport: a rule change, or a focus slot (give schools the gear).
  - *The other eight causes* (built 2026-12-29, tech plan 2.40 step 8; the pairings follow the first
    eight and have not been reviewed by the designer):
    - hosting: the flagship, or a focus slot (rent the new stadiums);
    - a short new format: a rule change, or the flagship (buy the evening slot);
    - two rivals sharing one season: a star, or a focus slot (buy back a month);
    - one club always winning: a rule change, or the flagship (pay for a better show);
    - too many matches: a rule change, or a focus slot (give away the quiet nights);
    - hot summers: a rule change, or a focus slot (pay for shade and lights);
    - no space to play: a rule change, or a focus slot (rent the rooftops);
    - a revived folk game: a star, or the flagship (sponsor the revival).
  - *A rule change stays a costly answer* (decided 2026-12-29): the usual backlash in every country,
    paid again at the turning point, though bots almost never find it worth it.
  - *What each takes:* a focus slot held there for 4 years; the flagship's opening month, with some
    gate and some hardcore fans lost at the seat; the year's rule change, with the usual purist
    backlash; the biggest star away for a season, their club playing without them.
  - *Money saves less than attention* (decided 2026-12-28): attention keeps most of the fans at risk
    (about three quarters), money about half. It costs a year of the federation fund's income.
  - *Stepping in late* (decided 2026-12-28): the same answers at double the cost. Attention wins back
    about half, money a little.
  - *One place at a time* (decided 2026-12-29): attention of any kind can answer only one reversal
    at once, for as long as that answer runs. With two or three running, the others are paid for
    or let go. Money has no such limit.
  - *An answer that cannot be given* is shown greyed out with the reason, never swapped for another
    (decided 2026-12-28): the player feels what they spent earlier.
  - *Where it is followed:* a strip at the top of the map, one line per reversal, up to three, on
    every map view; a click goes there. Two or more fold into one bar that says how many regions
    are losing ground and how many are unanswered, and opens to the lines (decided 2026-12-29).
    **Provisional:** the designer is unsure, and the later UI
    pass decides.
  - *What it leaves:* a mark either way. Answered early, a rivalry that makes the player's hardcore
    fans in that country harder to win away; let run, the rival keeps some of the fans it took for
    good; stepped in late, nothing lasting.
- **Personal stories: the people you run into twice** (topic 3 decided 2026-12-28 from an
  interactive mockup, tech plan 2.40; built 2026-12-29 with three kinds: a director let go when the
  focus moves, a player who became a star late, the child of the family's current head).
  - *Who:* people already in the game: players, league directors and the founder's family, followed
    wherever they go, including to a rival sport. Early chapters are recorded facts.
  - *Deciding:* one choice a story, and it comes back years later. What the person does then depends
    on it.
  - *Effect:* help or hurt, in one country. Someone treated badly can start or worsen a reversal
    there; someone kept close can soften one. *As built:* a person's return makes that rival's
    campaigns and surges against the player in that country stronger or weaker for ten years, not
    only its next one: measured, the next one there almost never came.
  - *How many:* up to two at once, about a card every two or three years.
  - *Remembering:* each card carries "The story so far", with the player's choice. Finished lives are
    kept in the Almanac.
- **Fan stories** (decided 2026-12-28; the look decided from a mockup and built 2026-12-29, tech plan 2.40). Ordinary invented fans,
  such as a bar owner in Busan, are pure content: no choice, no reward, no effect. What they say
  follows how the sport is doing in their market (growing, #1, challenged, slipping, neglected), so
  they work as an indicator of it.
  - *Where:* on the country card, and one bubble on the map in a turn a market's state changes.
  - *Who:* one regular a market, who ages over the years until someone new takes over.
  - *How plainly:* their words, with a small label giving the state and the real fact behind it.
  - *Which markets:* every large market with a league (30 million people or more, 50 countries), plus
    the birthplace, the seat and the focus countries at any size. The designer picked every market
    with a league but expected small countries to become tedious, so those stay quiet.
  - *As built:* a sixth state, steady, for when nothing is happening; a bubble at most once a year,
    and each country at most once in five years.
- **The flagship season as cards (decided 2026-10-03).** The flagship's results reach the
  player through the event system, built only from the recorded season summary.
  - *A champion moment every season.* It names the champion and runner-up and carries a PP
    pickup scaled by the flagship's league tier (config). It always appears and never takes a
    moment slot.
  - *At most one story card per season,* chosen by priority from a short list of recorded
    facts: a dynasty (the same club's third straight title or more), an underdog champion (among
    the weakest-rated clubs when the season began), a club's first title, a close finish (a small
    points gap, or a final decided by the narrowest margin) and a repeat final (the same two
    clubs again). One story a season keeps dynasties rare and memorable.
  - *Story cards are decisions with trade-offs,* e.g. a dynasty: celebrate it (more hardcore
    fans at home, but casual fans tire of a foregone result) or level the field (costs PP, weakens
    the champion, its fans resent it).
  - *Some season facts are pressure cards (choose pain).* A runaway champion (a huge points gap)
    or a fourth straight title drains casual fans in the flagship country unless the player pays
    to answer it.
  - *One new effect: club strength (`clubRating`).* It moves the champion's rating, or the rest
    of the field's, by config steps. It is valid only on flagship season cards (validated at
    load) and is the player's first lever on competitive balance.
  - *Effects stay in the flagship country,* like every other card. How the flagship feeds global
    spread is designed separately, not decided by a card (see The flagship's broadcast, v1.23).
  - *Caps:* the story card counts against the per-turn decision cap but is offered first in the
    turn it arrives.
  - *Pressure lands when the card appears (choose pain).* The casual drain applies at once;
    paying adds a fix (rating changes) but never cancels the drain.
  - *Priority when several facts qualify:* pressure first, then the rarest story — foregone
    league or runaway, dynasty, repeat final, underdog, first title, close finish. No randomness.
  - *Cooldowns count in seasons, not turns,* because turn length changes with the PP tier. Close
    finish and first title wait 2 seasons; the rarer facts need none.
  - *American format:* runaway fires only when the playoff champion also topped the table by the
    gap; a table leader beaten in the playoffs is no runaway story.
  - *Starting card list (every number is config and tuned by the runner; each decision also has
    the free hold choice):*

    | Card | Fact | Choices (PP) and effects in the flagship country |
    |---|---|---|
    | Champion (moment) | Every season end | PP by tier: Amateur 4, Semi-Pro 6, Professional 10, Elite 15 |
    | Dynasty | A club's third straight title | Celebrate (0): hardcore ×1.25, casual ×0.85, 4 quarters. Level the field (10): champion −2 rating steps, 1% hardcore demote |
    | Underdog | Champion in the bottom third by rating at season start | Ride the story (6): casual ×1.3, 4 quarters. Build on it (0): champion +1 step |
    | First title | A club's first title | New fans (5): casual ×1.25, 4 quarters. Old guard (0): hardcore ×1.15, 4 quarters |
    | Close finish | Gap of one win or less, or a final won by the narrowest margin | Market it (8): media spread ×1.4, 8 quarters. Bank the gate (0): +8 PP, casual ×0.9, 4 quarters |
    | Repeat final | The same two clubs in the final (or first and second) two seasons running | Stoke it (0): hardcore ×1.2, league health −1 step. Cool it (6): no effect. Seeds the derby tradition later |
    | Runaway (pressure) | Champion tops the table by a large gap | On arrival: casual ×0.8, 4 quarters. Revenue sharing (12): the rest of the field +1 step |
    | Foregone league (pressure) | A fourth straight title or more (replaces dynasty) | On arrival: casual ×0.8, 4 quarters. Draft lottery (12): champion −2 steps, the field +1 |

  - *Bots* answer every season card by their own weights, and the win contest is remeasured once
    the cards are built.

- **The flagship's broadcast (decided 2026-10-05, GDD v1.23).** How the flagship feeds the
  global map without competing with it. Before this, only backed stars and famous grounds linked
  the flagship to spread; a flagship with no backed star did nothing for the world. Every number
  is config.
  - *The flagship broadcasts on its own, and the audience is earned (choose pain).* While a
    league holds the seat, media reach where it airs is multiplied by (1 + ceiling ×
    interest × health). The ceiling rises with the league's tier (e.g. Amateur 0.05, Semi-Pro
    0.1, Professional 0.25, Elite 0.4), so the long Amateur stretch barely carries abroad.
  - *Interest comes from the last finished season's recorded facts.* A gripping season (a close
    finish, a first title, an underdog champion) earns the full ceiling; an ordinary season earns
    part of it (e.g. 0.7); a dynasty less (e.g. 0.5), a runaway or a foregone league little (e.g.
    0.25). It is read from the season summary with the story thresholds already in config, so
    the `clubRating` cards, the one lever on competitive balance, now matter on the world map.
    A newly seated flagship with no finished season counts as ordinary.
  - *Health scales it.* Healthy 1, Struggling 0.5, Near-Collapse 0.
  - *Big seasons send a pulse.* At a season's end, media reach where the league airs gets an
    extra temporary boost (e.g. the tier's ceiling × 1, fading over 4 quarters). Gripping seasons
    pulse larger (e.g. ×1.5); runaway and foregone seasons send no pulse.
  - *The reach follows the seat country's media reach links (revised 2026-10-05, v1.27).* Where
    the seat's media reaches, the broadcast and the pulse multiply *all* media reach into that
    market, from every source, scaled by the market's link from the seat relative to the
    strongest: (1 + (ceiling × interest × health + pulse) × link ÷ strongest). Large media
    markets and countries sharing the seat's media sphere hear the most. Where the seat sits is a
    geographic choice, not only a tier choice: a seat in a small media market reaches nowhere.
    Rival broadcast deals still block the channel. *Why revised:* as first written (v1.23) the
    broadcast multiplied only the seat country's own outbound media, so its weight followed the
    seat country's share of the sport's world fans; built and measured, it was 0–5% of world
    media exposure and fell to about 0.1% by tiers 4–5, even at Elite after a gripping season.
  - *Troubles ripple out (choose pain).* While the flagship is at Near-Collapse, the countries its
    media reach lands in lose a small share of the player's casual fans each quarter (e.g. 0.5%),
    scaled by each country's link from the seat relative to the strongest; the seat country
    itself already pays through its own league. Hardcore fans are never touched.
  - *It stacks with backed stars:* backed stars lift media out of the seat country, the broadcast
    lifts media into the markets it reaches; both apply. Only the league holding the
    seat broadcasts; the broadcast moves with the seat.
  - *Guard (the map stays the game).* A balance target keeps the flagship's share of the
    player's world media reach exposure modest (e.g. 5–15%), reported by the runner. The win
    contest is remeasured once; if "#1 lost before the win" falls well below half, the flagship
    numbers are cut rather than rivals strengthened.
  - *On screen:* the map tooltip names a "Flagship broadcast" line where it reaches, and the
    flagship screen shows the season's interest as a word with the health effect. No new map lens.
  - *Talent pull is separate (parked):* see the parking lot.

**PP Growth Tree:**
- **Structure:** a small branching tree per category (~8–12 nodes each) with prerequisites inside
  the category. Phase 0 builds Grassroots and Media only (~15–20 nodes).
- **Closed effect vocabulary:** spread channel strength, casual conversion, hardcore conversion,
  churn reduction, league formation threshold, cold-launch cost, PP income, cash opportunity
  unlocks, running cost reduction, backlash resistance, rival countermove resistance. Validated at
  load.
- **Global but conditional.** Every node applies worldwide, but many are conditioned on country
  attributes (e.g., "Street courts: +casual conversion in dense, lower-income countries"), so
  builds synergize with the genome and target map.
- **Category roles:**

| Category | Unlocks at tier | Role |
|---|---|---|
| Grassroots | 1 | Proximity spread, casual conversion, league formation, churn |
| Media | 2 | Media reach and language channels, casual reach, TV cash unlocks |
| Infrastructure | 3 | Hardcore conversion (venues, academies), running costs, promotion eligibility |
| Culture | 4 | Nurturing traditions (v1.12): strengthen, spread and protect traditions that have emerged; culture itself is never bought (see Culture) |
| Global | 5 | Cold launches, rival defense budget reduction, flagship bonuses, holding #1 |

- **The growth tree settled (decided 2026-12-01, v1.43).** The table above is the v1.5 plan; the
  four tracks of v1.35 replaced it. Measured before deciding (3 campaigns × 200 turns each for
  builder, greedy-spread and media-rush): bots buy 29–37 of 48 levels, nearly all by turn
  100–130, then stop with 6–9k PP banked; the level-12 forks pay, culture way and reach were
  never reached in 9 campaigns, coverage only by media-rush. Bots pick fork sides by their own
  rules, so those shares are not appeal.
  1. *Infrastructure is retired:* folded into Institutions (running costs, promotion
     investment, venue costs). Venues and youth programs are flagship and league actions, not
     tree levels.
  2. *No Global track:* the four tracks are the whole tree. Cold launches, the rivals' defense
     and holding #1 get no tree effects (defensive steps once ended the #1 contest: 0 of 24
     lost #1 before the win).
  3. *Unlock tiers stay 1 / 2 / 3 / 3* (Grassroots, Media, Institutions, Culture): PP tiers 4
     and 5 open no track.
  4. *A fork is balanced when it is situational:* each side is the better pick for at least
     about a third of starting countries and genomes, measured by forcing each side in the
     options experiment. A side better nearly everywhere is reworked.
  5. *Redundant levels are replaced:* the salary cap / star pay fork (level 12 of
     Institutions) only touches pay below Professional since the players' agreement (v1.39),
     and the flagship is Professional or higher by then; the youth academies step (level 10)
     overlaps youth programs (v1.40).
     - *Level 12 becomes the ownership fork:* **fan-owned clubs** (owners never ask to relocate
       a flagship club; club traditions, the derby, club rite, famous ground and chant, are
       better protected; investors put less into promotion everywhere) or **private
       investors** (more promotion investment everywhere; relocation asks come a bad season
       sooner, and moving a club betrays more). Both sides cost something.
     - *Level 10 becomes the Youth Development Office:* youth programs cost less to build and
       to keep. It supports the system instead of copying it, and does nothing for a player
       who never builds one.
  6. *Prices stay as they are for now:* the designer reaches every level in play; the bots'
     late stall is a bot matter. Revisit if a playtest stops short of level 12.

- **Investment, not purchases (decided 2026-12-02, v1.44).** Replaces buying levels with PP; the
  four tracks, their 12 levels, forks and unlock tiers (v1.35, v1.43) stay. Superseded: "No
  refunds" as a purchase rule, "Cost (revised v1.34)", "Prices grow with the sport", the buying
  rules' prices and v1.43 item 6 (prices stay). Modeled on Crusader Kings-style progress: a
  rating that keeps rising, with an occasional unlock.
  1. *Investment dials:* each open track gets a share of Prestige income every quarter; the
     shares always add up to 100% (at tier 1 Grassroots takes it all). PP never banks and has
     no other price: Prestige measures how big the sport is and pays for its growth. The name
     Prestige stays.
  2. *Notches unlock themselves:* a level opens when its track's accumulated investment crosses
     the level's threshold, with a minor toast. Thresholds are config, measured in quarters of
     base Prestige income at the time (as prices are now), so late notches never come cheap.
  3. *Forks are decision cards:* a fork level arrives as a decision card offering its two
     sides; the track goes no further until a side is taken (as `requiresAny` does now). The
     card stays on the board until answered. A side once taken is permanent.
  4. *Efficiency rises between notches:* every unit invested also raises the track's
     efficiency, a steady bonus on the track's everyday rates (Grassroots: casual conversion,
     proximity spread, league formation; Media: media and language reach, media revenue;
     Institutions: running costs, promotion investment, venue costs; Culture: tradition
     strength, reach and protection). After a track's last level, investment keeps raising
     efficiency at a smaller rate per unit, so late Prestige stays useful.
  5. *Card PP rewards feed the tracks:* a card's PP reward becomes investment in the card's
     own track (by its family: sport → Grassroots; season, star and rival → Media; business →
     Institutions; tradition and hall → Culture). This replaces the v1.39 late rewards'
     conversion of PP.
  6. *Everything else costs money:* every other PP price (focus slots, backing a star, the
     signing card, bailouts, founding the World Championship, card choices) becomes money.
     Cards can ask "how much?": cheap out (little money, a cost of its own), back it, or throw
     money at it (a bigger effect, less per dollar). Spending big never always wins. Amounts
     scale with the sport (config, in quarters of the payer's income or running cost) and show
     in dollars.
  7. *Who pays:* the **seat league** pays for the flagship (backing, signings, and season,
     star and seat-business cards); a new **federation fund** pays for the world (focus
     launches, bailouts, founding the championship, sport, rival and tradition cards abroad).
     This replaces "no transfers between countries" and the PP bailout: a bailout is federation
     money.
  8. *The federation fund's income:* dues, a small share of every league's revenue from the
     first quarter (so early expansion has money: payouts only start once leagues clear their
     reserve); a levy on league payouts (the late surplus, v1.39); a share of the World
     Championship's revenue; and seed money at the start. Flagship deals stay with the seat
     league (no double counting). Dues are a running cost for every league, the seat's
     included.
  9. *Unaffordable choices are greyed out* (no debt for now).
  10. *Rule amendments are free* apart from what already costs: purist backlash, once a year,
      anchor resentment.
  11. *The dial must be a real choice:* the runner reports whether the best split differs by
      anchor and by phase of the campaign. If one split wins nearly everywhere, the lever is
      upkeep (efficiency slowly fading without continued investment), decided then, not now.
      *How the check reads (decided 2026-12-03):* phases follow the milestones (early: the start
      to tier 3; mid: tier 3 to tier 5; late: tier 5 to the win); a split is best in a phase when
      it gets through it in the fewest turns. Each split is held for a whole campaign and read
      phase by phase. Five splits (even, and 70/10/10/10 toward each track), two seeds per
      anchor; splits within 10% of the best tie. The check passes when no split is the clear
      best in 80% or more of anchor-phase cells.
      *Accepted for now (decided 2026-12-03):* the first check passed by its rule while the
      Grassroots-heavy split was fastest in practice and Institutions or Culture never came
      close, since speed through tiers cannot see what they buy. Left as it is: the remaining
      modeled sports and rival-to-rival competition will rebalance the tracks, and the check runs
      again then; measuring more than speed, faster slow tracks and efficiency upkeep stay the
      options.
  12. *How money prices are set (decided 2026-12-03):* the federation pays by the market it
      spends in. A focus launch costs quarters of the target country's Amateur running cost
      (its wealth and size), more where the sport is unknown and less where it already has
      exposure, as today. Federation cards (sport, rival, tradition, hall) are priced by the
      card's country the same way. A bailout costs the fund its grant (quarters of the league's
      running cost) and keeps its cooldown. Founding the World Championship costs quarters of
      the fund's own income, the one project it saves for. What the seat league pays (backing,
      signings, season, star and business cards) costs quarters of its running cost. The seed,
      dues and launch quarters are tuned so the second and third focus countries arrive at
      about today's pace; choosing cheap small markets or dear big ones is the strategy.
  13. *Thresholds follow the campaign, not the clock (decided 2026-12-03):* the remaining
      modeled sports and rival-to-rival competition will move every tier-up and the win, so level
      thresholds are tuned against the campaign's own milestones, never against turn numbers.
      Of the 48 levels, about 4–8 are open at tier 2, 8–14 at tier 3, 16–24 at tier 4, 24–32 at
      tier 5 and 34–42 at the win; the last levels open after the win, so late Prestige still
      opens something. Thresholds rise with the level (config: the level a steeper curve starts
      at and its growth per level), so early levels stay quick and late ones stretch out. The
      turns each tier arrives are reported but not judged until the remaining rivals are built;
      the win's turn and the #1 contest are still judged. When those rivals land, the growth
      checks run again.

- **Exclusive forks:** 1–2 per category; choosing one locks out the other (e.g., Pay-TV exclusivity:
  +cash, −casual reach vs. Free-to-air: +casual reach, −cash).
- **No refunds.** Purchased nodes are permanent — choices must hurt.
- **Cost (revised v1.34):** PP income per quarter × the node's quarters of income, rising a
  config share for every node owned (see Second playtest follow-ups). The tier multiplier and the
  v1.9 size factor below no longer apply to PP prices.
- **Prices grow with the sport (decided 2026-09-19).** A node's price also scales with the sport's
  own Fandom Score, so the tree is never bought out: a campaign ends owning about half of it, and
  which half is the decision. Before this, PP income grew with the sport while prices did not, so
  every campaign owned every reachable node by the middle of the game and the forks resolved the
  same way — the tree was a formality. The scaling is deliberately steeper than the income curve, so
  each node is dearer than the last and waiting costs you. Tuning (2026-09-19): a campaign owns a
  median 9 of the 16 reachable nodes, and different strategies own different ones — the grassroots
  spine, the media branch, opposite fork sides.
- **Buying rules (decided 2026-09-13):** a category can be bought from only while the sport's
  *current* PP tier unlocks it. After a demotion the sport keeps every node but cannot buy from a
  category above its current tier until it climbs back. The multiplier is the highest tier reached.
- **How effects apply (decided 2026-09-13):** each effect acts in the country where it lands (the
  target country for spread and cold launches, the league's country for running costs). A condition
  on country attributes can shrink an effect to nothing but never turns a bonus into a penalty;
  penalties exist only as a fork's explicit downside. Cold-launch nodes cut only the cold-launch
  surcharge. PP income nodes pay according to where the player's fans are. Countermove resistance
  shrinks every rival countermove's effect on the player in that country. Stacked effects have a
  floor, so nothing becomes free.
- **Phase 0 vocabulary:** the build applies spread channel strength, casual conversion, hardcore
  conversion, churn reduction, league formation threshold, cold-launch cost, PP income, running cost
  reduction and rival countermove resistance. Cash opportunity unlocks and backlash resistance are
  rejected at load until the systems they act on exist.
- **Phase 0 node list (decided 2026-09-13).** Twenty nodes, four forks (a fork's sides lock each
  other out). Numbers are tuning and live in `content/growth-tree.yaml`.

| Category | Node | Needs | Effects |
|---|---|---|---|
| Grassroots | Backyard Clinics | — | + casual conversion |
| Grassroots | Word of Mouth | Backyard Clinics | + proximity spread |
| Grassroots | Weekend Leagues | Backyard Clinics | − league formation threshold |
| Grassroots | **Street Courts** (fork: where to play) | Backyard Clinics | ++ casual conversion in dense, lower-income countries; − hardcore conversion |
| Grassroots | **Club Grounds** (fork: where to play) | Backyard Clinics | + hardcore conversion (more in wealthy countries), − churn; − casual conversion in poorer countries |
| Grassroots | Fan Meetups | Word of Mouth | − churn |
| Grassroots | Volunteer Organisers | Weekend Leagues | − running cost (more in lower-income countries) |
| Grassroots | Border Tournaments | Word of Mouth | ++ proximity spread; − cold-launch cost |
| Grassroots | **Community Ownership** (fork: roots) | Fan Meetups + Volunteer Organisers | − churn; + countermove resistance; + cold-launch cost |
| Grassroots | **Barnstorming Tours** (fork: roots) | Fan Meetups + Volunteer Organisers | −− cold-launch cost; − formation threshold; + churn |
| Media | Local Radio | — | + language spread |
| Media | Newspaper Columns | Local Radio | + casual conversion (more in wealthy countries) |
| Media | Highlight Reels | Local Radio | ++ media reach spread |
| Media | Dubbed Broadcasts | Local Radio | ++ language spread; − cold-launch cost |
| Media | **Pay-TV Exclusivity** (fork: TV deal) | Highlight Reels | − running cost (more in large media markets); − casual conversion |
| Media | **Free-to-Air** (fork: TV deal) | Highlight Reels | + casual conversion (more in large media markets), + media reach; + running cost |
| Media | Star Profiles | Newspaper Columns | + hardcore conversion; − churn |
| Media | **Sponsor Showcase** (fork: coverage) | Star Profiles | ++ countermove resistance, + PP income; − casual conversion |
| Media | **Tabloid Buzz** (fork: coverage) | Star Profiles | ++ casual conversion (more in dense countries); + churn |
| Media | Satellite Feed | Highlight Reels + Dubbed Broadcasts | +++ media reach spread; + PP income |

**World Championship & National Teams (Phase 2):**
- **Founding:** the player founds and names the World Championship (default name provided) once
  enough countries have leagues. Held every 4 years. The multi-sport Games route is not used.
- **Effects:** a casual conversion burst in every participating country plus PP pickups.
  **Hosting:** countries bid in the offseason and the player picks the host, which gains a
  large hardcore conversion and cash boost — a strategic tool for cracking a target market.
- **Field:** countries with a league at Semi-Pro or above, plus the host; 16 or 32 teams depending
  on eligibility; seeded by strength. No qualification simulation.
- **National team strength:** built from the best players of that nationality wherever they play
  club football — a country without a pro league can field a strong team from stars abroad.
- **Upsets:** matches are simulated with genuine upset chances; an underdog's deep run gives a
  large boost in that country ("Tuvalu reaches the semifinal").

**The world stage, topic 1: standouts in other leagues (decided 2026-10-12, v1.37).** The first of
three topics; national teams and the World Championship follow. Every number is config
(`standouts`).
- *Who has them:* every Professional or Elite league other than the flagship: 2 at Professional,
  3 at Elite (config). Amateur and Semi-Pro leagues have none.
- *They persist:* a standout is created when its league reaches Professional, born in a real place
  of the league's country with a name from its pool, and has a hidden skill on the flagship's
  career curve. They age, retire and are replaced by the flagship's rules. They play no matches,
  belong to no club and score nothing. A league that folds or drops below Professional loses its
  standouts. This replaces v1.12's "created only when they are needed": a national team's star
  needs a real past.
- *No effect on their own:* a name on the country card and in the leagues table. Their payoff is
  the national team (topic 2).
- *Talent pull:* each offseason, while the flagship is Professional or Elite, the best standout
  abroad may join a flagship club as its leading player (chance and a cap per offseason in
  config). The home league loses them and gets a replacement by the usual rule. Their home country
  follows them: the flagship's broadcast into that country is lifted while they play (config).
  They keep their nationality, so a country with a weak league can still field a strong team.
- *The signing card:* a decision card names a standout abroad who is ready to move. Paying PP
  brings them to the flagship now; the free default changes nothing. A standing PP purchase for
  signing players is not built for now.
  - *Built 2026-10-12:* a newcomer takes the place of a retired leading player's untried young
    replacement, so nobody who has played is pushed out. Clubs with such an opening take the best
    standout abroad who is better than the replacement, the strongest club first: on their own
    when the offseason closes (a 50% chance per club; at most 1 an offseason at a Professional
    seat, 2 at Elite), or at once from the signing card (4 quarters of PP income, offered at most
    once in 3 seasons, the map outlining the player's home). A seat about to move pulls no one.
    A player who comes on their own is big news told from their home country; one the player
    signed is no news. The follow adds 0.25 to the broadcast's link into the home country, 0.5
    for a star, up to the strongest link. The home country's card names who it follows.
- *Player of the Year:* a line only, no card. The flagship's Player of the Season against every
  standout, weighted by league tier (config); it is recorded each season and listed in the
  Almanac. Skill itself stays hidden.
  - *Built 2026-10-12:* named for each finished flagship season once any other league has a
    standout. Each candidate is rated on skill × their league tier's weight (Amateur 0.5,
    Semi-Pro 0.7, Professional 0.9, Elite 1) × the season's form (±10%); the flagship's
    candidate also gets ×1.25, the top flight being watched most. Without that weight the best of
    several hundred standouts won 48 of 52 awards; with it the flagship's player wins about six
    in ten (30 of 52 and 38 of 57 in two bot campaigns), most of them players who came from
    abroad. A line in the season review and in the Almanac's roll of champions.
- *The Hall of Fame stays the flagship's.* Standouts are not inducted; topic 3 decides whether
  championship records count.

**The world stage, topic 2: national teams (decided 2026-10-12, v1.37).** Every number is config
(`nationalTeams`).
- *Who can field a team:* any country with a league at Semi-Pro or above. A team with no named
  players plays on its league alone. The market size ceilings keep countries under 50,000 people
  at Amateur, so the smallest markets enter only as the seat or as host (topic 3).
- *Strength:* a base from the country's league tier and hardcore fan share, plus its best named
  nationals wherever they play (weights in config). A star at the flagship lifts their home team.
- *Three players count:* the best 3 named nationals (config), flagship leading players and
  standouts alike. Nationality is the country of birth and never changes.
- *Assembled, not kept:* no team exists between championships. A squad is read from the records
  when a championship begins and stays as that tournament's record. No friendlies, no rankings
  simulated in between.
- *On screen:* a national teams list ranked by strength, naming each team's players. Strength
  numbers stay hidden, like skill; the list shows the order.
- *No cost to the flagship* (until v1.58: a championship that starts with groups tires its players): national duty does not
  tire or weaken a flagship club. (Choose pain
  was offered and declined here.)
- *Built 2026-10-12:* strength = a base for the league's tier (Semi-Pro 20, Professional 35,
  Elite 45) + up to 15 for the player's hardcore share of the population (full at 20%) + 0.15 ×
  the skill of each of the best three named nationals. The list is in the Almanac until the
  championship page exists. Measured on one bot campaign (Germany): 24 teams at turn 60, 201 at
  turn 160. Watch item for topic 3's tuning: late on almost every league is Elite with a full
  hardcore share, so the top 32 sit within a tenth of each other (81–92) and small countries
  lead as often as big ones; the seat's own country ranked 26th, its clubs being led by players
  from abroad. A talent pool by population or hardcore fans is the obvious lever if the
  championship needs clearer favorites.

**The world stage, topic 3: the World Championship (decided 2026-10-12, v1.37).** It fills in the
Phase 2 outline above, which stands. Every number is config (`worldChampionship`).
- *Founding is a paid choice:* an offseason action, open once 16 countries can field a team
  (config), priced in PP (quarters of income) and named by the player, with a default name. The
  first tournament is played the year after, then every 4 years, so the founding year sets the
  calendar for good.
- *No protection from rival years:* if a tournament falls in a rival's championship year, both
  run and both lifts land. The player chose the year.
- *Hosting:* in the offseason before each tournament 3–4 countries bid (config), drawn from
  countries with a league and weighted by wealth; the player picks one. The market the player
  wants may not bid. The host enters whatever its league's tier. With no pick, the wealthiest
  bidder hosts.
- *One turn, with pomp:* the whole tournament plays in one turn and opens its own championship
  page, as the offseason does: the draw, the bracket round by round, the champion. The champion is
  also a headline. Story cards tell the seat country's run and an underdog's deep run. The page
  keeps every past tournament's bracket.
- *Effects:* a casual lift for a year in every participating country, larger the further its team
  went and sized like the rivals' championships; PP pickups; a large hardcore conversion and cash
  boost for the host; a large boost for an underdog's deep run. A favorite (a top seed, config)
  knocked out in the first round loses casual fans at home.
- *The Hall of Fame:* flagship players on the winning team earn Hall points (config). Standouts
  are still never inducted.
- *Built 2026-10-12 (founding, calendar and hosts; the tournament itself is not built yet):*
  founding costs 6 quarters of PP income (12 at first; see the measurement below) and needs 16
  countries able to field a team. The
  calendar runs on flagship seasons: a tournament is played when a season ends, the first at the
  end of the season that starts after the founding offseason, then every 4 seasons. Bids (3 or 4,
  drawn by 2 ^ wealth level from countries with a league, never the last host) arrive at once on
  founding, and after that in the offseason before each tournament. The pick is final. Until the
  tournament is built, its date passes with only the host on record.
- *Built 2026-10-12 (the tournament, its effects and cards):* it plays in the turn its season
  ends. Field: the strongest 32 national teams, or 16 if fewer than 32 can be fielded; the host
  always enters, in the weakest place if it would not qualify. Seeded 1 against 32 and so on. A
  match goes to a side by the odds of the strength gap (a gap of 12 is 10:1; the host plays 5
  stronger). Effects for a year: casual conversion × (1 + 0.03 per round played), + 0.06 for
  the champion, + 0.15 for an underdog (seeded in the bottom half, reaching the last four); the
  host converts hardcore fans × 1.4 and its league gains 8 quarters of its running cost; a
  top-four seed out in the first round loses 5% of the sport's casual fans at home at once.
  Three cards, none taking a slot: the champion (a headline from the champion's country, 20
  PP), the seat country's run when it is not the champion, and the deepest underdog run (8 PP).
  The whole bracket is kept. Measured on one campaign with 200 teams and nine tournaments: top
  three seeds won five, a host never qualified on strength, and the seat's country won none.
  The page, Hall points and bots are the last build step.
- *Built 2026-10-13 (the page, Hall points, bots; the contest measured):* the championship has
  its own page, with a nav tab once it is founded: the champion on a banner, the bracket round
  by round, the draw with each team's players, and every past tournament by year. It opens
  itself when a tournament has been played, before the offseason screen. A world title is worth
  4 Hall points to a flagship player on the winning team, and shows on the plaque. Bots save
  for the founding price once enough teams exist, found it, and pick the bidder with the most
  people left to win. Measured (pacing, 12 anchors × 3 seeds, 200 turns): at a founding price
  of 12 quarters, saving held bots' growth back: founded in 28 of 36 campaigns, #1 lost before
  the win in 23 of 34 (68%). At 6 quarters: founded in 36 of 36 at median turn 60, pacing
  passes, #1 lost first in 20 of 35 (57%, inside the noise of "about half"); of 607 tournaments
  a top-four seed won 344 and the seat's country 65. The price stays at 6.
- *Measure after building:* this is new ground gained against the rivals; the #1 contest (about
  half lose #1 before the win) is remeasured and the lifts tuned to keep it.

**Hall of Fame:** Annual classes selected automatically from retained records (career thresholds in
config). Wings: players, league directors, founding-family members, and a Moments wing for landmark
events. Each induction is a 9x16 key moment. Mechanical effect: each inductee adds permanent
hardcore stickiness in their home country.

**What the sport remembers, topic 1: the Hall of Fame (decided 2026-10-07, v1.31).** The
lightweight build. Every number is config (`hallOfFame`).
- *Wings:* Players and Moments. League directors and founding-family members wait until those
  people exist (parking lot).
- *A Builders wing (decided 2026-11-01, v1.40),* built with league directors. Directors whose
  league rose while they held the job (promotions, reaching Elite, health and hardcore growth
  over their term) earn points from their recorded terms; retired directors reach a Builders
  ballot after a wait, with their own bar and class cap (config `hallOfFame.builders`).
  - *Builders rules (decided 2026-11-21).* (1) Each term records the player's hardcore fans at
    arrival and at leaving and the league's health at leaving; points are each promotion,
    reaching Elite during the term, and each doubling of the hardcore fans (capped). Health is
    not scored but is a gate: a term that leaves its league folded or Near-Collapse earns nothing
    (choose pain). (2) Terms ended by focus leaving, the league folding or the seat arriving count;
    a director replaced never earns; one who resigned does (revised 2026-12-04: in a 210-turn
    playtest 8 of 15 directors resigned over declined asks and the wing stayed empty). (3) A term must last a minimum (about 3
    years) before it earns: short terms are the player moving focus, not the director's work.
    (4) Plaque only: no shrine weight, no PP; administrators have no pilgrims. (5) Builders are
    chosen in the same class as the players at each season's end and named on the same class
    card; a class of builders only still gets the card. The near-miss stays players only.
  - *Built 2026-11-21 (tech plan 2.26 step 4).* Measured in 3 builder campaigns of 200 turns:
    about 5 builders a campaign (bar 10, 2 a class) beside about 80 players.
  Founding-family members get a Family wing outside the ballot (v1.40, see the founder across 120
  years).
- *Players are inducted on points from retained records only:* star seasons, titles won while at
  the club, seasons as the league's top scorer (the stand-in for awards until Player of the Season
  exists) and holding the all-time scoring record. A player is eligible a few seasons after
  retiring (e.g. 2). Those above a points bar go in best first, at most a few a class (e.g. 2);
  the rest wait for a later class and are never dropped. Backing and honors add nothing: fame
  comes only from facts (choose pain: inductions are late and scarce).
- *The Moments wing* inducts a closed content list of firsts, each once: e.g. the founding club's
  first title, the first star, the first Professional and Elite seasons, the first record crowd,
  first taking #1, the win. At most one per class, oldest first.
- *Effect: permanent shrine weight.* Each player inductee adds a small fixed amount (e.g. 0.1) to
  their home country's tradition weight. It never decays and cannot be betrayed, but it counts
  inside the weight cap (a country already full of traditions gains nothing) and, being weight,
  raises the cost of moving the seat away from that country. Induction renews the inductee's
  living star legacy. The Moments wing has no mechanical effect beyond its card's PP.
- *Classes:* one a season, when the offseason opens, after the champion card. An empty class shows
  nothing.
- *Where it lives:* a new **Almanac** tab: the Hall of Fame (two wings; each plaque quotes its
  recorded facts) and Records (the roll of champions by season, all-time top scorers, the record
  crowd). It is the future home of other kept history, such as all-time stats leaderboards, the
  heatmap timelapse and history charts. Traditions stay on the Rulebook.

**What the sport remembers, topic 2: chants and anthems (decided 2026-10-07, v1.31).** Every
number is config (`culture.chant`).
- *A new tradition type, `chant`, held by one club.* Derby (a pair rivalry) and club rite (the
  founding ritual) are unchanged; a chant is any club's terrace song. The first chant ever born is
  *the anthem*: it starts stronger, and there is only ever one. A club holds at most one living
  chant; the founding club can hold its rite and a chant.
- *Birth:* a title that is dramatic and rare: an underdog title (the season stories' underdog
  rule), or a club's first title won in a close finish. A plain close finish is too common to
  count. The birthplace sets an ease for the type, balanced with the rest. Many campaigns go
  decades without one (choose pain). *Call made at build:* a first title counts only once the
  league has played 10 seasons, since a young league's titles are all firsts (without it every
  campaign had a chant in its first seasons).
- *It spreads with its fans (its distinct feature).* Once a year a chant at high strength may gain
  one follower: a country linked to a follower by proximity or language where the player's
  hardcore share is above the reach floor. The chance works without Culture nodes; reach nodes add
  to it. At most a few followers (e.g. 4), held abroad at the usual follower share. It is the only
  tradition that carries stickiness abroad without nodes.
- *Renewal, decay and loss:* the club's titles renew it; it decays without them and is lost when
  the club folds. A follower abroad is dropped when the player's hardcore share there falls below
  the floor: the fans who sang it are gone.
- *What it constrains:* amendments offend it like every tradition, and modernizing a ground
  (venue levels 4–5) betrays the chants of that country's clubs as it does famous venues: seated
  stands kill the singing end.
- *Cards:* a birth moment with PP by type; the anthem's birth is a headline. A chant's first
  follower abroad is a minor moment; later spreads are silent.

**What the sport remembers, topic 3: the gear brand (decided 2026-10-07, v1.31).** The homegrown
gear brand is **not** a tradition. It stays what deals built (v1.28): a demand-free main-sponsor
option at a share of value with a bigger loyalty edge, offered every offseason. This replaces the
v1.12 artifact rule that it appears once a country's hardcore base is large enough.

**What the sport remembers, topic 4: presentation and saves (decided 2026-10-07, v1.31).**
- *The induction card:* one card per class, taking no moment slot, after the champion card. It
  names every inductee and quotes their recorded facts. A big moment; the sport's first class, and
  any class inducting the all-time scoring record holder, is a headline. PP per inductee by wing
  (config), scaled by the flagship's tier as the champion card is.
- *Chant cards* reuse the tradition birth and loss cards with chant wording (a moment slot, as
  other types). The anthem's birth is a headline; a chant's first follower abroad is a minor toast.
- *Save format 23* adds the Hall of Fame. Format 22 migrates with an empty Hall and no
  retroactive inductions: only players retiring after the migration become eligible, Moments firsts
  count only from landmarks recorded after it, and chants are born only from seasons ending after it.
- *The Almanac* shows the plaques, a Waiting list (eligible players not yet inducted, and retired
  players still within their waiting seasons, by facts, never points) and Records (the roll of
  champions by season with top scorer and crowd, the all-time top ten scorers, the record crowd).
  Plaques link to their country.
- *Shrine weight on the map:* the country card lists the Hall of Fame's inductees from there in
  words, beside its traditions; the map's tradition marker counts shrine weight too.

**What the sport remembers, built 2026-10-07 (calls made at build).** The player bar is 20 points
(at 12 nearly every retired star got in); a never-a-star player can still get in on titles and
top-scorer seasons, and the card says so. Measured (builder, 12 typical anchors, seeds 1–3, 200
turns): pacing passes and barely moves (first win median 158, was 161); #1 lost before the win
53% (was 56%); 16–18 player inductees a campaign, the first around turn 35–44; the anchor's shrine
weight reaches the cap by the end, where traditions already hold it; 6–7 chants a campaign, most
fading when their club stops winning. Bots still never buy Culture nodes (watch item).

**Playtest follow-ups (decided 2026-10-07, v1.32).** A 133-turn playtest through the app (Austria)
found the late game noisy and its rewards weightless. Every number is config.
- *No worthless deal offers.* An offer (renewals and the gear brand included) is made only if it is
  worth at least a minimum a season (`flagship.deals.minOfferValue`); a slot with none stays empty.
  Small leagues' naming rights were worth hundredths and one still demanded a seat lock.
- *Minor news collects itself.* Minor moments are collected automatically as they arrive (an
  option, on by default), with one short line saying how many and the PP; the journal keeps every
  card. (The option went with v1.51: every reward banks itself.) This replaces the parked auto-collect item. The playtest saw 213 "A following of your own"
  toasts.
- *Front pages for rare stories only.* At the headline tiers the champion card is a front page
  only when its season tells a rare story (a first title, an underdog title, a dynasty, a foregone
  league); star cards keep only the first star's front page. A Hall of Fame class is a front page
  only if it is the first class or inducts the current all-time scoring record holder. (The
  playtest had 62 champion front pages in 75 seasons and 7 of 13 classes.)
- *Firsts with scale.* The first record crowd counts for the Hall of Fame only once that league has
  turned Professional (it was inducted from season 2 at a league of 239 hardcore fans).
- *Card PP stays as it was (decided, built, measured and reverted 2026-10-08).* Scaling card PP
  like node prices made bots buy out the tree and never lose #1 before the win (0/36 campaigns;
  half the size factor 25%, tier only 39%, against 53% before). Late in a campaign PP is not
  scarce, so a PP reward big enough to matter buys the rest of the tree. Rewards stay unscaled and
  choice costs scale by the tier multiplier, as before; late rewards in what is scarce late are
  parked.
- *The offseason shows last season's scores* on the flagship until the new season starts.

**Awards:** Player of the Season per league and a global Player of the Year. Mostly flavor — they
feed Hall of Fame eligibility, raise star power (affecting transfers toward the flagship), and name
names in stories.

**Awards and press, topic 1: awards (decided 2026-10-08, v1.33).** Every number is config
(`awards`).
- *Which awards:* the flagship's Player of the Season, and the season's top scorer as a named
  prize (in the sport's terms). Only the flagship has named players, so Player of the Year waits
  for named standouts in other leagues (parking lot).
- *Player of the Season* is chosen from the season's record: points for scores, a bonus for the
  club's finish (champion, runner-up) and points for playoff and final scores (config weights);
  ties go to fewer matches, then the lower id. It often differs from the top scorer. Star-making
  is unchanged: an award makes no star.
- *What awards do:* flavor and the Hall of Fame. Each Player of the Season award earns Hall points
  (config); the top scorer's points stay, under the prize's name. Awards name names on cards and in
  the Almanac. Star power toward the flagship waits for the parked talent pull; no other effect.
- *The name comes from the records:* "Player of the Season" until the Hall of Fame inducts its
  first player, then named after them (e.g. "the Huber Medal"), fixed once given (choose pain: no
  renaming).
- *How it reaches the player:* lines, not cards: the champion card and the season in review name
  the winner; the Almanac's roll of champions shows them, plaques count awards, the Stars panel
  shows a star's awards. The first award ever is a minor toast; no other new moment.

**Awards and press, topic 2: press (decided 2026-10-08, v1.33).** Presentation only.
- *Outlets (replaced in v1.55 by one site, "{Sport} Insider"):* one invented outlet per country, named from content: its biggest real place
  (`places.yaml`) and a sports-paper word from a list in the names file ("The Graz Matchday",
  "The Lagos Terrace Post"); sports words keep clear of real newspapers. A moment's masthead is
  its country's outlet, with the card family as its section ("The Graz Matchday · Sports Page").
  Rival world championships run on one invented international wire.
- *A country gets its press when its league forms;* until then its stories run in the sport's own
  paper ("The {sport} Gazette").
- *Headline variety:* 2–3 title variants for the frequent cards (champion, star breakout,
  tradition birth, league formed, promotion), picked by a stable hash of the event so a card never
  changes on reload. Bodies unchanged; a variant claims only what the card's facts show; English
  only.
- *The season's front page:* the offseason's "season in review" becomes the seat outlet's front
  page: the champion as the lead story (headlined when the season tells a rare story), and short
  items from the season's record: Player of the Season, the top scorer's prize, a new star, a
  record crowd, traditions born, a Hall of Fame class. Laid out to film in 9x16; not a new popup.
- *Limits:* no press sentiment; outlets never change a number; no headline claims an unrecorded
  fact. Outlets are derived from content and the league record, never saved.

**Awards and press, topic 3: presentation and saves (decided 2026-10-08, v1.33).**
- *Saves:* each season summary stores its Player of the Season (so changed weights never rewrite
  history), and the champion card's season facts name them. Save format 24; format 23 migrates
  with no winner for past seasons: awards start at the next season's end (no retroactive awards,
  as with the Hall of Fame).
- *The top scorer's prize* is "the {Score} Crown" in the sport's own term ("the Goal Crown", "the
  Run Crown").
- *Starting numbers:* Player of the Season points: 1 per score, +10 for a champion's player, +5 for
  a runner-up's, +1 more per playoff score and +2 more per final score. In the Hall of Fame each
  Player of the Season award is worth 3 points (as a star season) and the top scorer's prize stays
  2; the bar stays 20 and is raised if classes swell, rather than cutting award points.
- *The Almanac:* the roll of champions names each season's Player of the Season, plaques count a
  player's awards, and Records gain "Most Player of the Season awards" (top 5).
- *Built 2026-10-08 (calls made at build).* Award points swelled the Hall from 16–19 players a
  campaign to 20–24, so the bar rose from 20 to 24 (17–20). Pacing and the #1 contest (53%) are
  unchanged. A player's medal takes the family name, the last word of the recorded name.

**Second playtest follow-ups (decided 2026-10-08, v1.34).** A 101-turn playtest save (United
States, Hurlball, tier 5 on turn 96, #1 on turn 100) reviewed headlessly, then the player's notes.
- *Topic A, PP prices in quarters of income.* The playtest never bought a Media node: node prices
  grew with the sport faster than income (size ^0.6 against income ^0.5) and were multiplied by up
  to ×6 by tier, so the cheapest Media node cost about 30 turns of income at tier 5 (35 at tier 4)
  and 152k PP sat unspent, while a focus slot cost 36 PP. This supersedes the v1.9 size factor and
  the tier multiplier on PP prices.
  - *Price = PP income per quarter × quarters of income.* Every PP price is the sport's current
    base PP income per quarter times a number of quarters set in content, so a price takes the
    same time to earn at any size and the UI can say it in turns. This covers growth nodes, focus
    slots, star backing, rule amendments, bailouts and card choice costs.
  - *Node pacing:* Grassroots 3–6 quarters, Media 6–12, Culture 10–16; deeper nodes in a branch sit
    at the top of their range. At tier 5 (a year a turn) a Media or Culture node is about 1.5–4
    turns.
  - *The tree stays a choice (choose pain):* every node owned raises the next node's price by a
    config share, 5% to start (`growthTree.costScaling`).
  - *No tier multiplier on PP prices.* Longer turns and the per-node rise do that job; the tier
    still sets turn length, focus and backing slots and media revenue.
  - *Measured:* a pacing target for nodes owned when each tier is reached (`balanceTargets`), read
    by the runner and the pacing experiment. Saves need no migration: prices are computed live.
  - *Built 2026-10-08 (calls made at build).* A price floor of 10 PP a quarter keeps early prices
    where they were. Card choice costs became quarters (old PP ÷ 10). The rise per node compounds.
    Pacing passes at every tier; #1 is lost before the win in 78% of campaigns (was 53%), and the
    builder bot reaches each tier with fewer nodes than the starting targets (open questions).
  - *Settled after measuring (2026-10-08):* the harder #1 contest (78%) is accepted for now: it
    errs toward pain, and more rival sports will reshape it. Nodes-at-tier targets are set to the
    measured builder (2–5, 4–7, 6–10, 8–13) and judged in playtest. One bailout price everywhere:
    rescuing a minor league costs as much as the anchor's, so the player picks which leagues matter.
- *Topic B, money in dollars (decided 2026-10-08).* The playtest saw a $3 TV deal and a
  1,700 sponsorship beside an Elite league of 50M fans: cash had no unit and showed the sim's raw
  numbers, and deals were the wrong size against revenue (the main sponsor about 3% of revenue,
  each naming-rights deal about 1%, against under 1% and about 0.1% in real top leagues).
  - *US dollars everywhere,* shown compactly ($4.2K, $310M, $12.4B).
  - *One conversion, the sim unchanged:* config `dollarsPerCash` turns the sim's cash into dollars
    for display, calibrated so a US-scale Elite flagship earns in the NFL's range. Deal and revenue
    rates are then retuned so the revenue mix and deal sizes match the benchmarks. Converting the
    sim itself to dollars was cut (2026-11-01, v1.40): no gameplay gain.
  - *Benchmarks:* a sourced table of real leagues by tier (Amateur local leagues, Semi-pro
    USL/National League class, Professional MLS class, Elite NFL/Premier League class): annual
    revenue, the mix (media, sponsors, gate) and top sponsor and naming-rights deals as shares of
    revenue. It lives in the docs and in `balanceTargets.money`; the runner reports against it.
    The table is shown to the designer before tuning.
  - *Floor:* no offer below $10,000 a season (config, in dollars); smaller leagues get none.
  - *Benchmarks and retune (decided 2026-10-08, after the table in `docs/money/README.md`).*
    Calibrate `dollarsPerCash` so a US-scale Elite flagship earns the NFL's $23B. Retune the mix:
    a seat with a full slate is about half media (baseline line plus TV), 15–25% gate, 15–30%
    sponsors and naming; naming rights about a tenth of before. Steepen revenue per fan by tier
    (Amateur 0.02, Semi-pro 0.15, Professional 0.5, Elite 1 of Elite's), with each tier's running
    costs scaled alike so a tier's margins hold and promotion is how a league gets rich; what
    crosses tiers (promotion reserves, venue prices) is rescaled to keep its timing. Measured
    against league health, collapses and the deal slate.
  - *Investors fund promotion (decided 2026-10-08, B8).* With Amateur earning little, a league can
    no longer save up for a step up (measured: 40/60 naive-bot collapses against 10). Promotion
    spends no savings: investors put in a share of the new tier's running cost, and only a Healthy
    league can be promoted. A league that does not grow into its tier still slides toward collapse.
  - *Built 2026-10-08 (calls made at build).* Gate and media rates per fan stay as they were;
    media outgrows gate through the PP tier's media revenue multiplier (1, 1.25, 2.5, 6, 17),
    because cutting the gate starved young leagues. Investment one quarter of running cost (12/60
    naive-bot collapses, every anchor still collapses sometimes). `dollarsPerCash` 9,100. The
    measured Elite seat mix at typical anchors is gate 33% (target widened to 15–35%: smaller media
    markets lean on the gate), media 44%, sponsors and naming 23%; the main sponsor is about 15%
    of revenue, above any real single sponsor, because three slots carry a whole commercial line.
    See `docs/money/README.md`.
- *Topic C, rival TV lockouts (decided 2026-10-08).* A rival's broadcast deal countermove removed
  every TV offer at the seat for 16 quarters, twice, unexplained.
  - *It cuts, never blocks:* while it runs at the seat, TV offers are fewer and smaller by a config
    share (50% to start); a TV deal already signed is untouched. Its media reach block stays.
  - *The player is told:* a rival countermove landing at the seat is a big moment ("Soccer's
    broadcaster locks up the US airwaves until 2031"), and the deals panel's TV slot names the
    rival, the cut and the end date.
  - *Built 2026-10-09.* Every timed countermove at the seat except reclaim (it has its own card)
    is the big moment, told by move; it takes no moment slot.
- *Topic D, attendance and max capacity (decided 2026-10-08).* The offseason said a level 1 venue
  "seats 3.4M hardcore fans": the venue's capacity is a league-wide share of the population, shown
  as seats.
  - *The sim is unchanged:* capacity still caps the seat's gate and fades the conversion lift when
    fans overflow. Raising it means modernizing, which tears down old grounds and betrays the famous
    ones; that is the intended cost and the screen says so plainly.
  - *Named as what it is:* the screen calls it **Attendance** and **Max capacity**. Each club's
    ground has a size by venue level (config: 3,000 / 12,000 / 30,000 / 55,000 / 80,000), a match's
    crowd is its ground filled to a share, and season attendance is clubs × home games × crowd. The
    cap is a line in fans: "1.2M hardcore fans can't get tickets."
  - *Record crowd:* the biggest single-match crowd (the final, or the champion's best gate); it is
    still set when the seated crowd beats the record.
  - *Built 2026-10-09 (calls made at build).* A game draws half of each club's share of the
    seated hardcore fans, up to its ground, and is sold out exactly while fans are turned away; a
    season is a double round robin. Older seasons' crowds use today's venue level.
- *Topic E, realistic scorelines (decided 2026-10-08).* "High" scoring gave about 4 a side, barely
  above medium (about 2): the chosen scoring rule did not show in the score.
  - *The match engine is refitted* so each scoring rule plays realistic totals while the stronger
    club wins, draws and upsets stay at today's fitted odds: per side about 1.5 (low, soccer and
    hockey), 20 (medium, rugby and American football) and 90 (high, basketball), in config.
  - *Everything counted in scores is normalized* by the rule's average: top scorer tallies, the
    scoring record, Player of the Season and Hall of Fame points, the star threshold and the close
    final margin, so a high-scoring sport does not flood the Hall or the awards.
  - *Term values cut (2026-11-01, v1.40):* scores worth different points by the sport's term (a try
    5, a kick 3) would change displayed totals only and risk everything that divides by
    `scoreUnit`.
  - *Built 2026-10-09 (calls made at build).* The stronger club's *expected result* (wins plus half
    the draws) is what stays fixed: fewer draws in high-scoring sports become wins and losses. Star
    thresholds were refitted too: more scores make a top scorer's share steadier.
- *Topic F, press goes digital (decided 2026-10-08).* Outlets were a place plus a British
  football word ("New York City Kickabout") and every big story was a newspaper page; the champion
  front page then came back as the offseason's season in review.
  - *The look matches the moment's weight:* minor = a phone push notification or social post, big =
    a news-site article, headline = a breaking-news banner or a site's lead story. Print survives
    only as rare flavor (an old clipping in the Almanac). This supersedes v1.33's mastheads and
    front pages.
  - *Outlet names:* place + a modern, neutral word (Sports Desk, Live, Daily, Insider, Report,
    Network, Pulse, Now): "Houston Sports Desk". Pools by language sphere are parked.
  - *Names by language (decided 2026-11-01, v1.40, parked items topic 7):* content only. English
    player names split into regional pools (North American, Australia and New Zealand,
    Caribbean, British) through the existing `playerNames.countries` overrides; outlet words
    by language sphere for the big spheres (Spanish "Deportes Hoy", French "Sport Matin",
    Portuguese, German, Italian), English words elsewhere. *Built 2026-11-21* (`names.yaml`
    `playerNames` regional pools, `press.wordsBySphere`).
  - *One headline, one recap:* the champion moment keeps the headline look; the offseason's season
    in review becomes a stats recap (final standings, the playoff path, awards, records, traditions
    born, a Hall class), not a second front page.
  - *Built 2026-10-09.* Sections are web sections (Scores, Players, Culture, Hall of Fame, World,
    Business); before its first league a story runs on "{sport} Now"; the wire is the Worldwide
    Sports Wire.
- *No Britishisms by default (decided 2026-10-08).* Default English is neutral international, not
  British: no "matchday", "fixture list", "terrace", "kickabout" as defaults in strings, names or
  content. Local flavor belongs to the country it fits (British words for British markets).
- *Topic G, a leagues overview with bulk promotion (decided 2026-10-08).* Promotion was one click
  per country across 200+ leagues. A leagues overview lists every league with tier, health, cash
  and eligibility, sortable; at its top "Promote all eligible" by target tier ("Promote 14 leagues
  to Semi-Pro") confirms with the list and each league's cash. Each league still pays its own
  cash; the flagship is excluded (its promotion needs a venue and is the seat's decision).
  - *Built 2026-10-09.* With investors funding promotion (topic B), the review lists what investors
    put into each league rather than what it spends.
- *Topic H, firsts on time (decided 2026-10-08).* "A following of your own" cards arrived about 45
  turns late, for countries already at 15–38%: they waited behind higher-priority cards for the six
  moment slots. "First following" and "league arrival" no longer take moment slots (like deal
  news), stay minor and collect themselves, and are skipped when stale: the country is already past
  a config share (2% to start) or the fact is more than a config number of turns old.
  - *Built 2026-10-08 (call made at build):* no turn limit was needed. League arrival reads its
    fact only in the turn it happens, so a full turn dropped it (156 of 213 told), never delayed it.
- *Saves:* nobody plays but the designer, so these changes need no save migrations (2026-10-08).

**Third playtest follow-ups (decided 2026-10-09, v1.35).** An 89-turn playtest save (Germany,
Ice Strike, tier 5 on turn 79, #1 on turn 84) reviewed headlessly, then the player's notes. League
cash piling up with nothing to spend it on is parked (a collective bargaining agreement); attendance
capped by max capacity while fans outnumber seats stays as it is.
- *Topic 1, market size ceilings.* All 46 folds were in markets under 500,000 people, in one loop:
  bulk promotion offered a micro-market Semi-Pro and then Professional, investors paid for it, it
  could not pay Professional's minimum running cost and folded a few turns later, re-formed after
  the cooldown and was offered again (the British Virgin Islands five times). Meanwhile Gibraltar
  (39,000 people) and the Faroe Islands ran Elite leagues, the same tier as Germany's.
  - *A league's tier is capped by its country's population* (config, real headcount only; wealth
    does not lift it, as Luxembourg's and the Faroes' real leagues are semi-pro): under 50,000
    Amateur only; under 500,000 Semi-Pro at most; under 5 million Professional at most; Elite
    from 5 million. 86 markets are capped, 39 of them at Semi-Pro or below (every market that
    folded). Small sporting nations land where they really are: Uruguay, Croatia, Wales, Puerto
    Rico and Qatar Professional; Iceland, Barbados, Samoa and Tonga Semi-Pro; New Zealand,
    Scotland, Norway and Ireland may reach Elite.
  - *The flagship is exempt:* the league holding the seat ignores its ceiling (a micro-market
    anchor can still grow its flagship). When the seat leaves, that league steps down to its
    ceiling at once as the offseason closes, paying the voluntary step-down's hardcore demotion
    for each tier it drops.
  - *Promotion says why not:* a league at its ceiling shows a "market too small" blocker and is
    left out of bulk promotion. Bulk promotion's review shows each league's projected cash flow a
    quarter at the new tier and flags the ones that would lose money, without removing them: the
    player may still make the mistake, but sees it.
  - *Shown up front:* the Leagues table and the country panel show each market's max tier.
  - *Saves:* the ceiling applies to new campaigns; no migration.
  - *Built 2026-10-09 (calls made at build).* The ceiling blocks promotion all year, ahead of the
    offseason window, so the panel says why at any time. The step-down when the seat leaves
    demotes 1 − 0.95^tiers dropped of the league's hardcore fans; its health stands. The country
    card reads "League ceiling: Semi-Pro". Headless bots never folded a league before or after,
    so the runner shows the ceiling only as fewer promotions (about 596 to 504 a campaign over
    150 turns); in the playtest save Saint Kitts and Nevis leaves bulk promotion.
- *Topic 2, more fun culture.* 190 of the save's 206 traditions were national names, one born
  (with a card) at every league's first Professional promotion from an 8-name default pool, so
  "the Long Game" came back again and again. Everything else needs flagship facts, and 41 seasons
  gave 1 derby, 1 rite, 3 legacies, 2 chants, 8 famous venues and the trophy.
  - *National names mean something:* one is born when the sport becomes a country's #1 sport by
    fans (no longer at first Professional). It renews each year while the sport stays #1 there
    and decays like any other tradition once it is not, so it can be lost.
  - *Name pools by language sphere:* every sphere gets a pool of at least 8 names, and no name
    repeats within a campaign until its pool runs out.
  - *Five new types, all born from flagship facts:*
    - *Curses* (the one negative tradition, choose pain): a former champion goes a config number
      of seasons without a title, or loses a config number of finals. Its club's fans churn a
      little more where it is held. Breaking it is a headline and turns it into a strong
      tradition of the ordinary kind (the Red Sox, 2004).
    - *Eras:* a config number of straight titles (3 to start) names an era ("the Leipzig Years"),
      renewed while the run lasts.
    - *The Invincibles:* an unbeaten season, or an unbeaten playoff run, is remembered by name.
    - *Signature moves:* a scoring-record holder or a long-time star gives a move their name
      ("the Seidel Spin"); stronger than a legacy, and it reaches abroad with the star's fame.
    - *Matchday food and rituals,* drawn by founding character (a bratwurst stand at the 67s):
      flavor only, with no effect.
  - *Effects:* the new types use the existing weight rules (stickiness, resisting betrayal), except
    curses (negative) and matchday food (flavor). Supporters' groups were considered and not taken.
  - *How often:* about one tradition other than national names every 2 seasons at the flagship,
    about 20 in a 40-season campaign (thresholds measured at build).
  - *Card weight:* national names are minor and collect themselves, except in the 20 biggest
    markets (big); a broken curse and a new era are headlines; every other birth is big.
  - *Built 2026-10-09 (calls made at build).* "#1" is by Fandom Score, as in the world race, and
    needs fans of the sport's own there. The redemption a lifted curse becomes is its own type
    (the "{club} Miracle"); a lifted curse tells no loss card. Measured over 150-turn runs, the
    thresholds alone gave 23–34 curses a campaign, so a league holds one living curse at a time;
    curses need a 20-season drought or 4 second places. No champion went unbeaten in 41 seasons of
    the playtest (at least 3 losses), so the Invincibles also remember a champion that sets the
    league's record for the fewest losses once it has 10 seasons of history. Signature moves need
    10 star seasons (bots' stars last long) or the scoring record. Matchday food comes only with a
    league's first season. Bot campaigns now average about 0.74 traditions beyond national names a
    season (curses 4, eras 5, Invincibles 2, signature moves 10, redemptions 3, food 1): over the
    0.5 target, mostly from star legacies (16) and famous grounds (15), which predate this and
    track the star count; revisit with topic 3. Pacing passes and the #1 contest is unchanged
    within noise (27/36 wins against 29/36; #1 lost before the win in 24 of 35 against 28 of 36).
    National name pools: every sphere with two or more markets plus Japanese, Korean, Polish and
    Ukrainian; single-market spheres without one use the default (English) pool of 32.
- *Topic 3, more stars than slots.* 4 stars in 41 seasons, the first in season 25 (turn 64),
  never two at once, so 2–3 backing slots never forced a choice. Only the league's top scorer
  could become a star, at 34% of the club's scores (high rule), so at most one candidate a season,
  passing about one season in four. The player wants stars sooner and choices between them.
  - *Any standout season makes a star:* the Player of the Season, the top scorer, or any club's
    leading player with a club-leading share above a config threshold. Several can be made in one
    season while places are open.
  - *How many:* the first star within about 8 seasons; from Professional on, usually one or two
    more stars playing than backing slots. Star places rise to 2 / 3 / 5 / 6 by league tier
    (numbers tuned at build).
  - *Unbacked stars wander:* an unbacked star's chance to move clubs doubles. Stars do not leave
    for rival sports.
  - *Backing slots stay* 1 / 1 / 2 / 2 / 3 by PP tier: scarcity comes from more stars, not fewer
    slots.
  - *The breakout card asks:* the first star stays a headline; later breakouts are big cards that
    name the open slots ("Back her? 0 of 2 slots free") and offer Back directly at its price.
  - *Built 2026-10-09 (calls made at build).* The Player of the Season and the top scorer become
    stars outright, so the first star now comes in season 1; other club leaders need a club share
    of 35% / 31% / 30% (low / medium / high scoring), tuned so the second half of a campaign has
    a median of 2 more stars playing than backing slots (0 at the old 40% / 35% / 34%, 3 at 30% /
    27% / 26%). Later breakouts are a decision card (Back, or Not now for free; both pay the
    breakout's PP); the Back choice says the free slots and is blocked when they are full. Bot
    campaigns (pacing, 36 campaigns, 200 turns): 64 stars a campaign (17 before), pacing passes,
    #1 lost before the win in 22 of 35 (24 of 35 after topic 2) and 26/36 won. Knock-on, left for
    a decision: star legacies 55 and signature moves 27 a campaign (about 0.4 and 0.2 a season
    over ~128 seasons) and 48 Hall players (topic 4 retunes the Hall).
- *Topic 4, a Hall that remembers careers.* 4 players in 41 seasons. Points counted only star
  seasons, awards, titles, top-scorer seasons and the record, never careers: the #4 all-time
  scorer (15,510) had 0 points and was not even waiting; a four-time top scorer had 13 of 24.
  - *Careers count:* points for career scores, counted in the scoring rule's units (so every rule
    is even), plus a bonus for an all-time top-10 finish.
  - *Size:* about one player a season from Professional on, roughly 25 in a 40-season league, in
    classes of up to 3 (the bar is tuned at build).
  - *A ballot, not a waiting list:* every retired player above half the bar is on the ballot,
    shown with points against the bar; each class inducts the best who clear it; a player still
    out after a config number of classes drops off for good. The Almanac shows the ballot.
  - *The Hall is for people:* the firsts leave the Hall for a "{Sport} History" section in the
    Almanac, a dated timeline of the sport's firsts and landmarks. This supersedes v1.31's
    Moments wing; Hall classes are players only.
  - *Cards:* one per class as now; it names a ballot near-miss when there is one ("Schulz misses
    again").
  - *Star legacies come with the Hall (decided 2026-10-09, after topic 3 was built):* a star
    legacy is born when its player is inducted, no longer at retirement after a long star career
    or with the scoring record. Topic 3's extra stars had raised legacies from about 15 to 55 a
    campaign; this ties the style named after a player to the sport's own verdict on them.
  - *Built 2026-10-10 (calls made at build).* Career points: one per 15 score units (scores ÷ the
    season rule's unit), and 5 for an all-time top-10 career; the ballot line is half the bar and a
    player drops off after 5 classes; classes of up to 3. The one-a-season target is bounded by
    retirements: each club models one leading player, about 1.1–1.4 retiring a season, so a bar of
    24 inducted 0.51 a season from Professional on and the bar was lowered to 16 (0.66, about two
    in three retiring leading players); reaching one would induct nearly all of them. The near-miss
    line reads "misses again" after two or more classes and "leaves the ballot" on the last. The
    History lists the firsts in the order they happened, with no card or PP of their own (the Hall's
    Moments wing paid a little PP; measured, step 4 cost about 2 wins in 36 and pacing passes).
    Star legacies rise with the Hall (68 a bot campaign); the culture rate beyond national names
    is about 1.4 a season, mostly legacies and famous grounds. Save format 25.
- *Topic 5, a growth tree that shapes the sport.* 30 nodes, each a permanent worldwide
  percentage; 11 bought in 89 turns (one every 8), none changing what the sport is, so they read
  as forgettable one-time bonuses. The player wants more frequent, smaller purchases that shape
  the sport and its attributes. This supersedes the v1.5 node list (its effects survive as step
  effects).
  - *Tracks, not a tree:* each category is a track of cheap levels, each a small steady effect
    (today's reach effects, cut down: conversion, spread, churn, costs, tradition strength), with
    a fork every 3rd–4th level that shapes the sport.
  - *Forks shape the sport in three ways:* **fit** (where the sport catches on: cheap or premium
    gear, indoor or outdoor play, broadcast breaks; read through the existing country attributes,
    where rule amendments change the rule traits themselves), **institutions** (how leagues work:
    a draft or an open market, academies, playoffs, expansion clubs) and **style of play**
    (attacking or defensive: scorelines, star production, which traditions are born).
  - *Pace:* a purchase every 2–3 turns on average; steps cost about 1–2 turns of income, forks
    more (prices still in quarters of income, set per level so the pace holds across turn
    lengths).
  - *Forks are permanent* (choose pain): taking one side closes the other for the campaign.
  - *It must be seen to matter:* each purchase previews its concrete effect ("about +1.2M fans in
    your top 10 markets over 10 turns", "+2 star places"); the Growth screen says what the tree
    has done so far, estimated where a measurement is not cheap.
  - *Four tracks of 12 levels, forks at levels 4, 8 and 12* (48 levels, 12 forks; at one purchase
    every 2–3 turns a campaign buys about 40, so not everything). Steps are about a quarter of
    today's node effects. A fork is a level of its own: the track goes no further until a side
    is taken, so the choice cannot be dodged.
    - *Grassroots (tier 1)*, steps in casual conversion, league formation and churn. Forks:
      **cheap gear** (poorer markets fit better) or **premium gear** (rich markets convert
      hardcore; bigger sponsor offers); **indoor halls** (climate counts half as much) or
      **outdoor grounds** (fitting climates stronger; famous venues born sooner); **street
      courts** (dense cities, more casual) or **club grounds** (more hardcore, less churn).
    - *Media (tier 2)*, steps in language and media spread and PP income. Forks: **free-to-air**
      (casual reach) or **pay TV** (league money, less reach); **broadcast breaks** (big media
      markets fit better and pay more; a one-time purist backlash at home) or **uninterrupted
      play** (purists stickier, less media money); **star-driven coverage** (stars pull more
      fans) or **club-driven coverage** (derbies and club rites born sooner).
    - *Institutions (tier 3, new)*, steps in running costs, promotion investment and venue costs.
      Forks: **draft** (club strength evens out, titles spread, curses break) or **open market**
      (eras and dynasties; stars drift to big clubs); **expansion** (+2 flagship clubs at
      Professional and Elite: more seats and gate) or **compact league** (more meetings, more
      derbies, richer clubs); **salary cap** (lower wages, evener clubs) or **star pay** (higher
      wages, stars move less, more star places).
    - *Culture (tier 3, was 4)*, steps in tradition strength, protection and reach. Forks:
      **attacking style** (higher scorelines, more star breakouts, more casual pull) or
      **defensive style** (closer games: more close finals, underdog titles, chants and curses);
      **heritage** (traditions protected; amendments cost more backlash) or **living game**
      (traditions reach abroad more, less protected); **local pride** (national names and
      derbies stronger at home) or **global game** (chants and signature moves spread abroad).
  - *Built 2026-10-10 (calls made at build).* Every level is named (36 steps, 24 fork sides).
    Prices 0.6–2.7 quarters of income by track and level, +2% per level owned. Measured on
    pacing (24 campaigns, 200 turns), bots buy 46 of 48 levels; over 200 turns that is a level
    every 4.3 turns, faster while the tracks are open (the target pace cannot hold once a track
    is bought out). Bot campaigns now buy Culture and Institutions levels the old tree's prices
    kept out of reach, and with countermove resistance in the steps the #1 contest collapsed (0
    of 24 lost #1 before the win); the Institutions steps were made economic (running costs,
    league formation) and the defensive steps cut (countermove resistance 0.04, culture strength
    and protection 0.05, hold 0.02, churn 0.04), and the contest returned to 13 of 24 (target
    about half). Wins 19/24 against 14/24 on the old tree; pacing passes. The preview reads each
    country effect in the player's top 3 markets and the flagship's club count and star places
    before and after; "done so far" is the tracks' casual and hardcore conversion in the top 3
    markets (the sport's shape stays hidden with club ratings). Club-driven coverage eases derby
    and famous-ground births, not the club rite (it is the founding club's first title).
    Save format 26: old nodes the tracks keep stay while the track's rules hold.
- *Topic 6, saves and standings.* Saves had no folder (the dialog opened Documents, synced to
  OneDrive), and nothing showed the player's sport against the rivals side by side.
  - *Saves live in `Saved Games\Sports Founder`* in the user's folder (Windows' folder for game
    saves, not synced by OneDrive by default, a Steam Cloud target later). Dialogs open there;
    Save As can still go anywhere.
  - *In-game saves:* a Load screen lists the saves in that folder (name, anchor, turn, year, date
    saved); an autosave each turn keeps the last 3.
  - *Standings:* clicking the rank in the top bar opens a Standings panel: per sport, Fandom
    Score, casual, hardcore, countries where it is #1 and the change over the last 10 turns, a
    line chart of Fandom Score by year (the yearly history), and the win hold's progress on top.
  - *Per country:* the country panel shows the same rows for that country and the player's rank
    there; the world map gains a "#1 sport" view.
  - *Built 2026-10-10 (calls made at build).* Off Windows the saves folder is the app's data
    folder. Each save carries a small header (sport, anchor, turn, year) so the Load screen lists
    saves without the simulation; the list is part of the Campaign menu, in setup and in play,
    with "Open another file…" for anywhere else. The autosave runs after the turn and never holds
    it up; it does not clear "unsaved progress". The Standings panel opens from the top bar's
    Fandom Score (which now shows the rank); its change column is over the last ten recorded
    years rather than ten turns (the yearly records are what the save keeps), and the chart has a
    hover band a year. Series colors (your sport blue, soccer orange, cricket green) passed a
    colorblind-safety check.
- *Topic 7, a dominant scorer (reviewed, no change).* The top scorer's share of his club's scores
  rose from 24–32% (seasons 1–10) to 33–41% (seasons 31–41): replacements lean toward strong
  clubs' ratings and credit rises with skill toward a 60% cap that never binds. Tim Seidel's 37%
  matches real basketball's all-time ceiling (Jordan about 32%, Kobe 2006 about 36%). Left as it
  is: an all-time great is welcome, and topic 3's per-club star threshold already rewards one.

**Fourth playtest follow-ups (decided 2026-10-11, v1.36).** The player's notes after the last
playthrough, settled one at a time.
- *Star places are +1, not +20%.* A rounded 20% did nothing at Amateur (2 places stayed 2). The
  two nodes that raised star places (the Star pay fork side, the Attacking style fork side) now
  add one place at every league tier each. Built 2026-10-11 (`starPlaces` is the extra places).
- *A turn is never longer than two quarters.* PP tier 5 was a year a turn (one turn a year); the
  player does not like it. The limit is two turns a year: tier 5's turn is two quarters, and
  content validation rejects a longer one. Seasons still end on turn boundaries. Built
  2026-10-11; pacing, tier-5 turn counts and the #1 contest to be re-measured.
- *A lifted curse is a big deal (built 2026-10-11).* Winning the title with a cursed club
  already lifts the curse into a headline redemption. It now also pays Prestige Points that grow
  with how long the curse lasted (seasons from its birth to the title), so a long curse's end is
  worth far more than a short one's: 12 PP plus 3 for each season it lasted, at most 60. The
  card and the Culture list say how long it lasted ("the curse is over after 23 seasons").
- *Rivalries are more than repeat finals (built 2026-10-11).* A derby is still founded by weighted
  meetings within five seasons (3 needed, eased or hardened by the birthplace), but a season now
  brings a pair together four ways: finishing first and second (1, plus 1 when the title was won
  by a win or less), finishing side by side in the top three within a win (0.5), meeting in the
  playoffs (0.5, plus 1 when the lower-rated club went through) and sharing a town while both
  finish in the top half (0.5). Rivalries grow with time: every later meeting renews the derby by
  its weight and goes on its record (the card says "keep meeting when it matters"), and an old
  rivalry decays up to half as fast, reached at ten meetings. In bot campaigns derbies went from
  11 to 18 a campaign (150 turns).
- *Traditions that keep going (built 2026-10-11).* Style, moves and the like faded because nothing
  renewed them after their birth. Two fixes. Echoes: a title by a tradition's club renews its
  era, Invincibles, redemption, star legacy and signature move at half a fact; a signature move
  also lives while any star plays for its club (a new star takes it up), and the Invincibles
  while any champion nearly goes unbeaten (someone is chasing them). Heritage: a tradition that
  has stood 15 years never fades below 0.15 strength, so a long-lived one is weakened, never
  lost; only a fold or a betrayal ends it. National names, curses and matchday food are
  excepted (they follow their own rules).
- *Traditions under your sport, by kind (built 2026-10-11).* The Rulebook's Traditions are
  grouped: Rivalries (derbies), People (star legacies, signature moves), Clubs and grounds
  (rites, chants, famous grounds), Eras and records (eras, Invincibles, curses, redemptions) and
  Country and league (national names, trophies, matchday food); the living and strongest first,
  lost ones last. A tradition's name opens its own page: name, standing, and a history (born,
  how it began, seasons on record, where else it is kept, why it was lost). The page is a list of
  sections (`TRADITION_PAGE_SECTIONS`), so later content for a tradition (stories, items,
  choices) is a new section reading its recorded facts, without reshaping the screen.

**Press coverage:** *(Outlets replaced in v1.55 by one site, "{Sport} Insider".)* Presentation only; no press sentiment system. Fictional outlets per country
(in the names data file); headlines built from record-backed Moments, with English-only flavor
variety. Big turns can show a newspaper-style front page in the recap (a 9x16 candidate).

**Culture (decided 2026-09-26, GDD v1.12):** Culture is not bought. It emerges as **traditions**
born from recorded simulation facts, and shows up as how fans behave. Playtesting found no felt
culture; the lesson carried over from God of Sport's v1.9 review is that names, flavor text,
purchased traits and percentage modifiers alone do not make culture.
- **Traditions** are entities with stable IDs, a closed type vocabulary (validated at load, like
  growth effects), the facts that created them, and the countries whose fans hold them. Examples:
  a derby after repeated finals between two clubs, a style of play named after a local star, a
  national nickname for the sport, a rite from the founding club. Founding character (birthplace,
  ethos) biases which types form.
- **Traditions help and constrain (choose pain).** They make hardcore fans stickier where they are
  held (slower generational turnover, harder to poach). They also make those fans resist betrayal:
  rule changes that break them, deal demands that cheapen them, and moving the commissioner's seat
  away from them. Purist backlash reads traditions instead of an abstract cost.
- **Nurturing:** the growth tree's Culture category strengthens, spreads and protects traditions
  that already exist. It cannot create one.
- Stories and the Almanac may cite a tradition only through the facts that made it.
- **Artifacts are traditions that are things** (decided 2026-09-26): the same entity model and the
  same help-and-constrain rule, not a separate system. First build: famous venues, the flagship
  trophy, and chants and anthems (the homegrown gear brand stays a deal partner, v1.31). Films and
  books come later, as flavor.
  - *Famous venues* are earned, never bought: the player buys capacity (the 1–5 level), but fame
    comes from facts (hosting finals, record crowds, a legendary match). The founding club's
    ground is the first, named at creation with founding character. A famous venue makes nearby
    hardcore fans stickier, draws a small casual pull from abroad (pilgrimage) and raises the
    flagship's big moments. Its fans resist naming-rights sales, relocation or modernization, and
    moving the final elsewhere, so a naming-rights deal on a famous ground is a real dilemma. It
    can be lost (club folds, league collapses, ground sold), which is a lasting landmark.
  - *The trophy* is named after a founder or star; fans resist renaming it.
  - *Chants and anthems* are born at big moments and spread with the fans who hold them.
  - *A homegrown gear brand* is a sponsor option at the flagship: loyal and demand-free, but
    smaller than outside sponsors. It is not a tradition (v1.31); it is always offered.
  - *Fame comes only from facts.* The player can build capacity, name the trophy, and nurture an
    existing artifact through the Culture category, but cannot buy fame.
- **Culture, first build (decided 2026-10-04, v1.22).** Every number is config (`culture`).
  - *Scope.* Six types: four traditions born from facts (*derby*, *club rite*, *star legacy*,
    *national name*) and two artifacts (*famous venue*, *the trophy*). Chants and anthems come
    later (they overlap derby and rite); the homegrown gear brand comes with deals, since it is a
    sponsor option. Betrayal through deals (naming rights on a famous ground, demands that cheapen
    a tradition) is recorded as a hook and built with the deals system; the first build's
    betrayals are rule changes, the seat move and renaming the trophy.
  - *Births (fame comes only from facts).*
    - *Derby:* the same two clubs finish first and second, or meet in the final, in 3 of 5
      seasons. Answering "Stoke it" on the repeat-final card counts as one extra meeting; it
      advances a derby but cannot make one without the facts. Renewed by another such meeting.
    - *Club rite:* the founding club's first title. A founding club that never wins has no rite
      (choose pain). Renewed by its titles. Named from a pool keyed by birthplace.
    - *Star legacy:* a star retires after at least 4 star seasons or holding the all-time scoring
      record; retiring with honors starts it stronger. Named after the star ("the Okafor style").
      Renewed when a star of the same club breaks out.
    - *National name:* a country's league is first promoted to Professional (the anchor too). One
      per country, named from a pool keyed by language sphere; it never spreads. Renewed by the
      league's further promotions and each year it stays Professional or better.
    - *Famous venue:* every club has a ground, named from invented ground names in the names file
      with the club's real town. A ground becomes famous after a config count of fame facts:
      titles won by its club and finals hosted (American format, higher seed at home). The
      founding ground starts with one fact. Record crowds are fame facts from the venue build (v1.30).
    - *The trophy:* born at the flagship's first season end; the player names it on the champion
      card (default after the founding club or its ground). It belongs to the league that named
      it: when the seat moves, the new flagship names its own trophy at its first season's end,
      and the old trophy stays with its followers and fades without renewal. Renewed each season
      its league plays for it.
    - Followers start in the tradition's home country (the flagship's, or the league's for a
      national name) and spread abroad only through Culture nodes.
  - *Strength and loss (choose pain).* Each tradition has a strength from 0 to 1: born at a
    starting value, raised by each renewal fact, decaying each year without one. It is lost when
    its strength reaches zero, its source disappears (its club folds, its league collapses) or a
    betrayal breaks it. Every birth and every loss is a landmark.
  - *What they do.* A country's tradition weight is the sum of the strengths held there, capped
    (e.g. 2). Scaled by that weight: generational turnover of the player's hardcore fans is cut by
    up to a share (e.g. a third), and rival poaching and reclaim of them by up to a share (e.g.
    40%); world championships are unchanged. Only the famous venue has extras: a small casual pull
    into its country from countries where the player has fans (pilgrimage), and a multiplier on
    the champion moment's PP. Traditions help only the player's sport. Tuning keeps them felt
    without settling the #1 contest: if stickiness pushes "#1 lost before the win" well below
    half, the numbers are cut rather than rivals strengthened.
  - *Rival flavor traditions.* Rivals carry content-defined traditions (a famous ground, a
    trophy, a derby) as data in the same type vocabulary, with generic names in the names file so
    mods can rename them. Shown on the map and in tooltips; no mechanical effect; never born or
    lost in play. *To change with stage (c) of the rivals' end state (v1.46, see Rival AI):*
    rival traditions born and lost from rival facts, later with a small sheltering effect.
  - *Betrayal.* Each tradition remembers the rulebook it was born under.
    - An amendment that moves a trait away from a tradition's rule offends it; a move back toward
      it does not. In each country, backlash × (1 + weight × the strength of the offended
      traditions held there); the anchor's ×2 stays as anchor resentment's stand-in and the cap
      stays. An offending amendment also cuts the tradition's strength by a share per jump; at zero
      it is broken (lost, with a landmark).
    - Moving the seat: the cost to the country left × (1 + weight × its tradition weight). Its
      flagship traditions stop renewing while its clubs are dormant, and renew again if the seat
      returns.
    - Renaming the trophy ends the old trophy tradition (landmark) and turns a share × its
      strength of hardcore fans in its follower countries casual; the new name starts a fresh
      trophy.
    - The amendment, seat move and rename reviews list the traditions offended and the hardcore
      fans their followers would lose.
  - *Founding character.* Birthplace sets per-type multipliers on birth thresholds and starting
    strength (e.g. factory and docks: derbies; village green: rite and trophy; schoolyard and
    beach: star legacy; barracks: rite and venue). Ethos sets multipliers on the three betrayals
    (e.g. gentleman's game: rules ×1.3, seat ×0.9; rebel game: rules ×0.7, seat ×1.3;
    working-class game: seat ×1.3, rename ×1.2; family game: rename ×1.3, rules ×0.9). Character
    shifts how easily a type is born, never creates one. Content validation keeps each
    birthplace's and ethos's multipliers near 1 on average (geometric mean within a config band):
    character changes a campaign's shape, not its difficulty. It belongs to the sport, so it
    applies in every country.
  - *What the player sees.* The map: a small pennant marker on countries holding traditions; the
    country card lists each one (name, type, strength bar, origin fact), rivals' flavor
    traditions under the rival. The Rulebook gains a Traditions section by type: name, born-on
    date and fact, followers, strength bar, the rule traits that would offend it; lost traditions
    greyed with their end date. The flagship screen tags derby pairings, famous grounds and the
    rite on club rows and names the trophy in the champions line. A birth moment for every new
    tradition (moment slot, PP by type) quoting its facts; a loss is a landmark and a moment.
    Strength shows as a bar, never a number; effects are described in words. The snapshot carries
    each tradition's id, type, name parts, origin facts, followers, strength, lost flag and
    offending traits; effect multipliers stay in the sim.
  - *The Culture growth category (tier 4; nurture, never create).* Four new effects in the closed
    vocabulary, each optionally limited to one tradition type: `traditionStrength` (slower decay,
    bigger renewals), `traditionReach` (followers spread), `traditionProtection` (less strength
    lost to offending amendments and seat moves) and `traditionHold` (bigger stickiness and
    resistance per unit of weight). Reach: once a year a tradition at full home strength may gain
    a follower country linked to a follower by a proximity or language channel with a player
    hardcore share above a floor, held at a share of home strength; with no reach nodes the
    chance is zero. About 8 nodes (Derby days, Club museum, Hall of legends, Supporters' trusts,
    Travelling support, Twinned towns, Heritage listing, Oral history) and one fork: *Heritage
    trust* (more protection and hold, but higher amendment backlash in tradition countries) or
    *Living game* (more reach and strength gain, less protection). Prices follow the other
    categories; bots get Culture weights and the options experiment checks no node dominates.
  - *Built 2026-10-04 (calls made at build).* Strength starts at 0.5, renews +0.25, decays 0.05 a
    year (a first try at 0.4 / 0.2 / 0.1 let legacies fade four years after retirement); most
    traditions live 10–30 years. The club rite is born once only (a later title cannot be a first
    title). Every club's ground is its town and a ground word. Hold raises weight for betrayal as
    well as for stickiness, so Heritage trust's higher backlash needs no separate effect. Reach may
    name a channel (Travelling support: borders and sea; Twinned towns: language). Losses by fold
    take every tradition at home in that league's country. National names arise in most markets
    as leagues professionalize, which is the decided rule; their effect is watched in the contest.
    Measured: pacing passes, #1 lost before the win 51% (36 of 70), differentiation 5 of 6 as
    invented, and with amendments the sports now stay distinct (purists defending traditions slow
    the drift toward the giants). Builder amendments fell from 3–4 to 1–2 a campaign.

**Stars (decided 2026-09-26, GDD v1.12):** Stars are how a league becomes a sport people love.
- **Where they come from:** the flagship carries full squads; every other league carries a few
  lightweight named standouts, created only when they are needed (God of Sport's lazy-athlete
  model). This answers where transfers toward the flagship and national-team players come from.
- **Faces of the sport:** the player backs a few stars as ambassadors; slots grow with PP tier
  (config). A backed star drives spread (media reach from their home country, casual conversion
  where they play) and is a common seed for traditions.
- **Commitment (from God of Sport's Champions):** a newly backed star grows into their influence
  over several seasons; dropping one loses that progress, and dropping a beloved one costs fan
  goodwill and can trigger a scandal. Relationships can end with honor: a promised final season,
  retiring with honors, or mentoring a successor. The game alerts the player when a succession
  decision is developing; there is no ritual reappointment.
- **Flagship stars (decided 2026-10-03, GDD v1.16).** The Phase 1 build of stars, small on
  purpose: a few stars per league, not a player database. Matches were club-level rolls in which
  nobody scored, so no recorded fact could make a star; the first step is recording who scores.
  - *One named leading player per club* (8–20 people at the flagship). They stand in for the
    "full squads" above until a later phase. Each is born in a real place of the flagship's
    country (`places.yaml`, weighted like clubs; no invented places, no foreign players in
    Phase 1), with a name from invented per-language-sphere pools in the names file (or a
    regional pool where a market's sphere does not match how its people are named, e.g. Nigeria
    in the English sphere; added 2026-10-03 at build), and a hidden skill that follows a career
    curve. The sport is a men's sport for now (decided 2026-10-03): every player, name pool and
    piece of text is men's. A women's version of a sport is a much later option (parking lot).
  - *A score is the sport's one scoring unit* (decided 2026-10-03): whatever adds to a match
    result, shown with the sport's own term once founding character is built and a neutral
    "score" until then. No score types and no assists; innings sports count runs the same way.
  - *The scoring frequency trait shapes matches* (decided 2026-10-03). Low, medium and high set
    a match's scoring chances (config, e.g. 3, 6 and 14), with the scoring rate tuned so the
    stronger club wins about as often in every sport. Low-scoring sports draw more and decide
    more finals by one score; season story thresholds are remeasured per frequency once.
  - *Who scored is recorded.* Each successful scoring chance is credited to the club's leading
    player with a config probability raised by their skill, otherwise to the squad. Each season
    records, per leading player: matches, scores, and scores in playoff matches and the final.
    The credit rolls use the flagship's own random stream, so the world never depends on them.
  - *A star is made by a season, and stars are scarce (choose pain).* At a season's end the top
    scorer becomes a star only if they scored at least a config share of their club's season
    total and the league has an open star place. The share is set per scoring frequency (built
    2026-10-03: a single 35% bar made stars more readily in low-scoring sports, whose shares
    swing more; the bars are tuned so stars arrive about equally often in every sport). A star stays a star until retirement, so new stars arrive mostly as old
    ones fade, and every new one is an event.
  - *Star places by league tier (config):* Amateur 1, Semi-Pro 2, Professional 3, Elite 4.
    Amateur gets one, not none: the seat spends its first ten or so seasons at Amateur, and the
    Phase 1 slice needs an emerging star inside that stretch.
  - *A leading player is generated* when a club is founded and when its leading player retires.
  - *Only recorded counts are cited.* Screens and stories quote tallies ("14 scores in 14
    matches, 40% of the club's total"), never invented match moments such as the minute of a
    winning score.
  - *What a star does (decided 2026-10-03).*
    - On the field (choose pain): a star adds strength to their club (config, scaled by skill)
      on top of the drifting club rating; leading players who are not stars add nothing beyond
      their scoring credit. Stars make strong clubs stronger, which feeds the runaway and
      foregone-league pressure cards.
    - Unbacked stars move fans only through the cards they raise (choose pain). A star the
      player ignores is a strong club, not a marketing asset.
    - A backed star raises casual conversion in the flagship country and strengthens the media
      reach channel out of the flagship country, both scaled by their influence, which grows
      over seasons (commitment). This is the flagship's first link to the global map, and it
      runs through a person. It answers v1.15's open question in part; other links may follow.
    - Stars never convert hardcore fans directly; hardcore fans still come only from the fan
      model and from cards' temporary effects. Losing a star costs casual reach and influence,
      not a hardcore crash.
    - Star effects stop while their league is not the flagship, as clubs go dormant when the
      seat moves.
  - *Careers (decided 2026-10-03).* Every number is config.
    - Each player has an age and a hidden peak skill. Skill climbs to peak around 27, holds,
      and declines after about 30, with a small random wobble each season on the flagship's own
      random stream. Founding clubs' players get spread-out ages (18–32) so the first generation
      does not retire at once.
    - Retirement is announced a season ahead. From 31, each season end may make a player's next
      season their final season (a chance rising with age and lost skill); everyone retires by
      37. The final season is a recorded fact cards and succession can use.
    - Fading stars keep their place (choose pain): a declining star stays a star with a shrinking
      strength bonus and holds a star place until retirement, blocking new breakouts.
    - Replacements follow club strength (choose pain): a retiring player's replacement is young,
      with peak skill drawn with a modest lean toward the club's rating, so strong clubs attract
      better talent.
    - Stars can move clubs within the flagship (choose pain): at a season's end a star may move
      to a club rated above theirs (config chance); the two clubs swap leading players, so every
      club keeps one. Each move is a landmark and a card, and only the player's backing levers
      can hold a star. No moves abroad in Phase 1 (other leagues have no named players).
    - Stars stay when the seat moves: they remain with their dormant clubs and keep ageing, and
      return if the seat comes back while they still play. The new flagship's clubs get their
      own leading players.
  - *What the player can do (decided 2026-10-03).* Every number is config.
    - Backing slots by PP tier: 1 at tiers 1–2, 2 at tiers 3–4, 3 at tier 5. Only stars can be
      backed. Backing and dropping happen only in the offseason (choose pain): the player
      commits for a year at a time.
    - Backing costs a one-time PP price (base × the peak tier's multiplier, as growth nodes) and
      no upkeep: slots are the limit, following the Phase 0 rule against PP upkeep. Revisit if
      bots hoard slots.
    - Influence grows from 0 to full over a number of seasons backed (e.g. 4). Dropping a star
      resets it; backing them again starts from 0. Dropping a star at full influence raises a
      pressure card (choose pain): on arrival, casual fans drain and a small share of hardcore
      fans demote in the flagship country. An earlier drop costs only the lost progress.
    - Honorable endings: when a backed star announces a final season, a succession decision
      arrives. Retire with honors (PP): their effects fade over a few seasons instead of
      stopping, and the retirement is a landmark the Hall of Fame can read. Mentor a successor
      (PP): a chosen young leading player who is not a star takes the slot with a share of the
      mentor's influence and a season's lift to their scoring credit; they become a star only by
      clearing the bar. Let them go (free): influence is lost, no goodwill cost. A retirement is
      never a drop.
    - Keeping a star (choose pain): when a backed star would move, a decision arrives. Keep them
      for flagship league cash (scaled by tier), which can push a weak league toward Struggling,
      or let them move for free: backing follows the person and keeps its influence, and the old
      club loses the strength. Unbacked stars move without asking.
    - No selling in Phase 1: a move within the league brings no money and moves abroad need
      foreign players. Letting a star move is how the player parts with one.
    - Backed stars stay backed when the seat moves (choose pain): they keep the slot while their
      effects pause, and freeing the slot is an ordinary drop.
  - *Stars on cards (decided 2026-10-03).* Every card is built from recorded facts.
    - The breakout moment: when a star is made, a moment always appears, takes no moment slot,
      carries PP by league tier (config) and quotes the recorded season. The sport's first-ever
      star is also a permanent landmark.
    - Succession, keep-or-let-move and the drop pressure card arrive when their fact happens.
      They are not season stories (the one-story limit does not apply) but count against the
      decision cap and are offered after the season cards. Unanswered, they resolve to the free
      default (let them go, let them move) and the star's influence is lost (choose pain).
    - Star moments use normal moment slots: a star's final season announced, a star retiring
      (also a landmark), an unbacked star moving clubs, and career records such as becoming the
      league's all-time top scorer, checked against retained records.
    - Season cards name the champion's leading player and the season's top scorer where the
      record supports it. No new story types in Phase 1; a "farewell title" story can follow
      playtest.
    - The succession card names its mentoring candidate: last season's top-scoring leading
      player who is not a star and is under a config age. With no candidate, mentoring is not
      offered. No picker screen.
    - Star injuries (a GDD negative event) are deferred to the parking lot: they need the match
      engine to handle missed matches.
    - Bots answer every star card and back stars through the same actions as the player. Backed
      stars feed spread, so the win contest is remeasured once.
  - *What is saved (decided 2026-10-03).* Each player keeps identity (name, birthplace, club,
    birth season), hidden peak and current skill, star-since season, the final-season flag and
    backing (season backed, influence), plus one permanent career line per season: club, matches,
    scores, playoff scores, final scores. Season summaries add the top scorer and any new star.
    Retired players and their careers are permanent. Who scored in each match is disposable:
    only season tallies are kept. Older saves gain fresh leading players at active clubs (spread
    ages, no stars, no invented careers; dormant clubs get theirs when they return), and the
    scoring-frequency match chances start with the next season, so no season mixes two rules.
  - *What the screen shows (decided 2026-10-03).* The flagship screen gains a Stars panel above
    the table (name, club, age, birthplace, this season's tally, career totals, star since, a
    final-season tag) with the backing slots: back and drop in the window only, through a review
    step that shows the PP price or the drop's cost. Each club row adds its leading player and
    their season tally. Skill is never shown, as a number or a word; influence is shown as a bar,
    since it is the player's own investment. No new map layer: backed stars act through the
    media reach channel, and the flagship country's tooltip names them. Skill and a star's
    strength bonus never enter the turn snapshot; the sim prices backing and judges legality.

**Venues & youth programs:** Each league has a venue capacity level (1–5) and a youth program level
(1–5) — no individual stadiums or academies.
- *Venues:* bought with cash in the offseason; take multiple turns to build; raise the gate
  revenue cap, add hardcore conversion, add upkeep.
- *Youth programs:* bought with cash; upkeep; accelerate hardcore conversion and improve homegrown
  player quality (stronger national teams).
- Simple version in Phase 1; Phase 2 adds depth (e.g., a named stadium for the flagship league).
- **Parked items, topic 3: youth programs (decided 2026-11-01, v1.40).** Every number is config
  (`youth`).
  - *Where:* the seat's league and leagues in focus countries, the places the player personally
    operates (at most about six).
  - *Two effects:* a small hardcore conversion boost in that country, and better homegrown
    players.
  - *Quality pays off in generations (choose pain):* a level raises the skill drawn for players
    who come through after it opens, never players already playing: standouts drawn in that
    country, and the flagship's young replacements born there. National teams, the talent pull
    and the Hall of Fame feel it years later.
  - *Buying and keeping:* a level is bought with league cash in the offseason and opens after a
    season. Upkeep is paid from league cash every quarter. When focus leaves the country the
    program stays and its upkeep runs, but it cannot be upgraded; a league that cannot pay the
    upkeep loses a level a year. Rivals' youth programs (a countermove) are unrelated.
  - *Build decisions (decided 2026-11-22, v1.42):*
    1. *Sizes (starting numbers, tuned by measurement):* levels 0–5, one build at a time, each
       opening one season after it is bought. A league tier caps the level (choose pain):
       Amateur 0, Semi-Pro 2, Professional 4, Elite 5. Hardcore conversion in the country
       × (1 + 0.02 × level, built as 0.01); `skillLift` +2 peak skill a level. Level L costs [2, 3, 5, 8, 12]
       quarters of the league's own running cost; upkeep is 2.5% of the running cost per level
       each quarter.
    2. *Losing a level:* checked when the offseason closes. A league whose cash is below a year
       of its youth upkeep loses its top level (a build under way is cancelled first, no
       refund); at most one a year. Upkeep is always charged, so the shortfall shows in health
       first. A lost level lowers later draws only. A league that drops a tier (the seat
       leaving) loses the levels above the new cap when the offseason closes.
    3. *Community drive:* granting still costs the card's PP. Where the league can build, it
       starts the next youth level free of league cash in place of the year of faster
       conversion; at the cap or with a build under way, the year of conversion stays.
    4. *Bots:* only the builder buys, at the seat and in focus leagues, when league cash is at
       least two reserves plus the price; at the seat venues come first. Cheap tickets read
       the cash left after.
    5. *Screen:* one Youth card on the offseason screen lists every eligible league (seat, focus
       countries, then programs kept after focus left, read-only) with level, build, upkeep,
       next price and blocker, and a review step. The country card has one line. No league
       card line.
    - *Built (2026-11-22, step 1):* measured, +2% conversion a level moved the #1 contest from
      19 to 23 of 35 (fans won near #1 feed the rivals' defense), so the boost is +1% a level
      (21 of 35). *Step 2, homegrown quality (2026-11-22):* standouts drawn there and the
      flagship's young replacements born there add +2 peak skill a level open at the draw.
      Measured over 200 turns: their named players peak at 59.8 against 56.5, but the bot's
      programs sit mostly in small focus markets, so their national teams still rank low.
- **Parked items, topic 4: flagship ticket pricing (decided 2026-11-01, v1.40).** Every number
  is config (`flagship.tickets`).
  - *Three stances at the seat only* (venues exist only there): cheap, standard (the default) and
    premium.
  - *What a stance changes:* gate per seated fan, and casual → hardcore conversion in the seat
    country. Cheap pays less gate and converts faster; premium pays more and converts slower.
    Capacity, attendance and record crowds are unchanged.
  - *Set in the offseason only,* for the whole season, with the rest of league business.
  - *Raising prices angers the faithful (choose pain):* each step up demotes a share of the seat's
    hardcore fans to casual once, in that offseason, heavier with the seat country's tradition
    weight. Lowering prices is free.
  - *Late cash:* cheap is how spare cash at the seat becomes fans; measure the #1 contest.
  - *Build decisions (decided 2026-11-21).* (1) Starting sizes: cheap gate ×0.75 and casual →
    hardcore conversion ×1.2; premium gate ×1.25 and conversion ×0.85; each step up turns 3% of
    the seat's hardcore fans casual × (1 + the tradition weight there); tuned only if the #1
    contest or the gate share leaves its band. (2) When the seat moves, the stance resets to
    standard (choose pain): premium at a new seat costs its fans the raise again; dropping to
    standard on a move is free. (3) Bots: the builder goes cheap while the seat league holds more
    than twice its reserve, standard otherwise; other bots stay standard. Built 2026-11-21 (tech
    plan 2.29): the builder goes back to standard only below one reserve, since every raise costs
    fans; the #1 contest and the gate share held.
- **Venues, first build (decided 2026-10-07, v1.30).** Every number is config.
  - *Scope:* the flagship only; other leagues stay on the Phase 0 model. Youth programs are parked
    (their payoff, stronger national teams, waits for the World Championship). Designed in v1.40,
    below.
  - *A hard gate cap (choose pain):* gate is paid only on hardcore fans up to the venue's
    capacity. Capacity at levels 1–5 is a share of the country's population, keyed roughly to the
    promotion thresholds, so level 1 bites around Semi-Pro and a growing flagship stalls on gate
    until it builds.
  - *Promotion needs the venue (decided 2026-10-07, after measurement):* at the seat, promotion
    to Semi-Pro, Professional and Elite needs venue level 1, 2 and 3 (config), a blocker beside
    hardcore and reserve. Without it a careless promotion outran capacity and folded the anchor
    (the naive bot from Austria: 6 of 8 seeds; with the gate 0 of 8, pacing unchanged). The
    promotion review also shows the new tier's costs against revenue at today's capacity.
  - *Building:* bought with cash in the offseason, one level at a time; a level's price is quarters
    of the running cost of the tier it serves (or the league's own, if higher: found in play, a
    small league built big venues for almost nothing), rising with the level, and it takes several
    seasons to build.
    The old capacity keeps working while it builds. Upkeep joins the running cost when a level
    opens.
  - *Fans:* each level adds a modest boost to casual → hardcore conversion in the seat country; the
    boost fades while hardcore fans overflow capacity (no seat, no habit).
  - *Culture:* record crowds are fame facts: a season that sets a new league attendance record
    credits the champion's ground (European) or the final's host (American). Building past level 3
    modernizes the grounds and mildly offends famous-venue traditions.
  - *The seat:* each country's venue level stays with its league. A new seat starts at level 1
    (moving abroad means building again); the old seat keeps its level for a return.
- **Payroll, first build (decided 2026-10-07, v1.30).** Every number is config.
  - *A split, not a new cost:* the flagship's running cost becomes operations plus payroll, with
    the same total for a league without stars. Other leagues keep the single running cost.
  - *Stars draw wages:* each star playing in the flagship adds a wage of quarters of the league's
    running cost a season; ordinary leading players stay in the baseline. Club strength never
    enters payroll.
  - *Careers (choose pain):* a star's wage rises with every season as a star, and a backed star's
    with influence; it ends at retirement or a move.
  - *No menu:* payroll is pressure. Letting a star move when a star card offers it saves the
    wage, against the sponsor star clause and the broadcast.
  - *Shown:* the finances split operations and payroll; the Stars panel shows each star's wage,
    from star status, seasons as a star, influence and league tier, never skill.

**Config rule:** Every tunable number — conversion rates, weights, costs, curves, thresholds, turn
lengths — lives in config files. No balance values in code.

**Rules Evolution:**
- **When:** rule changes cost PP and happen only in the offseason, at most one per year
  (config). Costs scale with PP tier.
- **Purist backlash scales with size and tradition.** Backlash grows with the global hardcore base
  and with how long the rule has stood. Early inventor-era tinkering is nearly free; changing a
  decades-old rule at tier 5 is a major, risky event. Rule changes feed anchor resentment.
- **Rules are global.** One sport, one rulebook. Genome affinity makes the same change help some
  markets and hurt others, so the player weighs the whole map. No regional variants.
- **Proposals come from the player and the world.** The player can change any rule trait in the
  window. Broadcasters, sponsors, and league directors also propose changes via decision cards
  (accepted proposals count toward the yearly limit). Rival rule copying keeps it two-sided.
- **First build (decided 2026-10-04, v1.20).** The player's own amendments end to end: the
  seasonal-window action with a review step, the PP price, purist backlash, dated amendments in
  the Rulebook, and bots that amend. Proposals from broadcasters, sponsors and league directors
  arrive with the deals build, since those are the proposers.
- **Proposals, decided 2026-11-01 (v1.40).** At most one proposal card a year, in the offseason,
  from a league director (an amendment that suits their country's fit) or a flagship deal partner
  (one that suits its market or product). Accepting skips the PP price but counts toward the yearly
  amendment limit, and purist backlash applies as for the player's own. Declining a partner's
  proposal counts as a clause miss on that deal (choose pain); declining a director's costs
  nothing. Rival rule copying stays as designed.
  - *Proposals revised (decided 2026-11-21, v1.41).* Rule proposals come from flagship deal
    partners only (a TV partner wants shorter matches, a sponsor more scoring), never from
    directors. At most one in `proposals.everySeasons` seasons (about 8) across all partners,
    one step on one rule trait, and never a trait amended within that window. Accepting and
    declining work as decided in v1.40.
  - *One amendment changes one rule trait* to any of its options. Its size is the jump: one step
    along contact, team size, match length, scoring or complexity counts 1, two steps count 2,
    and changing the play structure always counts 2.
  - *Timing:* fans and spread feel the new rule from the next quarter; the flagship plays it from
    its next season (as with the scoring rule); the backlash lands at once. At most one amendment
    per in-game year.
  - *Price:* a base PP price × the peak tier's cost multiplier × the jump, with no upkeep.
  - *Purist backlash (choose pain):* in every country a share of the player's hardcore fans turn
    casual. The share grows with the rule's age (how long that trait has stood, capped) and the
    jump; it is heavier in the anchor (standing in for anchor resentment until that is built) and
    in countries where the old option suited fans better than the new one. Early tinkering is
    nearly free; amending a rule that has stood for decades is a real loss. Traditions feed
    backlash (v1.22, Culture: offended traditions multiply it).
  - *Before deciding* the player sees the price, how many hardcore fans would turn casual, and
    +/− fit hints for the anchor and the five biggest markets only; where else the change helps is
    discovered on the map.
  - *The Rulebook* lists every amendment with its date ("Match length: standard to short, amended
    2031, over purist objection"), and its prose always describes the current rules.
  - *Built 2026-10-04:* 100 PP × tier multiplier × jump; backlash 3% per jump at full age (40
    years), anchor × 2, fit weight 2, capped at 25%. A better-fitting rulebook lets the leader pull
    clear, so the world championships were strengthened one step to keep the #1 contest at about
    half (34 of 68).
  - *Purists remember the founding rules (decided 2026-10-04, v1.21).* Measured: with amendments
    every sport adapted toward the population giants' tastes and contrasting sports came to share
    their top markets (differentiation 1 of 6 pairs, against 5 of 6 without). Backlash now also
    grows with how far a trait drifts from its founding rule (× 1 + drift weight × steps), and a
    move back toward it costs less; a hard bound on drift was tried and dropped (it did not stop
    the convergence). Convergence toward the giants is accepted as natural; big markets behave
    differently instead (Country attributes: Big and rich markets).

**History & Records:** Stories and retrospectives may only claim what the simulation retained.

- **Permanent layer:** landmark events (firsts; league formation, folding, promotion, step-down;
  PP tier changes; rule changes with dates; rivals reaching Entrenched; founding-family
  generational handoffs); per-league season summaries (champion, final standings, award winners
  once awards exist); career totals for every named player; all-time records.
- **Disposable layer:** individual match results and quarter-level detail, pruned after each
  season.
- **Yearly world snapshot:** fan buckets for every country × sport, recorded each in-game year.
  Powers provable headlines ("overtook cricket in India in 2071"), retrospective charts, and a
  heatmap timelapse (a 9x16 key-moment candidate).
- **Headlines reference records.** Every Moment references the records it describes. Superlatives
  ("record," "first since") must be checked against retained records; content validation rejects
  templates that claim without checking.
- **Save size:** no cap on the permanent layer; benchmark a simulated 120-year save (file size,
  load time) early in Phase 0.
- **Almanac:** history data is recorded from Phase 0; a browsable Almanac screen ships later
  alongside the Hall of Fame (Phase 2).

**Fans → business:** Hardcore fans drive attendance and stable cash; casual fans drive TV and
sponsor reach. Attendance does not create fans — it accelerates casual → hardcore conversion. This
is how popularity reaches the business layer without Cash feeding PP.

**Dual currency:**
- **Popularity Points (PP):** Global currency. Governs the sport itself — traits, rules, growth
  nodes. Since v1.44 it only feeds the growth tracks; every other price is money.
- **Cash:** Per-country currency. Governs league business — teams, venues, sponsors. Managed
  independently per country's top-flight league (not pooled globally).

**Currency relationship:** One-directional. Higher PP tier unlocks better Cash opportunities
(sponsors take a maturing sport seriously), and (before v1.44) PP could fund emergency league bailouts; since v1.44 the federation fund pays them. Cash never
produces PP; it can only build fans locally through venues and youth programs.

**Cash sources:** Gate revenue (attendance × venue size), TV deals, sponsorships.

**Business Layer (per country league):** the full layer below runs at the flagship, where the
player is commissioner (v1.11). Other leagues keep the Phase 0 subset (one combined revenue line);
they never gain individual deals (decided 2026-11-01, v1.40).
- **Revenue:** *gate* = hardcore fans × country wealth, capped by venue capacity; *TV* = casual
  reach × media market size; *sponsors* = total reach × wealth. PP tier caps the size of TV and
  sponsor deals on offer.
- **Costs:** payroll (from contracts; scales with player quality and league tier), operations
  (base cost by league tier), venue upkeep, league director salary (Phase 1; none at the flagship).
- **Deals:** TV and sponsor deals are multi-year contracts offered in the offseason — length,
  annual value, and sometimes a demand (rule-change proposal, exclusivity, "stay Professional or
  above"). Untouched offers lapse when the offseason closes. Long deals trade security
  for locked terms.
- **Flagship deals (decided 2026-10-05, v1.28).** Every number is config.
  - *Scope:* the flagship only. Other leagues keep the Phase 0 combined revenue line.
  - *What a deal pays against (choose pain):* without deals the flagship keeps only a share of
    today's media line (e.g. 40%). A deal pays a fixed annual value, set at signing from the market
    then (TV: casual fans × media market; sponsor: all fans × wealth) and capped by PP tier. Fixed
    both ways: it pays if fans fall and misses growth if they rise.
  - *Slots:* one TV deal; sponsor slots growing with the league tier (e.g. Amateur 1, Semi-Pro 1,
    Professional 2, Elite 3), the first being the main sponsor, where the homegrown gear brand is
    an option; and a naming-rights slot for each eligible ground (the founding ground or a famous
    one), the betrayal tradition stickiness expects.
  - *Offers:* only in the offseason, on its screen. Each open slot gets 2–3 offers drawn on the
    flagship's own random stream, so the world's sequence never depends on deals. A slot may stay
    empty (the reduced baseline).
  - *Length and renewal:* 1–5 seasons with the value locked for the term. At expiry the current
    partner offers a renewal at today's market value with a loyalty edge, beside fresh offers. No
    early exit: a deal ends early only by breaking its demand, at a penalty.
  - *Demands (first build):* a *rule change* (a broadcaster wants shorter matches, a sponsor more
    scoring; this is how broadcasters' and sponsors' rule proposals arrive), a *tier floor* ("stay
    Professional or above"), a *seat lock* (the league stays in this country) and *TV exclusivity*
    (pay-TV: pays more, but the broadcast's lift is cut while it runs).
  - *Demands never block (choose pain).* Doing the thing breaks the deal. A rule demand is met by
    amending that rule before the deal's second offseason closes. A forced breach counts too: an
    unavoidable step-down, or a seat sent home when a flagship folds.
  - *A breach costs:* the deal ends and its remaining value is lost, a cash penalty of about one
    season's value, and the partner makes no offers for a few seasons.
  - *Demands pay:* each demand raises an offer (e.g. +30–60%). Demand-free offers are smaller; the
    homegrown gear brand is always demand-free and smallest, with a bigger loyalty edge at renewal.
  - *Naming rights betray:* signing them on a famous ground wears down that ground's tradition and
    turns hardcore fans casual in the seat country (by tradition weight and ethos, as a trophy
    rename does), and cuts its pilgrimage while the name stands; on the founding ground it offends
    the club rite. Rule demands need nothing new: amendments already offend traditions.
  - *Rivals:* signed deals keep paying through countermoves (locked terms are the security). In
    the seat country a rival sponsor lockout makes new sponsor offers fewer and smaller and blocks
    sponsor renewals while it runs; a rival broadcast deal leaves no TV offers at all (choose pain).
  - *The TV fork shapes TV offers:* Pay-TV Exclusivity owners get bigger TV offers, more often
    exclusive; Free-to-Air owners get smaller ones and never exclusivity. The nodes keep their
    effects.
  - *No new cash spend yet.* Cash feeds health, promotion, keeping stars and breach penalties;
    venues and youth programs come later (parked). Guard: a full slate of ordinary offers is worth
    about 100–120% of today's media line, so going without hurts and signing everything does not
    make the flagship unsinkable.
  - *Rule demands* come from the partner's kind and move a rule one step (e.g. TV: shorter
    matches, more scoring, fewer stoppages; sponsors: less contact, simpler rules; lists in
    config), never toward the rule already in place. The Rulebook marks a demanded rule "due by
    season N".
  - *Rule demands are rare, never required.* Every open slot, TV included, always has at least
    one offer without a rule demand. At most one offer with a rule demand per offseason across
    all slots, none while a signed deal's rule demand is still due, and only a modest chance of
    one in any offseason (config). A deal never needs a rule change to be had. A rule demand comes
    only on a deal still running at its deadline (found in play, 2026-10-06: a one-season deal
    would have paid the premium for a demand that could never break).
  - *Bots* take the highest-value offer per slot, demands included, and play on as usual; the
    runner reports deals signed, demands met and breaches by kind.
  - *Clauses: partners want the product (decided 2026-10-06, v1.29).* Built and measured, rule
    demands were a bust: rare, a request to change the sport for money, and in play either free
    money or a trap (bots broke 97% of them). They stay, at half the chance. Partners now mostly
    want what they bought, through clauses tied to systems already built:
    - *Competitive balance (TV):* no runaway or foregone-league season (the broadcast's season
      interest). The club-rating season cards, the one lever on balance, now matter for money.
    - *A star (sponsors):* a star playing at the seat, backed or not.
    - *Fans (any partner):* the seat country's fans at a season's end no fewer than at the
      previous season's end (at signing for the first), within a small tolerance (e.g. 0.5%): a
      meaningful drop misses, not a wobble (revised after measuring: with none it was met only
      60% of seasons and 39% of its partners walked; 2% made it free).
    - *Soft, because dice decide them:* each clause is judged at every season's end the deal pays.
      Met: a small bonus that season and a larger renewal edge. Missed: nothing. Two misses in a
      row and the partner walks: the rest of the deal is lost, with no cash penalty and no
      shunning. Still pain, not a cliff.
    - *Like other demands:* a chance per offer and a premium; one demand or clause per offer; a
      slot always keeps an offer without one. Every number is config. A clause comes only on a
      deal long enough for a walk to cost something (found in play, 2026-10-06: one-season clause
      deals paid the premium for almost no risk).
  - *On screen:* a Deals section on the offseason screen (each slot's signed deal with value,
    seasons left and demand with its due season; 2–3 offer cards per open slot with value, length,
    the demand in plain words and a betrayal warning on naming rights). Signing confirms only for
    a demand or a betrayal; unsigned offers lapse when the offseason closes. A read-only Deals card
    on the Flagship tab.
  - *News:* a breach is a big moment (a back page) with its cost; a rule demand due this offseason
    is flagged on the offseason screen; a renewal from the current partner is marked; a deal ending
    at term is a minor toast.
  - *Partners* have invented names from pools (never real brands or broadcasters) and a kind
    (broadcaster, or a sponsor by sector); the gear brand is named from the sport's identity.
  - *Saves:* format 20 adds the flagship's deals (signed, on the table, partners who shun you).
    A format 19 save migrates with none; the reduced baseline starts at its next offseason, when
    the first offers arrive.
  - *Guard:* a full slate of ordinary offers is worth 100–120% of the media line it replaces, by
    league tier; pacing passes and the #1 contest stays about half; the flagship's Near-Collapse
    rate is reported against the build before deals; deal share of flagship revenue and breach
    rates are reported only.
- **Cash can build fans locally and indirectly.** Cash funds venues and youth programs that
  accelerate casual → hardcore conversion in that country. Cash never produces PP directly.
- **No transfers between countries** (revised v1.44: bailouts are paid from the federation fund). A league in trouble can receive an **emergency bailout paid
  in PP** — expensive, with a cooldown (PP → Cash is the permitted direction).
- **League health** is evaluated each turn from cash runway (turns of losses reserves can cover),
  cash flow trend, and the country's hardcore fan trend; it moves at most one step per turn.
- **Phase 0 subset:** gate revenue plus one combined "media & sponsor" revenue line; running cost =
  league tier × country wealth, with a minimum per league tier so a tiny country's professional
  league cannot run for almost nothing (decided 2026-09-13); League Health Ladder, league
  promotion, and PP bailout included.
  No individual deals, payroll detail, or venues.

**Global PP Tier Track:** 5 qualitative tiers, from minor sport to global phenomenon. Crossing a
tier unlocks new growth nodes/abilities but raises expectations and requirements — the "growing
pains" tension mechanic. This is independent of rival-sport pressure; the sport's own growth is
inherently destabilizing if you're not ready for it.

| Tier | Name | Tier-up requires (Fandom Score threshold, plus) | Turn length | Focus slots | Nodes unlocked |
|---|---|---|---|---|---|
| 1 | Backyard Game | — (start) | Quarter | 1 | Grassroots |
| 2 | Local Curiosity | Anchor league reaches semi-pro | Quarter | 2 | + Media |
| 3 | National Pastime | X% hardcore in anchor country | Half-year | 3 | + Infrastructure |
| 4 | International Sport | Pro leagues on N continents | Half-year | 4 | + Culture |
| 5 | Global Religion | Top-3 global Fandom Score | Year | 5–6 | + Global |

- Cost multiplier and negative event rate rise with each tier. All thresholds and values in config.
- **Tier-ups are automatic and cannot be delayed.** They are telegraphed a few turns ahead
  ("Approaching National Pastime"). Growing pains arrive whether or not the player is ready —
  failing to prepare is a legitimate way to struggle; holding a tier to dodge problems is not
  allowed.
- **Demotion is a penalty for severe, sustained failure — never flutter.**
  - *Judged on the tier's breadth condition*, not just the score (e.g., a National Pastime whose
    anchor hardcore share falls to half its target).
  - *Wide gap:* at risk only when below a demotion line well under the promotion condition
    (e.g., 50%, config).
  - *Sustained:* must stay below the line for N consecutive turns (e.g., 4, config). A "Tier at
    risk" warning with a countdown appears the first turn below the line.
  - *Cooldown:* no promotion or demotion for M turns after any tier change.
  - *Consequences:* lose a focus slot (the player chooses which market to drop); turn length
    reverts to the lower tier's; purchased nodes are kept, but no new nodes can be bought from a
    category the lower tier does not unlock; cost multipliers stay at the higher level until
    re-promotion. Demotion surfaces as a major Moment.

**League Health Ladder (per country):** Healthy → Struggling → Near-Collapse → Collapsed. Demotion
is driven by negative cash flow and falling local popularity. Local and largely reversible — except
in the anchor country, where full collapse ends the game.

**Late-Game Pressure:** Prevents a mature anchor from becoming unloseable and a lead from
snowballing. Works alongside tier-scaled costs, tier-scaled negative events, and the win hold.

- **Anchor resentment.** As the sport globalizes, anchor-country purists feel abandoned. Driven by
  time since the anchor last held a focus slot and by the number of TV/casual-friendly rule
  changes. Expressed as hardcore demotion and league health drag at home.
  - *Parked items, topic 8 (decided 2026-11-01, v1.40; built 2026-11-22, tech plan 2.32).*
    Every number is config (`anchorResentment`).
    - *A stored value* from 0 to 1 in the game state, shown on the anchor's country card with
      the reasons, so the player sees it coming.
    - *What raises it:* each quarter the anchor holds no focus slot (after a grace period), each
      casual-friendly amendment (shorter matches, more scoring, less complexity), and each
      quarter the seat is away from the anchor. It grows only once the sport has a league abroad.
    - *What lowers it:* decay while the anchor holds a focus slot, faster while the seat is home;
      a purist-friendly amendment lowers it a step.
    - *What it does:* a quarterly hardcore demotion at home scaled by resentment, and a drag on
      the anchor league's health that can walk it down the ladder; before the win that can end
      the campaign (choose pain).
    - *The stand-ins go:* the anchor's fixed ×2 rule backlash and its larger seat-leaving share
      scale with resentment instead, so a well-tended home forgives more.
- **Generational turnover.** A small annual share of hardcore fans ages out everywhere (low rate,
  config). Mature markets must keep converting new fans; no base lasts forever without upkeep.
  Rules (decided 2026-09-13): aging fans demote to casual about the same sport (hardcore loss is
  demotion, never a skip to uninterested). Turnover applies to the player's sport and every rival.
  The "other sports" bucket is exempt: it is a fixed backdrop that never recruits. Rivals recruit
  replacements for their aging fans from their own casual fans, so an incumbent holds its ground
  unless the player actually wins fans from it; the player gets no replacement. A tiny floor share
  per country keeps a sport from vanishing through aging alone.
- **Professionalization raises running costs.** Higher league tiers cost more to run, so a pro
  league whose fans slip descends the League Health Ladder faster than an amateur one. Moving up a
  tier is both progress and exposure.
- **Rivals defend hardest near the top.** Rival defensive intensity peaks as the player approaches
  global #1 — defending their global position, not hunting the player — making the win hold a real
  contest. Details under rival AI.
  - *How (built 2026-09-19):* intensity peaks a little past #1, so a narrow lead draws the hardest
    defense and the player must pull clear to hold it. Near the top a rival stays escalated wherever
    the player holds ground in its territory, not only where the player is gaining, and may buy more
    countermoves per quarter. Youth programs push a rival above its home level while they run, and
    that ground ages away afterwards; a media blitz is a surge that fades. A rival saves up for the
    countermove it wants most rather than spending on a lesser one.
  - *Target:* about half the campaigns that take #1 lose it at least once before winning (measured
    40–46% on typical anchors, builder bot, 2026-09-19; 43% on the final content).

**Rival AI:** Rivals defend; they don't hunt.

- **Lineup:** real-world existing sports rather than fictional incumbents. The campaign starts in
  the present day, on the current world map with current population data.
  - **Modeled rivals:** soccer, cricket, basketball, American football, baseball, ice hockey,
    rugby, and a combined combat sports bucket.
  - **"Other sports" bucket:** holds each country's remaining hardcore share. It can lose fans to
    the player (slowly, through demotion; see Fan Model) but never defends.
  - **Phase 0:** soccer (global giant) and cricket (regional stronghold).
  - Each rival has its own genome (driving the similarity rule), home regions, and fan buckets in
    every country.
  - **The remaining rivals (design session 2026-12-04, v1.45).** Rivals compete as they do today;
    rival-to-rival competition is a later design session.
    - *Topic 1, arrival (decided 2026-12-04).* All six are researched and built together, then
      measured in a sweep: one pacing run per added sport, in the order basketball, American
      football, baseball, ice hockey, rugby, combat sports, with no retuning between, then one
      retune on the full eight. The sweep switches rivals off with a runner-only option
      (`--rivals`): a left-out rival's hardcore fans return to "other sports" and its casual
      fans vanish; the game always plays all eight. One save format bump for the whole build, no
      migration. Retuning waits for the last step unless a step breaks something outright (a
      rival eliminated, #1 out of reach), which gets a minimal fix at once, reported.
    - *Topic 2, fan data (decided 2026-12-04).* Every number is config or content.
      - *What each sport is:* one sport, formalized around its primary version: rugby union,
        American football, baseball, basketball, ice hockey. The genome and the names follow
        that version; there are no separate rulesets for its variants. Fans of the variants
        (rugby league, Canadian football, softball, 3x3) count toward it in the fan data. Field
        hockey stays in "other sports". Combat sports is a bucket: boxing, MMA, amateur and folk
        wrestling and the martial arts (judo, taekwondo, sumo, muay thai, karate); professional
        wrestling stays out.
      - *Sources, in order:* published sports-interest surveys (`survey-interest`, read as for
        soccer and cricket); then a proxy estimate naming its signal (`proxy: league attendance
        per head`, `proxy: registered players`, viewership, national-team standing), turned
        into a figure by the ratio seen in surveyed markets; then a copy of a similar neighbor
        (`modeled on X`) as the last resort.
      - *Coverage:* a sport is listed in a market only where its casual share is at least a
        config floor (1% of population); below it the market has none of it.
      - *Tagging:* every listed figure has its `startingRivalFans.<sport>` entry in
        `sources.yaml`; content validation also rejects an estimate whose note names neither an
        existing market nor a `proxy:` signal.
      - *Spot checks, about ten a sport* (before any balance run uses the data): basketball US,
        China, Philippines, Lithuania, Serbia, Spain, Greece, Turkey, Argentina, Australia;
        American football US, Canada, Mexico, Germany, England, Austria, Brazil, Japan,
        Australia, China; baseball US, Japan, South Korea, Chinese Taipei, Dominican Republic,
        Cuba, Venezuela, Puerto Rico, Mexico, Nicaragua; ice hockey Canada, US, Russia, Finland,
        Sweden, Czechia, Slovakia, Switzerland, Latvia, Germany; rugby New Zealand, South Africa,
        Wales, Ireland, England, France, Fiji, Samoa, Papua New Guinea, Australia; combat sports
        US, Mexico, Brazil, Philippines, Thailand, Russia, Kazakhstan, Mongolia, Japan, England.
        Each check includes the market's "other sports" share after the subtraction.
      - *Review:* `docs/data/rival-fans-review.md`, one table per sport (casual, hardcore,
        source or proxy, a one-line reason), flagging any market within 0.05 of
        `worldChecks.maxSportCulture`. The developer approves it before balance runs. Compiled
        by an AI research session with web search, as the soccer and cricket data was.
    - *Topic 3, traits (decided 2026-12-04).* The rival genomes (`content/sports.yaml`):

| Axis | Basketball | American football | Baseball | Ice hockey | Rugby | Combat sports |
|---|---|---|---|---|---|---|
| Surface | Indoor court | Grass field | Grass field | Ice | Grass field | Indoor court |
| Equipment | Ball only | Protective gear | Ball + stick or bat | Ball + stick or bat | Ball only | Protective gear |
| Physical profile | Speed | Strength | Precision | Speed | Strength | Strength |
| Field footprint | Small | Large | Large | Medium | Large | Small |
| Contact | Incidental | Full | None | Full | Full | Full |
| Team size | Small | Large | Medium | Medium | Large | Small |
| Match length | Standard | Standard | Standard | Standard | Standard | Short |
| Scoring frequency | High | Medium | Low | Low | Medium | Low |
| Rules complexity | Moderate | Intricate | Intricate | Moderate | Intricate | Simple |
| Play structure | Stop-start | Stop-start | Innings | Continuous | Continuous | Stop-start |

      Scoring follows the realistic totals (about 1.5 / 20 / 90 a side): baseball's runs and
      hockey's goals are low. Combat sports' one-on-one is the nearest team size, small. At
      today's axis weights the kin pairs read as kin (baseball–cricket 0.78, American
      football–rugby 0.72, rugby–soccer 0.63) and the odd pairs far apart (basketball–cricket
      0.07). Similarity still reads only against each country's dominant rival, so the build's
      real effect is new dominant rivals in some markets (likely the US, Canada, Japan, the
      Philippines, Lithuania, New Zealand, the Pacific islands, the Caribbean's baseball
      markets): intended. Rule copying applies to all six. Combat sports, a bucket, carries one
      genome, the boxing and MMA shape; whether it counts for similarity at all is topic 5.
    - *Topic 4, world championships (decided 2026-12-04).* Every date and size is config
      (`rivalAI.tournaments`); names follow the naming boundary ("the basketball world
      championship") in `names.yaml`.
      - *Cycles, every four years:* basketball from 2027, quarter 3 (its World Cup, late August to
        mid-September); baseball from 2026, quarter 1 (its classic, March 2026, next March 2030);
        ice hockey from 2026, quarter 1 (the Olympic tournament, its best-on-best, not the annual
        worlds); rugby from 2027, quarter 4 (its World Cup in Australia; exact start checked in
        the data step). Baseball's and ice hockey's 2026 editions are under way at the start.
      - *None for American football or combat sports:* neither has a real global pinnacle (a
        domestic final; a bucket whose big fights run all year), and inventing one would invent
        a real-world fact. American football's annual title games are parked for the
        rival-to-rival session.
      - *Size by what the event means to the sport:* full size (soccer's and cricket's numbers)
        where the world championship is the sport's pinnacle (rugby); half size where a domestic
        league is (basketball, baseball, ice hockey).
      - *Cards:* full-size championships keep the big `rival-championship` card; half-size ones
        are a minor moment with no slot. Each is told in the player's biggest market where that
        sport has fans; with no such market there is no card (the lift still happens).
      - *The real calendar stands:* 2026 has soccer, baseball and ice hockey; 2027 cricket,
        basketball and rugby. The #1 contest swings in two-year waves; the final retune measures
        it.
    - *Topic 4b, turn length (decided 2026-12-04).* Every turn is one quarter, four turns a
      year, at every PP tier (`turnLengthQuarters: 1` throughout); tiers 3–5 no longer move to
      two-quarter turns. The longer campaign is a feature: a world of eight rivals makes more news,
      and quarter turns leave room for it and for later ideas. Numbers counted in turns that mean
      time (the win hold, card cooldowns, league timers, balance targets) are restated in quarters
      so they never depend on turn length again; the win hold keeps its length in years (15).
      `maxDecisions` stays per turn, so decisions a year double from tier 3: intended. The
      campaign budget is restated in years and hours per tier, turns following from them (see
      Campaign length).
    - *Topic 5, combat sports (decided 2026-12-04).* A full rival (choose pain): escalation,
      budget, countermoves, poaching and reclaim like any rival, its budget from its own world
      Fandom Score, so a wide, thin footprint buys a modest purse. Two differences: no rule
      copying (a bucket of several sports has no one rulebook; its genome stays fixed) and no
      world championship (topic 4). It counts for similarity with the genome of topic 3. It shows
      as one sport, "Combat sports", in the standings, the map's "#1 sport" view and the country
      card, and races for #1 like any rival. Its cards and countermoves speak as the bucket ("the
      fight promoters" where soccer is "the soccer establishment"), words in `names.yaml`.
    - *Topic 6, the "other sports" bucket (decided 2026-12-04).* Moving hardcore fans out of
      "other" into the new rivals turns fans that never defend into fans that do; total hardcore,
      the pool the player converts from, stays as it was wherever the old figure holds.
      - *Subtraction:* a market's "other" share becomes its old share less the six sports'
        hardcore there, never below its floor. Where the researched hardcore exceeds the old
        share, the research wins (the old share was a rough figure): the market's total hardcore
        rises, `worldChecks.maxSportCulture` still applies, and the review file flags it.
      - *What "other" still holds:* tennis, motorsport, volleyball, handball, cycling, golf, field
        hockey, and sports that rule their own corner. A floor per continent in `sports.yaml`
        (`residualFloorByContinent`, about half today's continental defaults), and a country
        floor where one of them clearly dominates (Australian rules in Australia, Gaelic games in
        Ireland, handball in Denmark, Iceland and the Faroe Islands, kabaddi in India), researched
        and sourced like any figure.
      - *Sources:* each recomputed share is tagged `estimate: "old share less the six modeled
        sports' hardcore"`; each floor names its sport and source.
      - *Casual fans are new:* "other" never held casual fans, so the six sports' casual fans are
        added, not moved (casual is non-exclusive). Rivals' world Fandom Scores rise; the
        player's target is still the best rival.
      - *No compensation:* the player's poaching now meets defending rivals where it met a
        passive bucket. The sweep (topic 1) measures the cost and topic 8 decides the retune.
    - *Topic 7, performance (decided 2026-12-04).* Measured with placeholder data (six sports in
      every market, builder bot, Portugal, 2 seeds): 2 rivals 5.6 s a 200-turn campaign; 8 rivals
      6.5 s (+15% a quarter); 8 rivals on quarter turns 10.6 s for 400 turns, about 26 ms a turn,
      the once-a-turn work (cards, culture, standouts, legacy, flagship business) now running every
      quarter. Nothing in the app; in balance work a full campaign is about 8–11 s. Accepted.
      - *Ceiling:* 4 s per 100 turns of a builder campaign on the development machine
        (`balanceTargets`), reported by the `benchmark` experiment and every run; a miss is
        reported, never a pass. Past it, the per-turn work is made cheaper before anything else.
      - *Parallel runner:* campaigns play on worker threads (seeded and independent, merged in a
        fixed order, so results are identical); tooling only, nothing in the sim. Built before
        the sweep.
      - *Experiments stop at the win where they can* (pacing uses `stopAtWin`, a turn cap
        about 340). The five-minute time box and the experiment defaults stay.
    - *Topic 8, balance (decided 2026-12-04).* Time is read in in-game years from now on.
      - *Judged after the retune* (bands in `balanceTargets`): the first win within ±20% of
        today's in-game years (about 67; later is fine inside the band, choose pain); #1 lost
        before the win in 35–65% of campaigns that reach it (about half); growth levels inside
        `levelsAt`; no rival eliminated, all eight; the collapse rate near today's, early
        collapses (`earlyCollapseTurn`, restated in quarters) very rare.
      - *Retune order:* the contest knobs first (`rivalAI.nearTop`: `maxIntensity`,
        `peakRatio`, `positionPressure`; the championship sizes); the pacing knobs (growth
        thresholds, the tier-3 conversion knob) only if the pacing bands miss; never a fix for
        one market.
      - *Combined defense accepted:* each rival keeps its own budget and near-top intensity, with
        no cap across rivals in one country; tuned through `nearTop`. A per-country cap becomes
        a decision only if the sweep shows countermoves piling up in single countries.
      - *Harder anchors:* the US, Canada, Japan, the Philippines and New Zealand lose most of
        their passive share to defending rivals. Hard, not hopeless: the `hard-anchor`
        experiment reports the builder from these five (2 seeds each), which must win at least
        once across them; a miss is reported, never fixed by softening those markets.
      - *Tier arrival judged:* from this build's last step `tierTurnsJudged` is on, judged in
        in-game years against the restated budget (topic 4b) at `pacingTolerance`, without
        waiting for rival-to-rival competition.
      - *Per-sport countermove character* (one shared preference list until then) is parked.
    - *Topic 9, the UI (decided 2026-12-04).*
      - *Colors and glyphs:* the player keeps its blue; the eight rivals get a categorical palette
        built and checked with the dataviz validator, similar colors only for sports that rarely
        neighbor each other (the US's and Canada's leaders must contrast). Color never carries
        meaning alone: each sport has a small glyph that shows what it is (a ball, a bat, a puck
        and stick, a glove; the player's is its emblem), drawn in the game's own SVG, in legends,
        tables, the card and the map; with the patterns toggle on, the "#1 sport" view hatches
        each sport too.
      - *The "#1 sport" view:* the legend lists only sports leading somewhere now, with how many
        countries each leads, most first; hovering a country names its leader.
      - *Standings:* the table lists every sport; the chart draws the player and the top three
        rivals in color and the rest as thin grey lines; a legend click shows or hides a sport.
        The retrospective's chart is the same.
      - *Escalation markers:* one per country, a thin ring at Defending and a thick one at
        Entrenched, with a small count when two or more rivals are escalated there.
      - *The country card:* every rival with fans there, by local Fandom Score: glyph and color,
        casual and hardcore share, escalation level, countermoves in effect; the top three and a
        "+N more" control; the dominant rival (similarity's) labeled.
      - *Flavor and text:* two to four invented flavor traditions per new sport in `names.yaml`;
        countermove and championship cards worded per sport through i18next; the smoke test
        screenshots the "#1 sport" view, the standings and a card with several rivals.
- **Starting fan data:** as realistic to the current world as possible, researched from public
  sources, with sources noted alongside the data. Method and rival genomes: see Real-world data
  under Progression & Economy.
- **Naming boundary:** real sport names are used. Real leagues, governing bodies, tournaments,
  teams, and players are not — they use generic or fictional names (e.g., "the soccer
  establishment"). **All real-world-facing names live in a single data file**, so players can mod
  names later without touching anything else.
- **Defense budget.** Each rival earns a defense budget from its own Fandom Score and cannot defend
  everywhere at once — the same attention scarcity the player faces. Pushing multiple fronts can
  overwhelm a rival; attacking its home region draws its full strength.
- **Escalation ladder** per rival, per country: Watching → Defending → Entrenched. Driven by the
  player's hardcore gains where that rival holds meaningful hardcore share (thresholds in config).
  All rivals defend harder globally as the player approaches #1. Pulling back lets a country slowly
  de-escalate.
- **Countermoves (closed list, each spends rival budget):** media blitz (rival casual conversion
  boost), youth programs (rival hardcore conversion boost), exclusive broadcast deal (blocks the
  player's media reach channel in that country for a period), sponsor lockout (worse cash offers
  for the player's league there), rule copying (rival adopts one of the player's popular traits,
  eroding similarity advantage), reclaim (near #1 only: the rival wins back a share of the
  player's hardcore fans each quarter while it runs). Every countermove surfaces as a Moment.
- **Reclaim (decided 2026-10-04, v1.17).** Bought only while the player is near global #1 (the
  near-top ramp), only where the rival is Entrenched, and only in countries where the rival was the
  incumbent at the start (its home hardcore share is meaningful), never where the player built
  from nothing. While it runs, a config share of the player's hardcore fans there switch to the
  rival each quarter. Ground won above home ages away after it ends, as with youth programs. Each
  reclaim is a landmark and arrives as a pressure moment ("Soccer wins back the terraces in
  Argentina"), so a lost lead has a visible cause. Countermove resistance in the growth tree
  shrinks it like any countermove.
- **World championships (decided 2026-10-04, v1.17).** Each modeled rival has a quadrennial world
  championship on its real cycle (soccer from 2026, cricket from 2027; dates and sizes in config).
  For a year the rival converts more casual and hardcore fans in every country and rebuilds above
  its home level; that ground ages away afterward, so the rival swings up and back every four
  years whatever the player does. Generic names (naming boundary: "the soccer world
  championship"), in the names file. Each one is a landmark and a moment card. Rival-to-rival
  competition is still later.
- **Visibility:** escalation level is shown on the map; rival budgets are hidden.
- **Rival vs. rival competition:** wanted later, not in Phase 0. Until then rivals only drift slowly
  and react to the player.
- **The rivals' end state (designer direction 2026-12-04, v1.46; not yet designed).** Today's
  rivals are a defense: they hold their real home levels, react to the player's gains with
  countermoves, and run no leagues. That is fine for now and is not the end state. Wanted, in
  this order (the designer's scope, 2026-12-04: these three, nothing beyond):
  1. *Rival-to-rival competition:* rivals take fans from each other, not only from the player
     (today poaching runs player ↔ rival only, and countermoves aim only at the player).
  2. *Sports grow in other countries:* every sport, rivals included, can spread into markets
     and grow past its starting level, so the world changes whether or not the player pushes.
  3. *Rival leagues:* each rival runs leagues in its countries by the simple model the
     player's non-flagship leagues use (tiers, cash, health), so a rival's league can rise,
     struggle or collapse where the player can see it.
  - *Ruled out (2026-12-04):* rival commissioners running their sport the way the human player
    does (a flagship and its seasons, stars, deals, the growth tree, culture, the agreement,
    directors, the Hall). It would make every player-only system one per sport, a rewrite of
    the core state, and rivals start a century old where every such rule is tuned for a sport
    that starts from nothing. The commissioner's seat stays the player's alone.
  - *Why it was not done first (v1.7):* untuned drift let soccer grow about 45% and cricket
    double over a campaign, spreading cricket to about 7% hardcore in China and Germany, and no
    campaign could reach #1. The real 2026 data is not a resting point of the fan model, so any
    growth model must start from the real world and keep it plausible.
  - *Playtest evidence (bumblewin209, 2026-12-04):* the world stood still for about 20 years
    until the player arrived (soccer 1,708M, cricket 917M, basketball 493M world score), and
    after #1 was taken it was never lost: the lead over soccer grew from 2.5% to 8.8% over the
    hold. Rivals rose above home only in the few big markets where countermoves were renewed
    back to back (basketball in China, 415M to 862M casual).
  - *Staging (proposed, to be decided in design sessions):* each stage is a build plan entry
    of its own, measured before the next begins. (a) Rival-to-rival pulls and countermoves, and
    the per-sport countermove character parked from v1.45 (topic 8). (b) One fan model for every
    sport: rivals spread and grow by the player's genome, affinity and spread rules, calibrated
    so the 2026 world is close to a resting point and drift stays inside set bands. (a) and (b)
    are designed together in one session, with the hold contest (rivals that grow on their own
    are the natural answer to a #1 that is never lost). (c) Rival leagues by the simple model,
    per country, with tiers, cash and health.
  - *Rival stars and culture (decided 2026-12-04).* Lightweight, mostly for flavor and fun;
    built with stage (c), never before it.
    1. *Effect:* a small one, mirroring the player's traditions: a rival's tradition weight in
       a country shelters its hardcore fans there against the player's poaching. The effect is
       built and switched on only after stages (a)–(c) are built and measured (config holds it
       at zero until then), and tuned so it never settles the #1 contest. Stars have no effect.
    2. *Stars:* invented players per rival on the standouts model (GDD v1.37): a career curve,
       aging and retirement, no club and no matches, born where that sport has its fans and
       named from that country's pools; a few at a time per rival, more for the bigger sports.
       Never real players (naming boundary). Each rival world championship names an MVP from
       them, and the championship card names that MVP.
    3. *Traditions born and lost in play:* from rival facts, in the player's tradition types,
       capped per rival; births revised in v1.50 (a long Entrenched defense makes a fortress, a great star's retirement a
       star legacy, hosting a championship a famous venue; rival league facts add more once
       stage (c) is built). Today's static flavor traditions become their starting set.
    4. *What the player sees:* a "Rival sports" wing in the Almanac (each rival's stars,
       traditions and championship MVPs), rival stars and traditions on the country card, and a
       few minor toasts in the rival's voice: only in the player's markets, no moment slot,
       capped per year (a rival legend retiring, a new rival tradition where the player has
       fans).
    5. *No crossovers:* rival stars never move to the player's sport, not even as news.
    6. *When:* folded into stage (c), not a step of its own.
  - *Open questions for stage (c)'s session:* what the player can see of a rival's league
    (budgets are hidden today); whether rival leagues feed back into rival fans and budgets.
    (The win and the contest, rival news and "other sports" were settled in v1.47.)
  - *Design session: the rivals compete (v1.47, stages a and b, tech plan 2.37 item 1).* Five
    topics: (1) one fan model for every sport, (2) rival-to-rival competition and per-sport
    countermove character, (3) calibration and drift bands, (4) the win and the hold contest,
    (5) what the player sees.
    - *Topic 1, one fan model (decided 2026-12-06).*
      1. *How rivals grow:* by the player's rules (genome fit, spread, conversion, turnover),
         plus a per-country correction derived at load that makes the real 2026 world a
         resting point of the model. Left alone nothing moves; real events (rival competition,
         championships, the player, trends) move it, and the shared rules carry the change.
         This replaces the home level as the rivals' anchor and avoids v1.7's runaway drift.
      2. *What moves the world without the player:* rival-to-rival competition (topic 2) and a
         sourced table of real trends, each sport's direction by region (basketball rising in
         Asia, cricket in North America), every figure with an entry in `sources.yaml`. No
         random shocks beyond the championships that exist.
      3. *One code path:* the player and the rivals run the same fan model. The player differs
         only in being steered (its genome evolves, the growth tree, leagues, focus); rivals in
         fixed genomes, countermoves and the 2026 correction.
      4. *Reaching new countries:* rivals spread through the player's channels fed by their own
         fans: neighbors' fans for proximity, language spheres, and a media reach that scales
         with where the sport is already big and how rich those markets are. No growth tree
         for rivals.
      5. *"Other sports":* every sport, rivals included, can draw hardcore fans from it; it never
         draws back (as the player's pull works today). Choose pain: rivals get room to grow.
      6. *Who carries the cost:* a no-player run (the `none` bot) must keep every sport inside
         topic 3's bands before any player campaign counts; tuning happens on the rivals' side
         (the correction, trends, spread scaling), never by softening the player's model.
    - *Topic 2, rival-to-rival competition (decided 2026-12-06).*
      1. *Poaching:* one rule for every pair of modeled sports: a sport strong in a country pulls
         a small share of every other sport's hardcore fans there (the player's rule made
         general; "other sports" still never pulls).
      2. *Escalation:* a rival escalates against any sport gaining hardcore fans on its ground,
         by the same pressure rule and from its one budget; the near-#1 intensity applies only
         to its fronts against the player, so near the win rivals turn on the player first.
         *Ground taken (decided 2026-12-06, build plan 2.38 step 3):* against another rival the
         pressure is the target's hardcore fans above its 2026 level in that country, as a share
         of that level (or of the meaningful 2% of the population if larger, so a few fans of a
         tiny sport never count), on its own ladder in config (watching +10%, defending +20%, entrenched
         +40%, divided by the market's value as on every front; de-escalating below half).
         Fronts against the player keep the gains rule. Measured: on the gains rule random noise
         alone set off 204 rival-against-rival escalations and 39 countermoves in 20 years with
         no championship, and countermoves chained; noise moves a rival's level in a country at
         most 4.7% of its 2026 fans in 20 years (90th percentile 2%), so only real events start
         fights. *Only while losing (decided 2026-12-06, build plan 2.38 step 4):* a rival presses
         a front against another rival only while it is itself below its own 2026 level there,
         and countermoves bought against a rival run at a quarter of their size against the
         player (`rivalAI.contest.effect`; the contest with the player is untouched). With the
         trends on, rivals fell into two-way arms races (soccer's US trend read as ground taken,
         each countermove gave the other side ground: US soccer 43% → 86% of the population in
         ten years; the ceiling failed at 0.934); smaller countermoves alone still failed (US
         0.803 at a quarter size), and the losing rule alone at full size failed (Canada 0.833).
         Together the drift check passed: every sport within 14% of its projection, 5% leader
         changes, ceiling 0.706.
      3. *Countermoves rival against rival:* reclaim, media blitz and youth programs aim at any
         sport; sponsor lockout and broadcast deal aim only at the player until rival leagues
         exist (stage c).
      4. *Rule copying:* rivals still copy only from the player's sport (combat sports never),
         with guardrails so a rival stays recognizably itself (identity traits such as surface
         and equipment were never copied; the rule-trait guardrails are settled in topic 3).
      5. *Countermove character:* a preference order per sport in config, hand calls with the
         reason recorded beside each (American football leaning on broadcast deals, soccer on
         youth programs, combat sports on media blitz). Closes the v1.45 parked item.
      6. *No wiping out:* the poaching floor applies to every sport, so no sport's hardcore
         fans in a country are poached below it; "no rival eliminated" stays a band.
    - *Topic 3, calibration and drift bands (decided 2026-12-06).*
      0. *Rule-copying guardrails:* each sport has locked rule traits in config (soccer keeps
         continuous play, cricket and baseball keep innings, combat sports everything); on the
         rest a rival moves at most one step from its real rule, and at most two rule traits
         differ from its real genome at once.
      1. *The correction:* exact rest per country: a rate offset per country and sport zeroes
         the net casual and hardcore flows at the real 2026 shares, so with no events nothing
         moves and every change has a cause.
      2. *Who is corrected:* only sports with real starting fans (the eight rivals and "other
         sports"); the player's sport starts from nothing and runs uncorrected. *New ground
         (decided 2026-12-06, build plan 2.38 step 2; first decided as the continent median,
         revised the same day after measuring):* where a rival had no 2026 fans its correction is
         0, so it does not enter there for now and the world rests exactly everywhere. Measured
         without the player or noise, the continent median grew baseball's world fans +407% in a
         decade (a rival's media reach from tens of millions of fans saturates exposure nearly
         everywhere), and resting those markets just under the 1% listing line ran away through
         word of mouth (rugby +2,800%); with no entry every sport held within 0.03% for 80 years.
         Spread into new countries (topic 1.4) becomes its own bounded mechanism, designed after
         step 4's drift run. *"Other sports" (decided 2026-12-06):* it recruits hardcore
         fans straight from people with no hardcore sport, at a rate solved to equal its 2026
         poaching loss in each country; its poached fans turn casual about it and churn away at
         the base churn rate; it never spreads, ages or poaches.
      3. *Trends:* annual growth rates by sport and region, each fading with a half-life (config,
         about 25 years), so trends shape the first decades and the world settles after.
         Researched into a data file with a review file the designer approves before it feeds a
         balance run, as the rival fan data was (`docs/data`). *Regions (decided 2026-12-06,
         build plan 2.38 step 1):* a row per sport for each of the six continents in
         `countries.yaml`, plus a country override only where a source supports a figure distinct
         from its continent's; a continent with no evidence reads 0.
      4. *World bands (no-player run, about 80 in-game years):* each sport's world fans end
         within a tolerance (config, about ±25%) of where the trends project.
      5. *Country bands:* without the player at most a configured share of countries (about
         10%) change their leading sport over the campaign, no sport passes `maxSportCulture`
         anywhere, and no rival is eliminated anywhere.
      6. *The drift check:* a `drift` experiment plays the `none` bot (the player inert) on a
         few anchors × 3 seeds for 340 turns and reports each sport's world fans by decade
         against the bands, leader changes, eliminations and the ceiling; it must pass before
         any balance run counts.
    - *Topic 4, the win and the hold contest (decided 2026-12-06).*
      1. *The win rule is unchanged:* #1 by global Fandom Score held 60 quarters (15 years) at PP
         tier 5. A rival rising on its own trend is a harder target (choose pain).
      2. *The near-#1 ramp* measures the best rival at the moment, as today: if basketball
         overtakes soccer, the ramp follows basketball.
      3. *What tunes the contest:* only `rivalAI.nearTop` and championship sizes. Trends and the
         correction answer to the drift bands alone, never to the player's contest.
         *Revised 2026-12-18 (build plan 2.38 step 6):* the sizes of the defensive countermoves
         (media blitz and youth program boosts) tune it too. Measured, those two knobs could not
         reach the bands: with the near-#1 ramp off and no championships the builder never took
         #1 in 80 years. Since the one fan model, the boosts run without the old cap at a home
         level, and soccer grew from 1.7 to 2.5 billion while the player rose; with the two boosts
         at zero the builder won in years 62–70. Trends and the correction still answer to the
         drift bands alone.
      4. *Targets once built:* the same bands: #1 lost before the win 35–65% of campaigns that
         reach it, the win within ±20% of year 68 (2026-12-05, eight rivals), growth levels
         inside `levelsAt`, no rival eliminated.
      5. *After the win:* reported only: how often #1 is lost after the win and how long it is
         held; the designer's playthroughs decide whether the late game needs more.
    - *Topic 5, what the player sees (decided 2026-12-06).*
      1. *Rival-against-rival news:* minor toasts in the rival's voice, only in the player's
         markets: a rival becoming a country's #1, a rival breaking into a new country. No
         moment slot, capped per year (config), the rules of v1.46's rival culture toasts.
      2. *Fronts on the map:* escalation rings stay for fronts against the player; rival-against-
         rival fights show on the country card's rival list ("contesting basketball").
      3. *Direction:* measured, never the trends table: the standings show each sport's change
         over the last five years (arrow and percent), the country card whether each rival is
         rising or falling there.
      4. *A sport passing another worldwide:* one minor wire toast and a dated mark on the
         standings chart.
      5. *Leader changes on the map:* deferred to the animated turn recap and story pickups
         (tech plan 2.37 item 6); nothing new on the map now.
    - *The session closed 2026-12-06:* stages (a) and (b) are designed; build plan 2.38. Stage (c)
      and rival stars and culture keep their own session.
  - *Design session: rival leagues, stars and culture (v1.50, stage c, tech plan 2.37 item 4,
    build plan 2.41).* Four topics: (1) what makes a rival league rise or fall and what that changes,
    (2) what the player sees of it and where, (3) rival stars, (4) rival traditions and the
    Almanac's Rival sports wing.
    - *Topic 1, rise and fall (decided 2026-12-29).*
      1. *Costs follow income, slowly:* a rival league starts 2026 just in profit (about 5%). Its
         costs climb with income within about a year and take about ten years to come down (wages
         signed in the good times), over a reserve of about two years of costs. Not the player's
         cost table: at base media rates 74 of the 378 Professional and Elite rival leagues would
         lose money on day one, and with the player's tier 5 media multiplier almost none ever
         would. All numbers in config.
      2. *Fans:* the player's own rule. Each step down turns that rival's hardcore fans there
         casual (2% Struggling, 5% Near-Collapse, 25% Collapsed). They stay casual about the
         rival; no sport is handed them.
      3. *Defense, cornered then beaten:* while a league is Struggling or Near-Collapse the rival
         defends that country before any other. After a collapse it buys no broadcast deals or
         sponsor lockouts there until the league is back at its old tier. The worldwide budget
         still comes from the rival's Fandom Score, never from its leagues.
      4. *After a collapse:* the league drops one tier with costs it can pay, never folds, and
         climbs back when it has the fans and has stayed Healthy for some years (config). The
         same league can fall more than once.
      - *Measured beforehand:* the cost rule applied to three finished builder campaigns gave 49,
        15 and 14 collapses in 85 years, mostly from 2060. Fans and defense did not react in
        that reading, so the build measures the #1 contest (35–65%) and the drift check again.
    - *Topic 2, what the player sees (decided 2026-12-29).*
      1. *Country card:* each rival's league tier and health; while it is in trouble or
         rebuilding, one line of reason ("Income down 42% since 2040") and what it means for the
         player (cornered: defends here first; or no broadcast and sponsor deals here). Healthy
         leagues say nothing more. No money figures: rival budgets stay hidden.
      2. *Leagues tab:* a Yours / Rivals switch. Rivals lists Professional and Elite rival
         leagues, troubled first, then the biggest, with a filter by sport; a row opens the
         country.
      3. *Map:* the League health lens gets a sport menu, the player's sport by default; a
         rival's leagues use the same colors and key.
      4. *News:* minor toasts for trouble, collapse and a return to the old tier, Professional
         and Elite leagues only, only in the player's markets, no moment slot, inside the rival
         news limit (`rivalNews.perYear`, 2 a year), a collapse first.
      - *Measured beforehand:* in one replay (Nigeria start) no Semi-Pro or better rival league
        was in trouble before 2062, and 47 Professional or Elite ones collapsed in 85 years.
        The quiet start is accepted: trouble follows the player's rise.
    - *Topic 3, rival stars (decided 2026-12-29).* Within v1.46's bounds (invented, no effect, no
      matches, no crossovers).
      1. *How many:* by the sport's size, 28 at once: soccer 6, cricket 5, basketball 4,
         American football, baseball and combat sports 3, ice hockey and rugby 2 (config). Born
         where the sport is strongest.
      2. *Honors:* the world championship's MVP, and a Player of the Year in every rival sport,
         recorded with no news (American football and combat sports have no championship).
      3. *The MVP* comes from the champion country: its best star, or a new one who breaks through
         there while a lesser star fades away. Champions are drawn from the 2030 editions on
         (reversals draw them from 2040 today); the 2026 and 2027 editions belong to real life.
      4. *The "once-in-a-generation star" reversal* names one of these stars: the country's best,
         or a new one born for it. Its size does not change.
      5. *News:* a legend's retirement is a minor toast, only in the player's markets, inside the
         rival news limit. A legend has at least 10 honor points: 3 for an MVP, 1 for a Player of
         the Year (config).
      - *Measured beforehand:* a trial over one replay gave about 225 stars and 126 MVPs in 85
        years (just over half of the MVPs breakthroughs), careers of about 11 years and 43
        legends. One MVP or three Player of the Year awards made half of all stars legends.
    - *Topic 4, rival traditions and the Almanac wing (decided 2026-12-29).*
      1. *Births,* from three moments: the world championship won at home (a famous ground), a
         legend's retirement (a legacy), and taking #1 in a country back from the player (a
         song). Only in countries of a million people or more. The same moment there again renews
         the tradition. Not from a long Entrenched defense, v1.46's idea: that was true 309 times
         in one campaign.
      2. *Losses:* when that sport's league there collapses, or its hardcore fans there fall 40%
         below their best since the tradition began. The starting traditions can be lost this
         way too.
      3. *Limit:* six born in play per rival (four until the final pass, 2026-12-29); a seventh pushes out the one longest without a new
         moment. The 27 starting traditions do not count toward it and never fade this way.
      4. *The Almanac's Rival sports wing:* one sport at a time, opening on the strongest: stars
         and their honors, legends, traditions kept and lost, championship MVPs, leagues in
         numbers. The country card names that country's rival stars and traditions.
      5. *News:* all rival news keeps sharing two places a year, in this order: a league
         collapses; a sport passes another worldwide; a tradition is lost; a rival takes #1 in a
         country; a league is back at its old tier; a league in trouble; a legend retires; a
         rival breaks into a country (comebacks moved ahead of trouble 2026-12-29: behind it, one
         campaign told 41 troubles and 1 comeback). A tradition's birth is told with its moment, and one lost
         with its league in the collapse's news.
      - *Measured beforehand:* 37 births, 4 losses and 10 pushed out in 85 years of one replay.
        Rival news came to 218 items worldwide, with more than two in 33 of the years.
      - The sheltering effect (v1.46) is built at zero and stays off: measured 2026-12-29, it made no difference beyond noise.
    - *The session closed 2026-12-29:* stage (c) is designed; build plan 2.41.
- **Rivals hold their ground (decided 2026-09-18).** Each rival's real starting fan shares in a
  country are its home level. Left alone it stays there: it neither spreads to new countries nor
  grows past the real data. It loses ground only to the player's poaching, drifts back toward home
  slowly, and its countermoves push it above home for a while. It rebuilds lost hardcore fans only
  up to its home level. (Before this, untuned drift let soccer grow ~45% and cricket double over a
  campaign, spreading cricket to ~7% hardcore in China and Germany, and no campaign could reach #1.)

**"Good run" texture:** Climbing the PP tier track while watching leagues in multiple countries
flourish — new stars, sponsor wins, storylines.

**"Bad run" texture:** A country sliding down the League Health Ladder, a rival sport capturing
ground you'd invested in, or worst of all, warning signs appearing in your anchor country while
your attention is elsewhere.

**Run structure:** Single continuous campaign toward global #1. Custom scenarios/challenges
(Phase 2) use a separate, shorter run structure:

- **Scenario = data file** (same YAML/Zod pipeline, moddable): start state (anchor, era, rival
  strength, optional preset genome), modifiers (e.g., no Media tree, rules locked, rivals start
  Entrenched), goal (e.g., overtake cricket in India), and turn limit.
- **Leaderboards are scenario-only.** The main campaign has no leaderboard.
- **Scoring** is defined per scenario; default is fewest turns to goal, tie-break final Fandom Score.
- **Ranked integrity:** ranked runs use a single suspend save (quit and resume, no reloading) and a
  fixed seed per scenario so everyone plays the same world. Unranked scenario play allows normal
  saves. File-copy cheating is accepted for casual leaderboards.
- **Weekly Challenge:** rotating seed plus random modifier set, one ranked attempt per week.
- **Launch content:** ~6–10 hand-made scenarios at Phase 2 launch, including the ~1900 historical
  start. Steam Workshop support is post-launch; files are moddable from day one.

**Campaign length:** Target ~10–15 hours to the first win (~180 turns, ~120 in-game years).
Starting budget, all values in config and tuned by balance runs:

| PP tier | Turns | Min/turn | Real time | In-game years |
|---|---|---|---|---|
| 1 | ~40 | 1 | 40 min | ~10 |
| 2 | ~10 | 2 | 20 min | ~2.5 |
| 3 | ~40 | 4 | 2.7 hr | ~20 |
| 4 | ~40 | 5 | 3.3 hr | ~30 |
| 5 | ~50 | 6 | 5 hr | ~50 |

*Superseded 2026-12-04 (v1.45, topic 4b):* every turn is one quarter at every tier, so from tier 3
on a turn covers half the time it did and the campaign takes about twice as many turns from there
(the win near turn 250 rather than 150 on today's tuning, in about the same in-game years). The
longer campaign is accepted as a feature. The budget restated in in-game years and real hours
per tier (2026-12-04, tech plan 2.36 step 2; the years are the old table's turns at the turn lengths
config actually used, and the hours are unchanged, so minutes per turn halve from tier 3):

| PP tier | In-game years | Turns (quarters) | Min/turn | Real time |
|---|---|---|---|---|
| 1 | ~10 | ~40 | 1 | 40 min |
| 2 | ~2.5 | ~10 | 2 | 20 min |
| 3 | ~20 | ~80 | 2 | 2.7 hr |
| 4 | ~20 | ~80 | 2.5 | 3.3 hr |
| 5 | ~25 | ~100 | 3 | 5 hr |

About 77 in-game years and 310 turns to the first win in the budget; measured on quarter turns
(pacing, 12 anchors × 3 seeds, soccer and cricket only): the win in year 66, turn 264. Pacing judges
years (`balanceTargets.yearsInTier`).

**Pacing is for a typical anchor (decided 2026-09-13).** The turn budget above describes a
typical-size anchor country. Anchor size is the main difficulty lever: a huge anchor needs far more
hardcore fans and cash before its league can go Semi-Pro, so it reaches Local Curiosity much later,
and a tiny anchor is fragile. Leagues are not made cheaper to hide that.

**Long backyard era (decided 2026-09-14).** Backyard Game lasts about 40 turns (~10 in-game years)
and Local Curiosity about 10. Reaching Local Curiosity needs a Semi-Pro anchor league, and an
amateur league cannot afford that until its fans pay for it — roughly a decade of scrappy growth on a
typical anchor. Once it can, National Pastime follows quickly. The campaign total (~180 turns,
~12 hours) is unchanged.

**Replay levers:** Anchor country choice and sport genome. Scenarios (Phase 2) provide further
variety.

**Difficulty:** Anchor country choice is the primary lever, shown with a visible difficulty rating
(small, poor, or rival-saturated countries are harder). Easy / Normal / Hard presets additionally
scale rival aggression and economy values via config.

**Saves:** Normal saving and loading with multiple save slots. No ironman mode.

**Fans, family and lives (v1.61, tech plan 2.43 session 11, build plan 2.53; decided 2027-01-01 from a mockup page, the
jaapeli save and 12 test campaigns).** Picks: 1A, 2A, 3A, 4A, 5A; 6 a placeholder.
- *Why.* Something had happened in a fan's own country in the past year only 8% of the time; a regular's line stood for
  decades; about 55 regulars a campaign were replaced without a word; the family had one small card in 46 years.
- *Fans talk about what just happened (1A),* near or far: first their own city and country, then what the whole sport
  hears about (the champion, a World Championship, a changed rule). In a quiet year a plain line by mood, which changes
  every year. A small label always gives the fact.
- *They remember, and someone they know takes over (2A).* Up to four real events each, mentioned now and then. At 75 a
  regular says goodbye: a line in brief, or a small story for one known 30 years or more in the birthplace, the seat or a
  focus country. The next is a relative, an apprentice or the competitor from across the street, in the same job.
- *The family has opinions (3A).* A relative who is not in charge (the founder's parent, later the head before) cares about
  three things of six and says so where the decision is made. It changes no price and no fan number, and counts at most
  once a year. How often the player went against them since the head took over decides how the child's story starts: close
  to the sport, or distant (turns the first offer down, and then costs two opening days).
- *A fourth kind of personal story: a fan (4A),* known 20 years or more, asks for something once. This changes the
  December decision that fans are pure decoration: what they *say* still has no effect, this one request has.
- *One home (5A):* People in the Almanac holds the family, the stands and the people you knew.
- *Faces (6): a placeholder only.* See "Portraits" in the parking lot.
- *As built (2027-01-01).* A quarter of the regulars mention what the whole sport hears about, so the champion does not
  drown out the rest; People puts those with news of their own first. In six 75-year campaigns about a quarter of what
  regulars say is news, a sixth a memory; about 52 say goodbye, two to four of them as a story. Personal stories went from
  about 6 to about 9 a campaign, three of them a fan's. The child's story and a fan's request come up to 6 and 8 years later
  by the seed, so they no longer fall in the same year every campaign. A fan's request costs the fund a quarter of their
  league's running cost: helped, casual fans there are won 10% faster for ten years; not, a rival's pushes there are 25%
  stronger for a while. A handoff in the family is a story in the news, no longer a line. Fan totals and the contest for #1 did
  not move in 28 builder campaigns.

**The founder across 120 years:** The player is the founding family. Leadership passes through
the family across generations. No succession mechanics; since v1.49 one personal story follows the
head's child, and that choice has an effect.
- **Parked items, topic 6: the founding family (decided 2026-11-01, v1.40).** Flavor only (until the
  heir's story, v1.49): no effect on any number. Every number is config (`family`).
  - *Names:* the founder is named on the founding setup page, defaulting to a draw from the
    birthplace's name pool on the seed (identity's own stream), editable. Heirs get drawn given
    names and keep the family name.
  - *The torch passes* every `family.generationYears` years (about 30), in the offseason: a
    minor card with no slot names the new head, and a `familyHandoff` landmark is kept (about
    four heads in a 120-year campaign).
  - *The head signs the commissioner's lines:* press, the season in review and the
    retrospective name the current head.
  - *A Family wing in the Hall of Fame,* outside the ballot: each head is inducted when they hand
    over, the plaque listing what happened on their watch (tiers reached, leagues abroad, #1 taken
    or lost, the championship founded). No shrine weight.
  - *Retiring is the current head stepping down;* the retrospective's timeline names each
    generation's tenure.
  - *Daughters and sons (decided 2026-11-21).* Every name pool gains a women's given-name list;
    the founder's default and each heir are drawn from both, so heads can be daughters or sons.
    Flavor only, as the rest of the family. Built 2026-11-21 (tech plan 2.30): a daughter takes
    the feminine family name where the language has one (Slavic, Baltic, Greek, Czech and
    Slovak pools); the commissioner's signature is on the season in review.

---

## Tone & Art Direction

**Tonal register:** Dry sports humor — deadpan, observational, almanac-with-a-wink. Not slapstick,
not tabloid hysteria.

**UI feel:** Stylized/illustrated, not clinical spreadsheet-style. The world map is the visual and
interactive center of the game.

**Reference points:** Plague Inc. (spread/heatmap fantasy, UI clarity), Football Manager (sim
depth, persistent entity management), Capitalism Lab (business/tycoon layer).

**Showing the sport:** Players see the sport they invented.
- **Your Sport (v1.63, build plan 2.55; decided 2027-01-01 from two mockup pages).** A full page of three tabs.
  - *The story* opens first: the founding family's *scrapbook*, in chapters. The left page has the chapter's name, a drawn
    photo of what began it and a handwritten note from whoever led the sport then; the right one has cuttings, tickets and
    postcards for everything else in it, its champions' crests, and how far the sport came. Rejected: a tapestry, a trophy
    room, an illustrated history, a picture book.
  - *Turning points only,* at most two a year and about one every three years. A first gets in by itself; small kinds and
    repeats wait for quiet years, and a repeat must be half as big again as the last. Nothing told is later taken back.
  - *Losses are in it too,* in red. A chapter with one is remembered by it in the family's note.
  - *A chapter begins at a turning point* that names it: the first league abroad, a world title, a new head of the family,
    first place won or lost, a league in every country, a new home. At least four years each; after nine, a lesser one will do.
  - *Every chapter stays in view* along the bottom, and the book opens at the newest. An event leads to its entry in the
    Almanac, which stays the place to look anything up.
  - *The rules:* the rulebook, the field and every change made to them. *Traditions:* the living four and the lost ones.
    The family's card is in the Almanac's People; the focus slots are on the Leagues tab.
  - The finished book opens the retrospective, in place of its timeline. Presentation only: no rule reads it.
- **Rulebook page (Phase 0):** generated from the genome in almanac prose ("Played on grass by two
  sides of eleven. Contact is incidental."). Rule changes appear as dated amendments ("Match
  length reduced to 45 minutes — amended 2071, over purist objection"), making the rulebook a
  readable history.
- **Field diagram (Phase 1):** generated from surface, team size, and equipment traits.
- **Logo, ball, kit (Phase 2):** player-made in a simple editor (emblem, colors, lettering, name)
  starting from presets.
- **Save as image (Phase 2):** rulebook, field diagram, and logo exportable at 9x16.

**Map and markets:** The market list starts from FIFA's member associations, so England,
Scotland, Wales, and Northern Ireland are separate markets, as are sports territories such as
Chinese Taipei and Hong Kong. Only places with real sports salience are included; entries without
it (e.g., Kosovo, Palestine) are left out (decided 2026-09-13). Tuvalu stays as the signature hard
anchor. The map uses Natural Earth de facto boundaries; contested areas and land outside any
market are drawn with neutral hatching and belong to no market.

**Onboarding:**
- **Notes (v1.64, build plan 2.56; they are the "Founder's Notebook" planned here):** when a system first opens, a handwritten
  note is taped to the card it explains: why now, what you can do, what can go wrong, in about 40 words, signed by whoever
  leads the sport, with a dry last line. Nothing opens by itself: "New" marks the way there. Closed, it leaves a "?" that
  brings it back. Twelve systems have one: the growth tracks, focus slots, the offseason, stars, promotions, youth programs,
  the fund's budget, directors, the World Championship, the players' agreement, losing ground and Elite leagues. Each shows
  once, ever, not once a campaign; the Campaign menu turns them off or brings them all back.
- **Guided first campaign:** Tier-gated unlocks provide progressive disclosure, so the tier structure
  does most of the teaching. No separate tutorial scenario.
- **Quick start:** preset genome templates (e.g., "Backyard Kickball," "Ice Paddle") plus a
  highlighted easy anchor. Custom genome design remains the default.
- **Explanatory tooltips:** hovering a number gives a short plain-language explanation of its main
  drivers (e.g., "Growing fast: your focus here, strong climate fit, Street Courts") — not literal
  formulas. Nested tooltips supported. (A formula breakdown may exist in a developer-only mode for
  balance work.)

**Screen structure (map-centric):** The world map is home and always underneath; every screen is
one click away, and panels overlay the map rather than replacing it.

| Screen | Form |
|---|---|
| World map | Home |
| Country panel | Slide-out over map: fans, league, rivals, finances, policies |
| Sport | Genome, rulebook, rules evolution |
| Growth tree | Full screen |
| Leagues overview | Sortable table the player opens on demand (pull, not push — not an inbox) |
| Almanac | History, Hall of Fame, records |
| Recap / decision cards | Turn-start overlays |

**Map lenses:** your fandom (hardcore/casual), rival dominance, league health, finances, spread
channels, and affinity (shown only for countries where the sport has a following, preserving
discovery). The last four were designed and built on 2026-12-28 (v1.48, tech plan 2.39).

*Map lenses, topic 1 (decided 2026-12-28 from an interactive mockup, tech plan 2.37 item 2;
built):* measured on bot campaigns, nearly every league is Healthy on most turns, so a plain health
map would be one flat color, and the reason for trouble changes (money early, fans leaving late).
- *Switching:* a "Map shows" menu in the bottom bar chooses the lens, replacing the #1 sport
  checkbox.
- *League health colors:* each league by its tier (a blue ramp); Struggling and Near-Collapse cover
  it in gold or red with a badge for the reason: losing money, losing fans or recovering.
- *Watch:* a gold ring on a Healthy league that is losing money, or losing hardcore fans at over
  half the rate that would drop it (tunable, in config).
- *Other marks:* rival rings and tradition pennants are hidden in this lens.
- *Hover:* the league first: health, the reason and what the player can do.
- *Key:* counts per color, and "Needs you", the troubled leagues by name, worst first, with the
  reason; clicking one finds it on the map.
- *Where the key sits:* on the right of the map. Opening a country card folds it into a slim bar above
  the card, with the colors and "Needs you: 3 of 9" and arrows that step through the troubled leagues;
  closing the card brings the full key back.

*Map lenses, topic 2, finances (decided 2026-12-28 from an interactive mockup; built):* leagues
pay the federation fund small dues while they fill their savings, then a levy on what they pay out.
On a builder campaign the fund's income was almost all dues at turn 120 (36 of 212 leagues full) and
about three quarters levy at turn 200 (206 of 213 full), which no screen shows.
- *Color:* what each league pays the fund a quarter (dues plus levy), as a share of the world total
  in five bands (a purple ramp), so the map has contrast on every turn.
- *Losing money:* red, with the same $ badge as the league health lens.
- *Hover:* what it pays the fund and its share, its profit, a savings bar and when it fills.
- *Key:* leagues per band, the fund's dues and levy a quarter, and the top payers, which the arrows
  above an open country card step through.

*Map lenses, topic 3, spread (decided 2026-12-28 from an interactive mockup; built):* exposure
is capped, so past the cap more spread does nothing. On a builder campaign 1 country was at the cap
at turn 20, 58 at turn 40, 171 at turn 60 (India, China and the US still at 4-11%) and 211 at turn 120.
- *Color:* the strongest route in (neighbors, shared language, media, its own fans) until the country
  is full, then pale green; barely reached countries stay blank.
- *Lines:* pointing at a country draws up to five routes in (solid) and out (dashed).
- *Focus slots:* marked with a star.
- *Hover:* how full it is, a bar of its routes and the top three countries feeding it.
- *Key:* countries per route, and "Still catching on", the largest markets not yet full.

*Map lenses, topic 4, affinity (decided 2026-12-28 from an interactive mockup; built):* the old rule,
showing affinity wherever there is any exposure, revealed the whole world by turn 10.
- *Color:* how well the sport suits the country, orange (very poor) to blue (great), five bands.
- *Discovery:* a country's fit shows once the sport reaches 0.1% fandom strength there; until then
  it is dark gray. On a builder campaign that was 16 countries at turn 20, 169 at turn 40 and 211 at
  turn 60.
- *Hover:* the fit, the rules that help or hurt here (biggest first), and the sport's strength
  against the average for countries that suit it as well.
- *Key:* countries per band, and "Good fits, behind": big countries that suit the sport but follow it
  less than their fit deserves.

*In every one of the four lenses:* the open country card shows the same facts as the hover.

**The turn recap (v1.51, tech plan 2.37 item 6, build plan 2.42; designed 2026-12-29, built 2026-12-30).** After
Next Turn the map plays what just changed. Three topics: (1) what it shows, (2) how it plays, (3)
how story pickups work with the toasts, together with a fresh look at the event windows (added by
the designer 2026-12-29).

*Topic 1, what it shows (decided 2026-12-29 from an interactive mockup):* read on a 340-turn builder
campaign from Nigeria.
1. *Turning points only:* the land changes color as fandom does, and one mark appears wherever
   something crossed a line for the player: a first following, a league formed or moved up, a new #1
   sport, or lost ground (a fandom level from 0.1% up or a league tier lost, a reversal starting or reaching the
   country). No fan numbers over countries and no rival moves: those stay on the country card
   and the rival rings. A line gives the date, the change in fans and a count of each kind.
2. *At most 12 marks* (config): lost ground first, then changes of #1, new followings and leagues,
   the larger fan bases first within a kind. The line counts the rest. One turn of the campaign
   moved 30 leagues up at once.
3. *A new #1 is a flag:* the old leader's sport chip turns over to the new one and stays until the
   next turn, so it names both sports and works in tiny countries without relying on color.
4. *A repeat is held back:* a country whose #1 sport already changed in the last 8 quarters gets no
   new mark. 76 of the campaign's 237 changes came that soon after the last one there.

*Topic 2, how it plays (decided 2026-12-29 from an interactive mockup):*
1. *Good news, then bad:* the land changes color, then new followings, leagues, new #1s and lost
   ground last, so the player finishes on what needs attention.
2. *Two seconds* (config), at most 10 minutes over the 290 or so turns to a win.
3. *Event windows open after it.* Windows opened on 244 of the campaign's 340 turns.
4. *(Replaced by v1.52: only Escape skips.)* *Any click or key finishes it:* every mark lands at once. Next Turn during the recap finishes it;
   a second press ends the turn.
5. *A quiet turn does not wait:* the land changes color, the line says there were no turning points and
   the windows open at once (96 of the 340 turns had nothing to mark).
The map never pans or zooms by itself; the line still counts marks outside the view.

*Topic 3, pickups and event windows (decided 2026-12-29 from an interactive mockup):* the campaign opened
1,063 windows in 340 turns: 626 news with only a Collect button and 437 decisions. A season's end
opened 8 in a row on average and 14 at most, and in 71 decisions every choice but the free one was
blocked (68 of them new stars, mostly with the backing slots full). This replaces the one-window-each moments of
v1.26 and the toasts and Auto-collect switch of v1.32, once built.
1. *Read, don't collect:* rewards bank themselves as they arrive. A mark with a story has a gold
   edge, and clicking it opens the story. Nothing is collected by hand.
2. *One news page a turn:* the turn's big and headline moments share one page. The weightiest leads
   and the rest sit under it. Next Turn still waits until the page is read, so nothing slips by
   (v1.26's reason), and a headline such as the first star leads in full.
3. *One decision window, a tab each:* answered in any order, trouble marked in red, several new
   stars on one tab priced together, so the player sees everything that asks for money before
   spending. The map outlines the open tab's country. (Until v1.52, which waits for every answer:) What is left unanswered takes the free choice on Next Turn.
4. *A decision with nothing to choose is a line of news* ("New stars: ... Your backing slots are
   full."). It becomes a decision when a choice is really possible.
5. *Small news goes to the map and "In brief":* stories with a mark are read there; the rest are the
   news page's last lines, or only on the board on a turn with no page.
On that campaign this is 390 windows (measured 2026-12-30), and never more than two a turn.

*Tabled for the UI pass (designer's idea, 2026-12-29; tech plan 2.37 item 12):* the news page as a
stylized sports-news site: a site header, sections by card family, a lead story and headlines,
with the invented outlets as its brands. Never a real site's name or look. *(Designed and built in v1.55, with one
name for every story in place of the outlets.)*

**Quick fixes from the jaapeli playtest (v1.52, tech plan 2.43 session 1, build plan 2.44; designed
2026-12-31 from a mockup page).**
1. *Championship headlines:* every rival world championship keeps its finalist, a score in that
   sport's own scale and a kind of final (thriller, tight, rout, upset), and the headline is built from
   them, with several wordings for each. The 2026 and 2027 editions are invented like any other: the
   campaign is its own world from the first quarter.
2. *Repeated news:* cards of one kind in one turn are one story, naming the biggest countries first
   ("Your sport wins a following in 14 new countries"). Two championships in a quarter share a story.
   The map still marks each country.
3. *Losing a youth level:* the youth card warns the offseason before, a card says when it has happened,
   and the youth and venue cards show their levels as pips.
4. *A showman's asks:* hosting the World Championship is asked only while bids are open, and yes makes
   the country the host at once. The flagship exhibition is its own ask, at most once for each director.
5. *Next Turn waits for the recap:* the button is grey while the map plays and clicks do nothing;
   Escape skips. *Replaces v1.51 topic 2, decision 4.*
6. *Small countries winning championships: deferred to session 6 (Elite leagues).* The designer wants
   league strength to inform national teams, and China at a 40% title chance is too high. Measured
   on the save, for that session: rivals weighed by league tier and wealth level leave Papua New Guinea
   the joint rugby favorite (30% to 24%); weighed by what fans can spend it falls to 8%.
   In the player's own championship China has 31% today and a team outside the top 8 wins 18%; making
   upsets rarer or rewarding size both raise China (40% at one outsider in ten).
7. *"People you knew"* replaces the Almanac's Lives: it shows stories still running, and is hidden until
   the first begins. Session 11 may move it.
8. *Decisions cannot slip by:* Next Turn waits until every answerable decision is answered, "do nothing"
   being an answer. "Look at the map" puts the window away and Next Turn brings it back. *Replaces
   v1.51 topic 3, decision 3's free choice on Next Turn.*

**What things cost (v1.53, tech plan 2.43 session 2, build plan 2.45; designed 2026-12-31 from a mockup
page).**
1. *A price follows the league that is there now:* every fund price is quarters of the running cost of the
   country's league at its own tier (Amateur where there is none). No floor from the fund's income:
   it made Tuvalu cost as much as Brazil.
2. *The fund founds and carries leagues:* a new league costs four quarters of a Semi-Pro league's running
   cost there to found, then a quarter of that running cost each quarter until it turns Professional or
   reaches the highest tier its country allows. The anchor's league is exempt.
   (a) Where the sport has the fans for a league but no league, hardcore fans slowly turn casual.
   (b) A young league cannot live without the support: unpaid, its health falls.
   (c) About 50 countries never turn Professional, so support ends at their ceiling.
   Each league is an investment: once grown it pays dues.
3. *Who gets a league first:* the player sets one order (cheapest, most fans, most fans for the money) and
   pins countries to the top. The order also decides who keeps support when money is short.
4. *The World Championship's bill:* the fund pays, less what the host bids.
   (a) The levy on league payouts goes (three quarters of the fund's late income, next to nothing
   early); the 3% dues stay. In the save's 2071: $7B a year in place of $27B.
   (b) The price is one quarter of the running costs of the leagues that enter, so a 16-team tournament
   costs less than a 32-team one, and the player picks the size or calls it off.
   (c) Bidding leagues offer up to a quarter of their income, at most 75% of the price. A rich host pays
   more; a poor one may be where the hosting lift is needed.
   (d) A bid must cover at least 10% of the price, so tiny countries no longer host.
5. *The late surplus:* a yearly budget and a savings limit of two years' income, the rest going back to the
   leagues. From tier 4 a world program (bare, standard, generous) keeps hardcore fans: standard was
   the ordinary aging, and since v1.62 keeps a few more; cutting it hurts.
6. *No debt:* when money runs out new leagues wait, then the program drops a level, then leagues at the
   bottom of the order lose support and their health falls.
7. *Effects stay as they are;* only prices change, then what still wins too often is measured.

*Settled while building (2026-12-31, for the designer to confirm):*
- 80% of a quarter's income left after support, the program and the championship is set aside for waiting
  leagues, never more than they cost together. The player can also found a waiting league at once from
  the fund's cash ("Found now").
- The order starts at "most fans for the money". Cheapest first is much weaker: it spends the early money
  on tiny leagues that pay almost no dues.
- A waiting country loses 1% of its hardcore fans a quarter to casual. A league left without support drops
  one step of health a year and folds after about three. Calling a tournament off costs 3% of casual fans.
- The savings limit starts with the world program, at tier 4.
- With no host picked, the wealthiest bidder hosts the biggest tournament the fund can pay for; if it can
  pay for none, the tournament is called off.
- Support has a trap: a sport that never promotes its leagues carries them for good, and its dues can
  fall below their support, so no new league forms. Promotion to Professional is the way out.

**The first five years (v1.54, tech plan 2.43 session 3, build plan 2.46; v1.55, the news page, tech plan 2.43 session 5, build plan 2.47; decided 2026-12-31 from a mockup
page).** An active player was asked something on 7 of the first 20 turns, and 8 had neither a decision nor
big news.
1. *All four growth tracks are open from turn 1.* PP tiers unlock depth instead of tracks: levels 1–4 from tier
   1, 5–8 from tier 2, 9–12 from tier 3. A track at its tier's last level waits like one at a fork:
   investment still raises its efficiency.
2. *Every quarter has one job,* for the whole campaign: Q1 the offseason (no matches, all league business),
   Q2 opening day, Q3 the title race with at most one decision, Q4 the champion, awards, stars and traditions.
   The season is played in three quarters. A league's yearly income does not change.
3. *The founder's move:* early on, a turn with no other decision offers three ways for the founder to spend
   their time, drawn from what is true in the campaign. They cost no money, and some come back years later. It
   ends when the sport first reaches tier 2.
4. *The target:* a real decision on 3 of every 4 of the first 20 turns, and at most 2 with neither a decision nor
   big news. A decision counts when at least two of its choices can be afforded; a fork already shown does not.

*Settled while building (2026-12-31):*
- Opening day is big news for the first five seasons, with the table after the first matches; after that it is
  a line in brief.
- The title race has three cards, told from the real table: a runaway leader, a close race, and the founding club in
  the last places. For the first five seasons there is one every year; after that only when the race stands
  out, and each kind rests three seasons.
- Selling the chase on a runaway is a bet: it pays if another club wins the title and costs if the leader does.
- Decisions that can wait (fans at the gate, a league under strain) wait a quarter when the title race asks.
- The founder has eight kinds of move, each offered only where it is true, and can always rest. The same kind rests two
  years. A school, a field and a letter come back once, 8 to 12 years later.
- The offseason is one of the year's four turns and is full of league business, so it never counts as a turn
  with nothing.

**The news page (v1.55, tech plan 2.43 session 5, build plan 2.47; decided 2026-12-31 from a mockup page).** A page
opened on about 60% of turns, half of them for one story, and bad news never led: losing first place in the
Netherlands opened no page at all, while a routine signing did.
1. *The sport's own news site.* Every story runs on "{Sport} Insider" (Jääpeli Insider), wherever it happened. This
   replaces the invented outlet per country (v1.33, v1.40) and the wire. The lead has one large picture beside a large
   headline, sections run under the masthead, and bad news turns the masthead dark red. A score is two numbers:
   nothing is written between them.
2. *Three sizes, and bad news counts.* A **front page** is for a club's first title, an underdog or a dynasty; a scoring
   record; the first star, Hall class and tradition; a World Championship, or one called off; a legacy goal; the
   sport's first time at #1, and the win; and for bad news: a lost season, a big market's first place lost to a rival, #1
   lost, a flagship league close to collapse. A **page** is for every season's end and any turn with two or more big
   stories. One ordinary story is a **card beside the map**: Next Turn does not wait for it (this changes v1.26's
   rule that no big story can be skipped), its reward banks by itself, and it stays on the board. Goal: a front page on
   about one turn in ten (5–15%).
3. *Five kinds of picture, drawn from the story's facts:* two crests and a score, the map close up, one big
   number, a title history, a stamp. Every flagship club has a crest drawn from its name (two colors, a shape, its
   initials), also in the league tables; the founding club wears the sport's emblem.
4. *A front page arrives in under a second:* the picture, the headline, then the rest. Continue works at once. Other
   pages only fade in, and reduced motion shows everything at once.

*Later (the designer, 2026-12-31):* player faces, which would become another kind of picture here.

*Settled while building (2026-12-31):*
- A big market is a country of 15 million people or more. First place lost there is told outside the two rival
  stories a year; in a smaller country it stays small news.
- Reaching #1, losing it, the win and a failing flagship had no story at all. They are four new cards; losing #1
  and the failing flagship rest five years between tellings.
- A new era, a lifted curse, the anthem and a Hall class with the record holder no longer make the front page.
- A card waits until the turn's decisions are answered, and can be closed.
- A champion's headline says what was special: won by a few points, level on points, or several in a row.

**What an Elite league is (v1.56, tech plan 2.43 session 6, build plan 2.48; decided 2026-12-31 from mockup
pages).** Elite was a test each country passed alone: 127 soccer leagues in 2026, and 115 to 119 of the player's.
Text in this document from before v1.56 calls the ladder's last two steps Professional and Elite; they are now Minor Pro
and Professional.
1. *What earns a place is a league's standing:* the share of the country who are lifelong fans, times the square root of
   people × income per person. People count only up to 100 million, so China and the United States do not lead on size
   alone.
2. *Up to eight places a sport,* each with at least a fifth of the strongest league's standing. The rival sports
   follow the same rule.
3. *Elite is a place above the ladder.* The steps are Amateur, Semi-Pro, Minor Pro (was Professional) and
   Professional (was Elite), with the same money and promotion tests. Only Professional leagues can be Elite.
4. *Stars and attention move with a place.* Places are settled once a year, as the offseason opens. A league that falls
   short has a year's notice, then loses the place; one that leaves the last step loses it at once. A
   place widens a league's broadcasts, and an Elite flagship draws more players from abroad; while only others are Elite, it
   draws fewer. Losing one turns 5% of the lifelong fans there casual, and the best player leaves for another Elite
   league. Players the commissioner backs stay. Winning or losing a place is news; losing the flagship's, or a big
   market's, is a front page.
5. *The flagship earns its place,* and what the player has built counts: stadiums and the youth program up to 15% each,
   stars and traditions up to 10% each. A card at the top of the Flagship tab and the offseason screen always says
   whether the flagship is Elite, its rank, how far it is from a place, who is around it and what is still unbuilt. A short
   status follows the flagship's name everywhere.
6. *Goals:* "100 Elite leagues" is "100 Professional leagues", tier 4 asks for Minor Pro leagues on three
   continents, and a new legacy goal asks for Elite leagues on four continents at once.
7. *World championships:* a national team's strength follows its league's standing and levels off near the top, plus a
   little for its best named players. The rival sports' championships use the same standing.

**Rivals that rise and fall (v1.57, tech plan 2.43 session 7, build plan 2.49; decided 2027-01-01 from a mockup page
and 120 measured campaigns).** Rivals hardly moved: some rival's world Fandom Score moved 10% in only 1% of five-year
spans. Now they boom and slump by themselves, whatever the player does.
1. *A boom or slump is one story in three parts:* a news page when it starts, a line in brief at its height, a page
   when it is over, which says what really came of it. It builds for three years, stays at its height for three and fades
   over four. At most two run at once, never two of one sport, and a sport rests for years after one.
2. *Size:* some rival moves 10% or more in most five-year spans (about 60%), and 20% now and then. A boom wins fans about 1.6
   times as fast at its height; a slump is the same in reverse. Soccer swings like the rest.
3. *Ten causes, used only where they fit.* Booms: a golden generation (names the sport's best star), a final nobody will
   forget (after an underdog's run), a short version (only a sport whose games are not already short), a streaming giant, schools. Slumps:
   the legend who left (after a real retirement), the boom that went bust (after a boom, when its leagues collapsed), a match-fixing scandal, two
   rival tours, and parents who fear the injuries (only contact sports). The boom that went bust is rare, so when its facts
   hold it is always the one told, without waiting for the sport to rest.
4. *Everywhere, strongest in one home region,* where the sport has many fans. The story names it.
5. *The player can profit from a slump, by acting and paying.* Once a slump, one of the player's countries where that sport
   is big can be gone after: its youth coaches (hardcore fans) or its empty stadiums (casual fans), for three years. The rival
   then defends that country harder after it recovers. Leaving it alone is free. There is no automatic gain: a bonus by
   itself was measured and could not be felt.
6. *Reversals start from 2032* (was 2040), and a campaign's first two last 6 years instead of 12, with the same cards and
   answers. Their strength is not cut: halving it changed almost nothing. New early causes keep them from opening
   with the same story: rules newcomers cannot follow, a rival league that pays better, and sold-out grounds.
7. *Rival sports' Elite places* are told in the boom's or slump's last page, never as news of their own.
8. *Two drift checks.* With swings off, the world keeps its strict limits. With them on, a 10% move comes in 50–75% of
   five-year spans, no rival is wiped out, and at most 10% of countries change their leading rival.

**The World Championship, played (v1.58, tech plan 2.43 session 8, build plan 2.50; decided 2027-01-01 from a mockup
page and 28 measured campaigns).** The tournament was over in one line, in the same turn as about a dozen other stories, and switching
all its effects off changed nothing. Now it is an event of its own.
1. *Full screen, a click a round.* Each round has a headline, every match a score. The final is played out in three parts, goal by
   goal where a sport has few scores, by its best scorers where it has many.
2. *The player picks the size and the start:* 16, 32 or 64 teams, as a straight knockout; or 16 or 32 in groups of four first. Groups
   give every team at least three matches and so win more fans, but cost half as much again, and the flagship's players who
   were called up come back tired: half their star strength and scoring for a whole season. (This ends v1.37's "no cost to
   the flagship" for groups.) It stays every four years. No qualifying and no league.
3. *Picked with the host,* on one card with one bill, and final.
4. *Prime time.* Each round one match can be put in prime time. A close match or an upset wins casual fans in both countries; a
   one-sided one loses some in both; no pick, nothing happens. The final is always in prime time.
5. *Follow it, or see only the result;* "To the final" at any time. Every match can be read afterward.
6. *No influence for the home country:* no training camp.
7. *Its own turn.* It opens with the offseason, a turn after the flagship's champion, and comes before the offseason's business.
8. *Effects about four times as large,* gains and losses alike: a top seed out at once loses a fifth of its casual fans at home.
9. *Founding costs half:* three quarters of base income, not six.

*Settled while building:* prime time wins 4% of casual fans or loses 5%, at once. Of two even teams' matches about half win fans and a
quarter to a third lose them, so picking is a risk, not a habit. In the groups the choice is one group's opening match. Results never depend on the pick
or on how the rounds are clicked through. A turn cannot end while a tournament is being played. A host nobody picked gets a knockout of up
to 32, the size the fund also saves for.

10. *Its own deals, signed with the host and the format on one bill.* The public broadcaster always offers and two of the other three
   do; one deal covers the world. Each pays a share of the tournament's cost: a *pay channel* 40% (casual gains halved, lifelong fans in
   full), a *network that decides* 30% (it picks the prime-time matches, the biggest countries, and a one-sided one loses twice as
   many fans), a *regional network* 20% (casual gains doubled on one continent, halved elsewhere), the *public broadcaster*
   10% (full gains, the player picks).
11. *A main sponsor, or none:* small and safe (5%, paid at once); a named country in prime time twice (12.5%); or three prime-time
   matches that are close or upsets (10%). The last two pay after the tournament, and only if delivered.
12. *Take it or ask for more once:* 25% more at 60%, or they leave. The public broadcaster never leaves and never pays more.

*Measured on 80 tournaments, each replayed with every broadcaster:* against the public one, a year later the world has 0.9% fewer casual fans with
the pay channel, 0.2% fewer with the network and 0.6% fewer with the regional one, whose continent has 2% more. Before its one-sided matches cost
double, the network kept as many fans as the public one for three times the money. Two close matches were delivered in 94% of tournaments, so the sponsor wants
three (79%) and pays less than the mockup's. The named country is delivered in 59%, and in 10% when the network picks. A host given on a director's
word, or that nobody picked, gets the public broadcaster and no sponsor.

**Stars (v1.59, tech plan 2.43 session 9, build plan 2.51; decided 2027-01-01 from a mockup page, the jaapeli save and 14 measured
campaigns).** A fully backed star won 62,000 casual fans in five years in a country with 2.3 million, earned $5 million for the $27
million he cost, and did nothing abroad. Four star cards a season told of moves and retirements, and none led to the next.
1. *A star's card says what he is worth:* the fans he has won and the money he has earned so far, both counted quarter by quarter, what to
   expect next season, his wage and his goals season by season. Strength stays hidden (v1.16).
2. *As many stars as before, three times the effect.* (The designer chose this over four stars and two places.)
3. *A backed star matters at the flagship and in the country he comes from,* where casual fans grow faster while he plays.
4. *Four running stories,* each from recorded facts, each with a choice that comes back: a **rivalry** between two stars, a **contract
   standoff**, a **record chase** and a **decline**. At most two run at once; a contract that ends is always told. A flagship star who wins the
   **World Championship** is news in his home country, which gains casual fans, and asks for more at his next contract.
5. *Contracts for stars only.* Each runs four seasons. Stars no longer change clubs at random: they move, renew or leave when a contract
   ends, and the player hears about a backed star's a season before. Squads, fees and ordinary players stay in tech plan 2.37 item 7.
   (This replaces v1.16's keep-or-let-move card and its yearly chance of a move.)
6. *A backed star who leaves takes half of the fans he won with him;* so does one who is dropped or retires without honors or a successor. Fans of a
   star retired with honors stay.

*As built:* how much a star brings also follows how well they play. Backing costs what it did, and pays back in about four seasons. In a
rich league a star's wage is a share of what the league earns, because against its running costs even a tripled wage was small change:
what a star asks for is now half to four fifths of what they earn the league.

**Traditions with a story (v1.60, tech plan 2.43 session 10, build plan 2.52; decided 2027-01-01 from a mockup page, the jaapeli save and 14
measured campaigns).** The jaapeli campaign had 172 traditions. Taking away the strongest one changed nothing: together they protected fans up to a
limit that was full by turn 60, and later the Hall of Fame filled it alone. Every card announced something and none asked anything.
1. *Four kinds have a story:* the derby, the curse, the famous ground and the chant. Everything else (player legacies, eras, unbeaten seasons,
   signature moves, club rituals) becomes a fact in the Almanac, with no card; a country's own name for the sport is on its country card. The
   trophy and the matchday food stay as they were.
2. *Each does one thing of its own, and its card says how much it has brought:* a derby brings money and casual fans, a famous ground keeps
   lifelong fans, a chant makes lifelong fans wherever it is sung, a curse costs lifelong fans until a title lifts it and then wins a crowd. The Hall of Fame, a
   famous ground and a country's own name for the sport each have their own share of the protection, so none can fill it alone.
3. *Each story is born from facts, tested once or twice, and ends in something kept or lost,* with a choice that comes back.
4. *A tradition is tested when it stands in the way of something the player wants* (bigger stands, a new rule) *and when its own story turns.*
5. *Four places, one of each kind, and at most one of their questions a season.* Two places open in a small league, a third with Minor Pro, the fourth
   with Professional. What the player's own plans ask comes first.
6. *A lost tradition can come back, but only naturally:* when the same facts happen again, the same tradition returns with its history. Money never
   brings one back. (The designer changed the mockup's 6B, where it could be bought.) Losing one still turns some lifelong fans
   casual, more the longer it lived; they do not come back with it.

*As built:* the protection of lifelong fans is split 60% to a country's own name for the sport, 20% to a famous ground and 20% to the Hall of
Fame. A derby lives on both its clubs: a season with one of them in the lower half wears it. A famous ground no longer holds the player to
any rules, and no longer wins casual fans. The ground's question comes the moment modern stands are ordered; the others as a season opens.
"Wait" takes the order back with its money. In 28 campaigns (75 seasons each) about one of the four was born every seven seasons, and
traditions took 0.56 cards a season (3.7 before). Each kind can be felt: over its life the middling derby had brought about 92,000 casual fans and
$90 million, the chant 770,000 lifelong fans over every country that sings it, the ground kept 13,000, and the curse cost 104,000.
The growth of the sport is within 2% of what it was. The fight for #1 is harder (21 of the 24 campaigns that reached it lost it at
least once, 15 of 24 before): its retune is a decision of its own.

**Steam Deck / controller:** designed in from the start — full controller navigation, readable at
1280×800.

**Audio:** Music is postponed — not a design priority (players commonly bring their own). Sound
effects come very late in production; direction then: crowd murmur scaled to fandom when hovering
a country, a distinctive pickup sound, no voice acting.

**Accessibility baseline (from the start):** colorblind-safe heatmaps (patterns and alternate
palettes, not color alone), UI and text scaling, rebindable controls, reduced-motion option for
key moments. Turn-based play means no time pressure.

**Localization:**
- English only for Early Access; 1.0 languages chosen from wishlist geography (likely French,
  German, Spanish, Brazilian Portuguese, Simplified Chinese).
- Event templates are written translation-ready from the start: short lines, no concatenated
  sentence fragments, names and numbers as variables. Grammar-assembled flavor text stays
  English-only.
- Territory names follow international sports-body naming (e.g., "Chinese Taipei"), set in the
  moddable names data file.

**Camera-friendly design constraint:** Key moments — tier-ups, championships, storyline beats,
Hall of Fame inductions — should render as visually clean, high-contrast, single-focal-point
screens, filmable in vertical (9x16) video without a dedicated export mode. This is a standing
design discipline applied across relevant screens, not a separate system. The core UI (map,
management panels) is not vertical-native and is not expected to be.

---

## Technical Constraints

**Platform:** Desktop, with Steam release as the target.

**Stack:** TypeScript + Electron (PixiJS for rendering), decided September 12, 2026. See
`sports-founder-tech-plan.md` for rationale, architecture, and supporting libraries.

**Team:** Solo developer.

**Time budget:** Open-ended, spare-time project, worked on between bursts on other active titles
(Track Star currently live).

**Documentation posture:** This GDD is a design contract, not an implementation/build plan.
Detailed technical breakdowns and build tickets are a separate, later effort.

---

## Scope & Build Phasing (Section 7 Notes)

This project deliberately does not use a traditional "in scope / cut" framing — there is no
deadline forcing exclusions. Instead:

- **Phasing, not cutting:** All 16 systems listed above are considered part of the eventual game.
  They are sequenced by dependency, not filtered by importance.
- **Playability milestone:** The core loop is considered playable/testable once Phase 1
  (systems 1–8) is complete.
- **Deferred analysis:** Black-hole risk assessment (which systems could swallow unlimited dev
  time) and sequel/future scope planning were explicitly deferred as premature at this design
  stage. Revisit both once Phase 1 is built and real development velocity is known. Reviewed
  2026-11-01 (v1.40): both stay deferred.

---

## Open Design Questions (Parking Lot)

Items flagged during the interview that need further discussion in future sessions:

- **Founding the sport (parked 2026-12-31): a longer, dedicated design session, not scheduled.** It was session 4
  of the jaapeli playtest queue (tech plan 2.43). The designer saw a first mockup and chose not to touch it
  yet: nothing below is decided.
  - *What a genome does in play.* Today traits decide where the sport spreads and how scores look, and little else.
    Ideas shown: a few traits the sport is "known for", each with an advantage, a problem and its own cards;
    numbers on every trait; or cards only.
  - *Founding character.* Birthplace and ethos shape traditions and betrayals, and are never seen again after
    setup. Ideas shown: a founding story of four scenes (or two) whose choices return years later; or the menus with
    their effects shown.
  - *Why change a rule.* No rule was amended in the playtest's 46 seasons. Measured on that save (turn 184, one
    campaign, no other player actions): each of the 12 possible changes cost 14–25% of hardcore fans at once, and all
    12 still had 2–12% fewer hardcore fans eight years later than no change. Total fans ended between 5% lower and 6%
    higher. Amendments have no price, so what is missing is the reward. Ideas shown: a season's trial in one league
    before deciding, or a smaller protest.
  - *How much setup before turn 1.* Setup has 28 things to set. Ideas shown: three short pages that can be started from
    at any time, or two pages as now.
  - *Goes with* the founder's move (v1.54), the family (queue session 11) and recommended starts (tech plan 2.37 item
    11). Any build must still pass option dominance and differentiation.
- **Portraits (parked 2027-01-01, v1.61): faces for everyone, from a proper tool or model.** The designer wants facial
  images in the game, consistently: one look for fans, the family, directors, stars and the news page. They are to be made
  with an image tool or a generation model, not drawn in code. Until that is chosen, every person has the same neutral
  placeholder in one shared frame (`Portrait`), which already carries who the person is and their age, so pictures can be
  put in everywhere at once. Nobody is shown as initials or an invented drawing meanwhile.
  - *To decide:* which tool or model and its license for a game sold on Steam (and Steam's disclosure of AI-made
    content); the style; how many faces, for which regions and ages; how someone ages; file size. Pictures ship with the
    game: nothing is loaded from the internet while playing.
- The rivals' end state (direction set 2026-12-04, v1.46): stages (a) and (b) designed in v1.47
  (build plan 2.38); stage (c), rival leagues with rival stars and culture, designed in v1.50
  (build plan 2.41). See Rival AI.
- Music direction: postponed by choice. Reviewed 2026-11-01 (v1.40): decided with sound in the
  release work (Player readiness checklist), not "if ever".
- Commercial decisions — deferred by choice (2026-09-13): price, Early Access timing, demo scope,
  DLC, Steam page timing, platforms. Tech plan §11 holds the current thinking. Reviewed 2026-11-01
  (v1.40): decided once the game is playable end to end and the Steam page is about to go up.
- Competitor analysis: a thorough Steam tag sweep (research task, not a design decision). Reviewed
  2026-11-01: stays parked.
- Women's sports (parked 2026-10-03): a women's version of the player's sport, as an option built
  much later. Until then every sport is men's (players, name pools, text). Reviewed 2026-11-01
  (v1.40): stays parked as a post-release option (an update or DLC).
- Star injuries (parked 2026-10-03): a negative event that needs the flagship match engine to
  handle missed matches; deferred from the Phase 1 stars build.
- Players beyond the leading players (reviewed 2026-11-01, v1.40, parked items topic 5; nothing
  decided): full rosters at Professional and Elite, contracts, an outward transfer pull and star
  injuries were discussed and left for later. The options on the table: one leading player per
  club for good or a small named squad; contracts cut (the agreement prices payroll); today's
  moves and talent pull as the transfer model, or an outward pull from rich leagues abroad;
  injuries as a decision (rest or rush back).
