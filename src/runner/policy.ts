import { uniformFloat64 } from "pure-rand/distribution/uniformFloat64";
import { uniformInt } from "pure-rand/distribution/uniformInt";
import { xoroshiro128plus } from "pure-rand/generator/xoroshiro128plus";
import {
  GENOME_AXES,
  type GrowthCategory,
  type NodeEffect,
  RULE_AXES,
  SHAPE_EFFECT_TYPES,
  TRADITION_EFFECT_TYPES,
  type TraditionType,
} from "../content";
import {
  type Action,
  type AgreementTerms,
  agreementSnapshot,
  amendBlocker,
  amendedThisYear,
  applyAction,
  awaitsLeague,
  type BroadcasterKind,
  backingPrice,
  bailoutTerms,
  carried,
  carryPrice,
  categoryUnlockTier,
  championshipSnapshot,
  checkAction,
  computeExposure,
  effectValue,
  foundingPrice,
  type GameState,
  GROWTH_TRACKS,
  growthNode,
  heldStrength,
  inOrder,
  leagueCosts,
  leagueFoundingPrice,
  leagueIncomePerQuarter,
  leagueReserve,
  leverMultipliers,
  nationalTeams,
  nextMatches,
  offseasonOpen,
  PLAYER_INDEX,
  promotionTerms,
  purseCash,
  SEED_WARM_UP_DRAWS,
  seatPrice,
  seatStars,
  talksOpen,
  ticketStance,
  ticketsBlocker,
  venueBlocker,
  venueCapacity,
  venueTerms,
  type World,
  youthBlocker,
  youthRows,
  youthTerms,
} from "../sim";
import {
  amendmentValue,
  chooseEvents,
  EVENT_WEIGHTS,
  type EventWeights,
  type Reserves,
} from "./event-policy";

// Bot playtesters (tech plan 2.1). Bots act only through checkAction/applyAction, the same legal
// actions as the player. The thresholds here shape bot behavior only; they are not game balance.
//   greedy-spread  moves focus to the most exposed markets, promotes every league the moment it is
//                  legal, never steps down or bails out. Growth: dials on Grassroots and Media,
//                  each fork's first side. The naive strategy.
//   builder        plays to its genome: moves focus like greedy-spread, but ranks markets by
//                  exposure × genome fit² (fit: affinity × mean of accessibility and depth there),
//                  so it pushes where the sport both is spreading and suits the country. Promotes a
//                  league only when its current fans would
//                  already pay the new tier's running cost and the cash covers reserve plus cost;
//                  rescues any league in trouble with a bailout, or a step-down at Near-Collapse.
//                  Growth: leans on Institutions, the other tracks even; at each fork the side
//                  with the best value (each effect's size in every country, weighted by its
//                  Fandom Score there). Amends a rule in the
//                  offseason when the change's fit gain across its fans' markets beats the
//                  backlash by a margin (GDD v1.20); no other bot amends. The competent bot used
//                  for pacing.
//   anchor-turtle  keeps a slot on the anchor, fills the rest next door, promotes the anchor only
//                  with a wide margin, rescues the anchor with bailouts and step-downs. Growth:
//                  Grassroots and Institutions; at each fork the side worth more in the anchor.
//   media-rush     focus on the largest media markets (then exposure); builder's promotions and
//                  rescues. Growth: Media most, at each fork the side with the most reach (media
//                  and language spread plus casual conversion).
//   random         each turn, maybe one random legal action (random dials among them), a random
//                  side at each fork, and a random legal answer to each decision card. Its dice are separate from the simulation's RNG, so it never
//                  changes the world's random sequence.
// Every bot except random and none signs flagship deals in the offseason (GDD v1.28): the
// highest-value offer in each slot, demands included, then plays on as usual.
// Every bot except random and none first answers decision cards (event-policy.ts): greedy-spread
// values any upside and spends freely, builder weighs effects evenly, anchor-turtle prizes hardcore
// fans and league health, media-rush prizes casual fans and media and language spread. They keep
// money in reserve in the purse that pays (GDD v1.44).
//   none           does nothing.

export type BotId =
  | "greedy-spread"
  | "builder"
  | "anchor-turtle"
  | "media-rush"
  | "random"
  | "none";
export const BOT_IDS: BotId[] = [
  "greedy-spread",
  "builder",
  "anchor-turtle",
  "media-rush",
  "random",
  "none",
];

export function isBotId(value: string): value is BotId {
  return (BOT_IDS as string[]).includes(value);
}

/** Greedy-spread moves a slot on once its country's Fandom Score share reaches this. */
const SATURATED_SHARE = 0.15;
/**
 * Anchor resentment (GDD v1.40): builder and media-rush put a focus slot on the anchor from this
 * resentment and keep it there until it falls to TEND_HOME_UNTIL. Greedy-spread never tends home.
 */
const TEND_HOME_FROM = 0.3;
const TEND_HOME_UNTIL = 0.05;
/** Anchor-turtle promotes only with this multiple of the hardcore and cash requirements. */
const TURTLE_MARGIN = 1.5;
/** Chance per turn that the random bot tries an action. */
const RANDOM_ACTION_CHANCE = 0.5;
/** Builder promotes once current fans would earn this multiple of the new tier's running cost. */
const BUILDER_MARGIN = 1.1;
/** Fund money kept back for rescues, in bailouts: builder and media-rush, then anchor-turtle. */
const BUILDER_RESERVE_BAILOUTS = 1;
/**
 * Quarters of its running cost the seat league keeps before it pays for backing or its cards
 * (GDD v1.44): spending from it can sink the anchor.
 */
const SEAT_RESERVE_QUARTERS = 4;
/**
 * Builder amends a rule only when the change's fit gain (net lever delta, weighted by its Fandom
 * Score in each market) beats the share of its hardcore fans it would lose by this margin.
 */
const AMEND_MARGIN = 0.05;
/**
 * Venues (GDD v1.30): every bot builds the seat's next level once its hardcore fans fill this
 * share of capacity and the price leaves this many quarters of the league's costs in cash. The
 * builder plans ahead; the others build when the seats are already full.
 */
const VENUE_FULL = { builder: 0.8, other: 1 };
const VENUE_RESERVE_QUARTERS = { builder: 4, other: 0 };
const TURTLE_RESERVE_BAILOUTS = 2;
/**
 * The players' agreement (GDD v1.39): the chance of a stoppage each bot accepts for a cheaper
 * deal. The random bot proposes nothing, so End Turn takes the union's ask.
 */
const AGREEMENT_RISK = { greedySpread: 0.5, builder: 0, anchorTurtle: 0, mediaRush: 0.4 };
/**
 * What a salary cap is worth to the builder in pay points (GDD v1.39): closer title races mean
 * gripping seasons for the broadcast and kept balance clauses. It takes the cap while the union
 * counts it at no more than this; with many stars at the seat the cap costs more and it drops it.
 */
const BUILDER_CAP_WORTH = 3;

export interface BotStep {
  state: GameState;
  actions: Action[];
}

/** Answers pending decision cards before the bot spends PP elsewhere. */
function answerEvents(
  state: GameState,
  world: World,
  weights: EventWeights,
  bailouts: number,
  amend = false,
) {
  const answered = chooseEvents(state, world, weights, reserves(state, world, bailouts), amend);
  return { state: answered.state, actions: answered.actions } satisfies BotStep;
}

/** Runs a bot's own turn after its event answers, keeping both sets of actions. */
function afterEvents(events: BotStep, play: (state: GameState) => BotStep): BotStep {
  const step = play(events.state);
  return { state: step.state, actions: [...events.actions, ...step.actions] };
}

function attempt(step: BotStep, world: World, action: Action): boolean {
  if (checkAction(step.state, world, action) !== null) return false;
  step.state = applyAction(step.state, world, action);
  step.actions.push(action);
  return true;
}

function indexOf(world: World, countryId: string): number {
  return world.countries.findIndex((country) => country.id === countryId);
}

function fandomShare(state: GameState, world: World, countryId: string | null): number {
  if (countryId === null) return -1;
  const index = indexOf(world, countryId);
  const fans = state.countries[index]?.fans[PLAYER_INDEX];
  const population = world.countries[index]?.population ?? 1;
  if (!fans) return 0;
  return (fans.hardcore + fans.casual * world.config.fandomScore.casualWeight) / population;
}

/** Drops owed slots, lowest `keepScore` first. */
function dropSlots(step: BotStep, world: World, keepScore: (id: string | null) => number): void {
  while (step.state.tierTrack.slotsToDrop > 0) {
    let worst = 0;
    step.state.focus.forEach((id, slot) => {
      if (keepScore(id) < keepScore(step.state.focus[worst] ?? null)) worst = slot;
    });
    if (!attempt(step, world, { type: "dropFocusSlot", slot: worst })) return;
  }
}

function countriesByExposure(state: GameState, world: World) {
  const exposure = computeExposure(state, world);
  return world.countries
    .map((country, index) => ({
      id: country.id,
      index,
      population: country.population,
      exposure: exposure[index]?.organic ?? 0,
    }))
    .sort((a, b) => b.exposure - a.exposure || b.population - a.population);
}

// ---- Growth tree helpers --------------------------------------------------------------------

/**
 * A shaping effect's worth to a bot (GDD v1.35), per unit of Fandom Score: a quarter of its size,
 * whichever way the sport changes, except that higher wages and a purist backlash are costs.
 */
function shapeWorth(effect: NodeEffect): number {
  if (effect.type === "puristBacklash") return -effect.amount;
  if (effect.type === "wageFactor") return -effect.amount * SHAPE_BOT_WEIGHT;
  return Math.abs(effect.amount) * SHAPE_BOT_WEIGHT;
}
const SHAPE_BOT_WEIGHT = 0.25;

/**
 * A node's worth to the player now: every effect's value in every country, weighted by the
 * player's Fandom Score there (or only in `onlyCountry`). Effects of every kind count alike; this is
 * a bot heuristic, not game balance.
 */
export function nodeValue(
  state: GameState,
  world: World,
  nodeId: string,
  onlyCountry?: number,
): number {
  const node = growthNode(world, nodeId);
  const { casualWeight } = world.config.fandomScore;
  // Culture effects (GDD v1.22) act only on traditions that exist: each counts by the strength of
  // the traditions of its type held in a country, as a share of a full weight there.
  const held = new Map<string, number[]>();
  const heldOf = (type: TraditionType | undefined) => {
    const key = type ?? "all";
    let list = held.get(key);
    if (!list) {
      const traditions = state.culture.traditions.filter((t) => !type || t.type === type);
      list = heldStrength(traditions, state, world).map((h) => h / world.config.culture.weightCap);
      held.set(key, list);
    }
    return list;
  };
  let value = 0;
  state.countries.forEach((country, index) => {
    if (onlyCountry !== undefined && index !== onlyCountry) return;
    const fans = country.fans[PLAYER_INDEX];
    const attributes = world.derived[index];
    if (!fans || !attributes) return;
    const weight = fans.hardcore + fans.casual * casualWeight;
    if (weight <= 0) return;
    for (const effect of node.effects) {
      if (SHAPE_EFFECT_TYPES.includes(effect.type)) {
        value += weight * shapeWorth(effect);
        continue;
      }
      const culture = TRADITION_EFFECT_TYPES.includes(effect.type);
      const share = culture ? (heldOf(effect.traditionType)[index] ?? 0) : 1;
      value += weight * effectValue(effect, attributes) * share;
    }
  });
  return value;
}

// ---- Growth tracks (GDD v1.44) -------------------------------------------------------------

/** Each bot's dials: whole percents for every track, adding up to 100. */
const BOT_DIALS: Record<Exclude<BotId, "random" | "none">, Record<GrowthCategory, number>> = {
  "greedy-spread": { grassroots: 50, media: 50, institutions: 0, culture: 0 },
  builder: { grassroots: 20, media: 20, institutions: 40, culture: 20 },
  "anchor-turtle": { grassroots: 45, media: 5, institutions: 45, culture: 5 },
  "media-rush": { grassroots: 20, media: 70, institutions: 5, culture: 5 },
};

/**
 * The builder's dials before tier 3 (GDD v1.54): every track is open from turn 1, and what makes the
 * sport grow first is Grassroots and Media; running costs and shelter matter once it is big.
 */
const BUILDER_EARLY_DIALS: Record<GrowthCategory, number> = {
  grassroots: 60,
  media: 40,
  institutions: 0,
  culture: 0,
};

/** Sets the dials when they differ from the ones wanted. */
function setBotDials(step: BotStep, world: World, dials: Record<GrowthCategory, number>): void {
  if (GROWTH_TRACKS.every((track) => step.state.growth[track].dial === dials[track])) return;
  attempt(step, world, { type: "setDials", dials });
}

/** Answers every growth-fork card on the board with the side `pick` chooses. */
function answerForks(
  step: BotStep,
  world: World,
  pick: (sides: readonly string[], forkId: string) => string | undefined,
): void {
  for (const event of step.state.events.pending) {
    const forkId = event.facts.growth?.forkId;
    const fork = world.growthTree.forks.find((candidate) => candidate.id === forkId);
    if (!fork) continue;
    const side = pick(fork.nodes, fork.id);
    const choiceId = side === fork.nodes[0] ? "first" : side === fork.nodes[1] ? "second" : null;
    if (choiceId) attempt(step, world, { type: "chooseEvent", eventId: event.id, choiceId });
  }
}

/** The side worth most by `value` (the first on a tie). */
function bestSide(value: (nodeId: string) => number) {
  return (sides: readonly string[]) =>
    sides.reduce<string | undefined>(
      (best, side) => (best === undefined || value(side) > value(best) ? side : best),
      undefined,
    );
}

/**
 * Bots found the leagues with the most fans for the money (GDD v1.53), and at once while the fund
 * holds more than its reserve.
 */
function runBudget(step: BotStep, world: World, reserve: number): void {
  attempt(step, world, { type: "setLeagueOrder", order: "value" });
  const waiting = () =>
    inOrder(
      step.state,
      world,
      step.state.countries.flatMap((_, i) => (awaitsLeague(step.state, world, i) ? [i] : [])),
    );
  for (const index of waiting()) {
    const { leagueCash } = step.state.budget;
    const price = Math.max(0, leagueFoundingPrice(world, index) - leagueCash);
    if (purseCash(step.state, "fund") - price < reserve) return;
    const countryId = step.state.countries[index]?.countryId ?? "";
    if (!attempt(step, world, { type: "foundLeague", countryId })) return;
  }
}

/** Quarters of its young leagues' support a bot keeps in the fund (GDD v1.53). */
const SUPPORT_RESERVE_QUARTERS = 4;

function supportBill(state: GameState, world: World): number {
  const isCarried = carried(state, world);
  return state.countries.reduce(
    (sum, _, index) => sum + (isCarried(index) ? carryPrice(world, index) : 0),
    0,
  );
}

function bailoutReserve(state: GameState, world: World, bailouts: number): number {
  const anchor = indexOf(world, state.anchorCountryId);
  return bailouts * bailoutTerms(state, world, anchor).cash;
}

/**
 * What each purse keeps back (GDD v1.44): the fund holds `bailouts` rescues of the anchor and,
 * once the World Championship can be founded, its price (GDD v1.37); the seat league holds
 * SEAT_RESERVE_QUARTERS of its running cost.
 */
function reserves(state: GameState, world: World, bailouts: number): Reserves {
  return {
    fund:
      bailoutReserve(state, world, bailouts) +
      championshipReserve(state, world) +
      SUPPORT_RESERVE_QUARTERS * supportBill(state, world),
    seat: seatPrice(state, world, SEAT_RESERVE_QUARTERS),
  };
}

// ---- Bots -----------------------------------------------------------------------------------

function greedySpreadTurn(state: GameState, world: World): BotStep {
  const step = greedySpreadFocus(state, world);
  for (const country of world.countries) {
    attempt(step, world, { type: "promoteLeague", countryId: country.id });
  }
  backStars(step, world, seatPrice(step.state, world, SEAT_RESERVE_QUARTERS));
  buildVenues(step, world, VENUE_FULL.other, VENUE_RESERVE_QUARTERS.other);
  signDeals(step, world);
  negotiate(step, world, AGREEMENT_RISK.greedySpread);
  runChampionship(step, world);
  runBudget(step, world, reserves(step.state, world, BUILDER_RESERVE_BAILOUTS).fund);
  setBotDials(step, world, BOT_DIALS["greedy-spread"]);
  answerForks(step, world, (sides) => sides[0]);
  return step;
}

/** Greedy-spread's focus handling: the most exposed markets first. */
function greedySpreadFocus(state: GameState, world: World): BotStep {
  return spreadFocus(state, world, countriesByExposure(state, world));
}

/**
 * How well the sport's genome fits a country: affinity × the mean of accessibility and depth (the
 * genome's lever multipliers there). A bot heuristic, not game balance.
 */
export function genomeFit(state: GameState, world: World, countryIndex: number): number {
  const levers = leverMultipliers(world, state.genome, countryIndex);
  return (levers.affinity * (levers.accessibility + levers.depth)) / 2;
}

/**
 * Focus candidates for a bot that plays to its genome: exposure × fit², so a well-suited market
 * with some spread beats a poorly suited one with a little more. Chosen over ranking by fit alone
 * (cold launches into well-suited but unreached markets differentiated less; 2026-09-13).
 */
function countriesByFit(state: GameState, world: World) {
  return countriesByExposure(state, world)
    .map((c) => ({ ...c, score: c.exposure * genomeFit(state, world, c.index) ** 2 }))
    .sort((a, b) => b.score - a.score || b.population - a.population);
}

/**
 * Moves saturated or empty slots onto the first affordable candidates, in the given order. With
 * `tendHome`, a resentful anchor (GDD v1.40) takes the first slot first and keeps it until calm.
 */
function spreadFocus(
  state: GameState,
  world: World,
  candidates: { id: string }[],
  tendHome = false,
): BotStep {
  const step: BotStep = { state, actions: [] };
  dropSlots(step, world, (id) => fandomShare(step.state, world, id));
  const anchor = step.state.anchorCountryId;
  const resentment = step.state.resentment.value;
  const tending = tendHome && step.state.focus.includes(anchor) && resentment > TEND_HOME_UNTIL;
  const assigned =
    tendHome &&
    !step.state.focus.includes(anchor) &&
    resentment >= TEND_HOME_FROM &&
    attempt(step, world, { type: "assignFocus", slot: 0, countryId: anchor });
  const kept = tending || assigned ? anchor : null;

  for (let slot = 0; slot < step.state.focus.length; slot += 1) {
    const here = step.state.focus[slot] ?? null;
    if (here !== null && here === kept) continue;
    if (here !== null && fandomShare(step.state, world, here) < SATURATED_SHARE) continue;
    for (const candidate of candidates) {
      if (step.state.focus.includes(candidate.id)) continue;
      // Never onto a country already saturated: it would move again next turn, and since focus
      // costs quarters of income (GDD v1.34) the hopping ate most of the bots' PP.
      if (fandomShare(step.state, world, candidate.id) >= SATURATED_SHARE) continue;
      if (attempt(step, world, { type: "assignFocus", slot, countryId: candidate.id })) break;
    }
  }
  return step;
}

/** Builder's rescues and careful promotions, shared with media-rush. */
function manageLeagues(step: BotStep, world: World): void {
  const anchor = step.state.anchorCountryId;
  // The anchor first, so its rescue gets the PP when money is short.
  const order = [...world.countries].sort(
    (a, b) => Number(b.id === anchor) - Number(a.id === anchor),
  );

  for (const country of order) {
    const index = indexOf(world, country.id);
    const league = step.state.countries[index]?.league;
    if (!league || league.health === "healthy") continue;
    if (!attempt(step, world, { type: "bailoutLeague", countryId: country.id })) {
      attempt(step, world, { type: "stepDownLeague", countryId: country.id });
    }
  }

  for (const country of order) {
    const index = indexOf(world, country.id);
    const current = step.state.countries[index];
    const league = current?.league;
    const fans = current?.fans[PLAYER_INDEX];
    if (!current || !league || !fans || league.health !== "healthy") continue;
    const owned = step.state.growthNodes;
    const terms = promotionTerms(world, index, league.tier, owned);
    if (!terms) continue;
    const revenue = leagueIncomePerQuarter(step.state, world, index, current, terms.to);
    const cost = leagueCosts(step.state, world, index, current, terms.to).total;
    if (revenue < cost * BUILDER_MARGIN) continue;
    attempt(step, world, { type: "promoteLeague", countryId: country.id });
  }
}

/**
 * Backs flagship stars while slots and PP above `reserve` allow (GDD v1.16), most career scores
 * first: bots read recorded facts, never hidden skill.
 */
function backStars(step: BotStep, world: World, reserve: number): void {
  const careerScores = (player: { career: { scores: number }[] }) =>
    player.career.reduce((sum, line) => sum + line.scores, 0);
  const candidates = seatStars(step.state.flagship)
    .filter((player) => player.backing === null)
    .sort((a, b) => careerScores(b) - careerScores(a) || a.id - b.id);
  for (const star of candidates) {
    if (purseCash(step.state, "seat") - backingPrice(step.state, world) < reserve) return;
    attempt(step, world, { type: "backStar", playerId: star.id });
  }
}

/** The founding price while the World Championship is unfounded and enough teams exist, else 0. */
function championshipReserve(state: GameState, world: World): number {
  if (state.worldChampionship.founded !== null) return 0;
  const enough = nationalTeams(state, world).length >= world.config.worldChampionship.foundingTeams;
  return enough ? foundingPrice(state, world) : 0;
}

/** The name bots give the World Championship: the player's is theirs to choose. */
const BOT_CHAMPIONSHIP_NAME = "World Championship";

/**
 * The World Championship (GDD v1.37): bots found it as soon as they can afford it, and pick the
 * bidder where the sport has the most people left to win (population less its fans there).
 */
function runChampionship(step: BotStep, world: World): void {
  if (!offseasonOpen(step.state)) return;
  playTournament(step, world);
  attempt(step, world, { type: "foundChampionship", name: BOT_CHAMPIONSHIP_NAME });
  const { bids, hostId } = step.state.worldChampionship;
  if (hostId !== null || bids.length === 0) return;
  const room = (countryId: string) => {
    const index = indexOf(world, countryId);
    const fans = step.state.countries[index]?.fans[PLAYER_INDEX];
    return (world.countries[index]?.population ?? 0) - (fans?.casual ?? 0) - (fans?.hardcore ?? 0);
  };
  const pick = bids
    .map((bid) => bid.countryId)
    .sort((a, b) => room(b) - room(a) || a.localeCompare(b))[0];
  if (!pick) return;
  // The largest knockout up to the usual size the fund can pay for (GDD v1.53); with none, the
  // settling rules decide.
  // Short of money it sells to whoever pays most; else it keeps every fan. The drama sponsor is the
  // best bet for a bot that picks close teams for prime time.
  const { sizes, usualSize, offers, purse } = championshipSnapshot(step.state, world);
  const shown = offers.filter((offer) => offer.slot === "broadcaster");
  const best = [...shown].sort((a, b) => (b.cash[0] ?? 0) - (a.cash[0] ?? 0))[0];
  for (const { size, format, price } of sizes) {
    if (size > usualSize || format !== "knockout") continue;
    const broadcaster = (purse < 2 * price ? best?.kind : "public") as BroadcasterKind;
    const sponsor = broadcaster === "network" ? "safe" : "drama";
    const action = { type: "pickHost", countryId: pick, size, format, broadcaster, sponsor };
    if (attempt(step, world, action as Action)) return;
  }
}

/**
 * Plays a World Championship under way (GDD v1.58), each round with the match in prime time that
 * has the most casual fans among those between teams seeded close together.
 */
function playTournament(step: BotStep, world: World): void {
  for (;;) {
    const live = step.state.worldChampionship.live;
    if (!live) return;
    const { teams, deals } = live.draw;
    const network = deals.broadcaster.kind === "network";
    const seed = (id: string) => teams.find((team) => team.countryId === id)?.seed ?? 0;
    const casual = (id: string) =>
      step.state.countries[indexOf(world, id)]?.fans[PLAYER_INDEX]?.casual ?? 0;
    const near = (a: string, b: string) => Math.abs(seed(a) - seed(b)) <= teams.length / 4;
    const best = nextMatches(live.draw)
      .map(([a, b], index) => ({ index, near: near(a, b), casual: casual(a) + casual(b) }))
      .sort((x, y) => Number(y.near) - Number(x.near) || y.casual - x.casual)[0];
    const action = {
      type: "playChampionship",
      to: "round",
      primeTime: network ? null : (best?.index ?? null),
    };
    if (!attempt(step, world, action as Action)) return;
  }
}

/**
 * Puts the cheapest agreement to the union (the lowest pay share, less `capWorth` points for a
 * salary cap, then the longest term) whose chance of a stoppage is at most `risk` (GDD v1.39).
 */
function negotiate(step: BotStep, world: World, risk: number, capWorth = 0): void {
  if (!talksOpen(step.state, world)) return;
  const { offers, minWages } = agreementSnapshot(step.state, world);
  const pay = (terms: AgreementTerms) =>
    terms.share + minWages[terms.minWage] - (terms.cap ? capWorth : 0);
  let best: AgreementTerms | null = null;
  for (const offer of offers) {
    if (offer.chance > risk) continue;
    if (
      best === null ||
      pay(offer.terms) < pay(best) ||
      (pay(offer.terms) === pay(best) && offer.terms.term > best.term)
    )
      best = offer.terms;
  }
  if (best) attempt(step, world, { type: "proposeAgreement", terms: best });
}

/**
 * Signs the highest-value offer in each slot (GDD v1.28), demands included; ties go to the
 * earliest offer. Bots play on as usual, so their demands are kept or broken by their plans.
 */
function signDeals(step: BotStep, world: World): void {
  if (!offseasonOpen(step.state)) return;
  for (;;) {
    const best = [...step.state.flagship.deals.offers].sort(
      (a, b) => b.annualValue - a.annualValue || a.id - b.id,
    )[0];
    if (!best || !attempt(step, world, { type: "signDeal", offerId: best.id })) return;
  }
}

/** Builds the seat's next venue level when its seats fill to `full` and cash keeps a reserve. */
function buildVenues(step: BotStep, world: World, full: number, reserveQuarters: number): void {
  if (venueBlocker(step.state, world) !== null) return;
  const terms = venueTerms(step.state, world);
  const index = indexOf(world, step.state.flagship.countryId);
  const country = step.state.countries[index];
  const league = country?.league;
  const hardcore = country?.fans[PLAYER_INDEX]?.hardcore ?? 0;
  if (!terms || !league) return;
  if (hardcore < full * venueCapacity(world, index, league.venue.level)) return;
  // The league's own reserve may be the venue's price alone (GDD v1.39): cash never passes it.
  const reserve = Math.min(
    reserveQuarters * leagueCosts(step.state, world, index).total,
    leagueReserve(step.state, world, index) - terms.price,
  );
  if (league.cash - terms.price < reserve) return;
  attempt(step, world, { type: "buildVenue" });
}

/** League cash, as multiples of its reserve, the builder keeps after a youth level's price. */
const YOUTH_RESERVES = 2;

/**
 * Youth programs (GDD v1.42): the builder sets up the next level at the seat and in each focus
 * league when its cash after the price still holds YOUTH_RESERVES reserves. At the seat venues
 * were built first; ticket prices read the cash left after.
 */
function buildYouthLevels(step: BotStep, world: World): void {
  for (const row of youthRows(step.state, world)) {
    if (youthBlocker(step.state, world, row.countryId) !== null) continue;
    const index = indexOf(world, row.countryId);
    const league = step.state.countries[index]?.league;
    const terms = youthTerms(step.state, world, row.countryId);
    if (!league || !terms) continue;
    if (league.cash - terms.price < YOUTH_RESERVES * leagueReserve(step.state, world, index))
      continue;
    attempt(step, world, { type: "buildYouth", countryId: row.countryId });
  }
}

/**
 * The seat league's cash, as multiples of its reserve: the builder prices cheap above `cheap` and
 * goes back to standard (a raise, which costs fans) only below `standard`.
 */
const TICKET_RESERVES = { cheap: 2, standard: 1 };

/**
 * Ticket prices (GDD v1.40): cheap once the seat league holds TICKET_RESERVES.cheap reserves,
 * turning spare cash into fans, and standard again below TICKET_RESERVES.standard. Never premium.
 */
function priceTickets(step: BotStep, world: World): void {
  const state = step.state;
  if (ticketsBlocker(state, world, "standard") !== null) return;
  const index = indexOf(world, state.flagship.countryId);
  const league = state.countries[index]?.league;
  if (!league) return;
  const reserve = leagueReserve(state, world, index);
  const asked = state.flagship.tickets.pending ?? ticketStance(state);
  const wanted =
    league.cash > TICKET_RESERVES.cheap * reserve
      ? "cheap"
      : league.cash < TICKET_RESERVES.standard * reserve
        ? "standard"
        : asked;
  if (asked !== wanted) attempt(step, world, { type: "setTickets", stance: wanted });
}

/**
 * Amends the rule whose change fits the bot's fans best (GDD v1.20): the fit gain in every market,
 * weighted by its Fandom Score there, less the share of hardcore fans the backlash would turn
 * casual. Only when that beats AMEND_MARGIN and the price leaves `reserve` PP.
 */
function amendRules(step: BotStep, world: World): void {
  const state = step.state;
  if (!offseasonOpen(state) || amendedThisYear(state, world)) return;
  let best: Action | null = null;
  let bestValue = AMEND_MARGIN;
  for (const axis of RULE_AXES) {
    const current = state.genome[axis];
    for (const option of GENOME_AXES[axis].options as readonly string[]) {
      if (option === current || amendBlocker(state, world, axis, option) !== null) continue;
      // The same worth a partner's proposal is judged by (GDD v1.41).
      const value = amendmentValue(state, world, axis, option);
      if (value > bestValue) {
        bestValue = value;
        best = { type: "amendRule", axis, option };
      }
    }
  }
  if (best) attempt(step, world, best);
}

/** Bot switches: whether the builder amends rules (the differentiation criterion turns it off). */
export interface BotOptions {
  amend: boolean;
  /** Dials held in place of the bot's own (the dial check, GDD v1.44 item 11; builder only). */
  dials?: Record<GrowthCategory, number>;
  /**
   * Fork sides taken whatever the bot would choose, by fork id (the forced-side fork
   * measurement, tech plan 2.34 step 1; builder only). Other forks are the bot's own choice.
   */
  forkSides?: Record<string, ForkSide>;
}

/** A fork's side by position in its `nodes`. */
export type ForkSide = "first" | "second";

function builderTurn(state: GameState, world: World, options: BotOptions): BotStep {
  const spread = spreadFocus(state, world, countriesByFit(state, world), true);
  const step: BotStep = { state: spread.state, actions: [...spread.actions] };
  manageLeagues(step, world);
  if (options.amend) amendRules(step, world);
  backStars(step, world, seatPrice(step.state, world, SEAT_RESERVE_QUARTERS));
  buildVenues(step, world, VENUE_FULL.builder, VENUE_RESERVE_QUARTERS.builder);
  buildYouthLevels(step, world);
  priceTickets(step, world);
  signDeals(step, world);
  negotiate(step, world, AGREEMENT_RISK.builder, BUILDER_CAP_WORTH);
  runChampionship(step, world);
  runBudget(step, world, reserves(step.state, world, BUILDER_RESERVE_BAILOUTS).fund);
  setBotDials(
    step,
    world,
    options.dials ?? (step.state.ppTier < 3 ? BUILDER_EARLY_DIALS : BOT_DIALS.builder),
  );
  const best = bestSide((nodeId) => nodeValue(step.state, world, nodeId));
  answerForks(step, world, (sides, forkId) => {
    const forced = options.forkSides?.[forkId];
    return forced === undefined ? best(sides) : sides[forced === "first" ? 0 : 1];
  });
  return step;
}

function anchorTurtleTurn(state: GameState, world: World): BotStep {
  const step: BotStep = { state, actions: [] };
  const anchor = state.anchorCountryId;
  const anchorIndex = indexOf(world, anchor);
  dropSlots(step, world, (id) =>
    id === anchor ? Number.POSITIVE_INFINITY : fandomShare(step.state, world, id),
  );

  if (!step.state.focus.includes(anchor)) {
    attempt(step, world, { type: "assignFocus", slot: 0, countryId: anchor });
  }
  const neighbors = new Set(
    (world.derived[anchorIndex]?.proximity ?? []).map((i) => world.countries[i]?.id),
  );
  const nearby = countriesByExposure(step.state, world).filter((c) => neighbors.has(c.id));
  step.state.focus.forEach((id, slot) => {
    if (id !== null) return;
    for (const candidate of nearby) {
      if (step.state.focus.includes(candidate.id)) continue;
      if (attempt(step, world, { type: "assignFocus", slot, countryId: candidate.id })) break;
    }
  });

  const league = step.state.countries[anchorIndex]?.league;
  if (league && league.health !== "healthy") {
    if (!attempt(step, world, { type: "bailoutLeague", countryId: anchor })) {
      attempt(step, world, { type: "stepDownLeague", countryId: anchor });
    }
  }
  const current = step.state.countries[anchorIndex];
  const terms = current?.league
    ? promotionTerms(world, anchorIndex, current.league.tier, step.state)
    : null;
  const hardcore = current?.fans[PLAYER_INDEX]?.hardcore ?? 0;
  if (
    current?.league &&
    current.league.health === "healthy" &&
    terms &&
    hardcore >= terms.hardcoreNeeded * TURTLE_MARGIN
  ) {
    attempt(step, world, { type: "promoteLeague", countryId: anchor });
  }

  backStars(step, world, seatPrice(step.state, world, SEAT_RESERVE_QUARTERS));
  buildVenues(step, world, VENUE_FULL.other, VENUE_RESERVE_QUARTERS.other);
  signDeals(step, world);
  negotiate(step, world, AGREEMENT_RISK.anchorTurtle);
  runChampionship(step, world);
  runBudget(step, world, reserves(step.state, world, BUILDER_RESERVE_BAILOUTS).fund);
  setBotDials(step, world, BOT_DIALS["anchor-turtle"]);
  answerForks(
    step,
    world,
    bestSide((nodeId) => nodeValue(step.state, world, nodeId, anchorIndex)),
  );
  return step;
}

/** How much reach a node adds: media and language spread plus casual conversion amounts. */
function reachScore(world: World, nodeId: string): number {
  return growthNode(world, nodeId).effects.reduce((sum, effect) => {
    const reach =
      effect.type === "casualConversion" ||
      (effect.type === "spreadChannel" && effect.channel !== "proximity");
    return reach ? sum + effect.amount : sum;
  }, 0);
}

function mediaRushTurn(state: GameState, world: World): BotStep {
  const exposure = computeExposure(state, world);
  const byMarket = world.countries
    .map((country, index) => ({
      id: country.id,
      market: world.derived[index]?.mediaMarket ?? 0,
      exposure: exposure[index]?.organic ?? 0,
    }))
    .sort((a, b) => b.market - a.market || b.exposure - a.exposure);
  const step = spreadFocus(state, world, byMarket, true);
  manageLeagues(step, world);

  backStars(step, world, seatPrice(step.state, world, SEAT_RESERVE_QUARTERS));
  buildVenues(step, world, VENUE_FULL.other, VENUE_RESERVE_QUARTERS.other);
  signDeals(step, world);
  negotiate(step, world, AGREEMENT_RISK.mediaRush);
  runChampionship(step, world);
  runBudget(step, world, reserves(step.state, world, BUILDER_RESERVE_BAILOUTS).fund);
  setBotDials(step, world, BOT_DIALS["media-rush"]);
  answerForks(
    step,
    world,
    bestSide((nodeId) => reachScore(world, nodeId) + 1e-12 * nodeValue(step.state, world, nodeId)),
  );
  return step;
}

/** The random bot's dice for this turn, derived from the campaign seed and turn only. */
function botRng(state: GameState) {
  const rng = xoroshiro128plus((state.seed * 1_000_003 + state.turn * 7_919) >>> 0);
  for (let i = 0; i < SEED_WARM_UP_DRAWS; i += 1) rng.next();
  return rng;
}

function randomBotTurn(state: GameState, world: World): BotStep {
  const step: BotStep = { state, actions: [] };
  const rng = botRng(state);
  while (step.state.tierTrack.slotsToDrop > 0) {
    const slot = uniformInt(rng, 0, step.state.focus.length - 1);
    if (!attempt(step, world, { type: "dropFocusSlot", slot })) break;
  }
  if (uniformFloat64(rng) >= RANDOM_ACTION_CHANCE) return step;

  const country = world.countries[uniformInt(rng, 0, world.countries.length - 1)];
  if (!country) return step;
  const kind = uniformInt(rng, 0, 4);
  // Random dials: one track at 40%, the others at 20%.
  const leaning = GROWTH_TRACKS[uniformInt(rng, 0, GROWTH_TRACKS.length - 1)];
  const dials = Object.fromEntries(
    GROWTH_TRACKS.map((track) => [track, track === leaning ? 40 : 20]),
  ) as Record<GrowthCategory, number>;
  const action: Action =
    kind === 0
      ? {
          type: "assignFocus",
          slot: uniformInt(rng, 0, step.state.focus.length - 1),
          countryId: country.id,
        }
      : kind === 1
        ? { type: "promoteLeague", countryId: country.id }
        : kind === 2
          ? { type: "stepDownLeague", countryId: country.id }
          : kind === 3
            ? { type: "bailoutLeague", countryId: country.id }
            : { type: "setDials", dials };
  attempt(step, world, action);
  return step;
}

export function greedySpread(state: GameState, world: World): BotStep {
  return afterEvents(answerEvents(state, world, EVENT_WEIGHTS.greedy, 0), (s) =>
    greedySpreadTurn(s, world),
  );
}

export function builder(
  state: GameState,
  world: World,
  options: BotOptions = { amend: true },
): BotStep {
  return afterEvents(
    answerEvents(state, world, EVENT_WEIGHTS.builder, BUILDER_RESERVE_BAILOUTS, options.amend),
    (s) => builderTurn(s, world, options),
  );
}

export function anchorTurtle(state: GameState, world: World): BotStep {
  return afterEvents(
    answerEvents(state, world, EVENT_WEIGHTS.turtle, TURTLE_RESERVE_BAILOUTS),
    (s) => anchorTurtleTurn(s, world),
  );
}

export function mediaRush(state: GameState, world: World): BotStep {
  return afterEvents(
    answerEvents(state, world, EVENT_WEIGHTS.media, BUILDER_RESERVE_BAILOUTS),
    (s) => mediaRushTurn(s, world),
  );
}

/** The random bot's answers: a uniformly random legal choice per decision, on separate dice. */
function randomEvents(state: GameState, world: World): BotStep {
  const step: BotStep = { state, actions: [] };
  const rng = xoroshiro128plus((state.seed * 2_000_029 + state.turn * 6_007) >>> 0);
  for (let i = 0; i < SEED_WARM_UP_DRAWS; i += 1) rng.next();
  for (const event of state.events.pending) {
    const card = world.events.cards.find((c) => c.id === event.templateId);
    if (card?.kind !== "decision") continue;
    const legal = card.choices.filter(
      (choice) =>
        checkAction(step.state, world, {
          type: "chooseEvent",
          eventId: event.id,
          choiceId: choice.id,
        }) === null,
    );
    const choice = legal[uniformInt(rng, 0, Math.max(0, legal.length - 1))];
    if (choice)
      attempt(step, world, { type: "chooseEvent", eventId: event.id, choiceId: choice.id });
  }
  return step;
}

export function randomBot(state: GameState, world: World): BotStep {
  return afterEvents(randomEvents(state, world), (s) => randomBotTurn(s, world));
}

export function runBot(
  bot: BotId,
  state: GameState,
  world: World,
  options: BotOptions = { amend: true },
): BotStep {
  switch (bot) {
    case "greedy-spread":
      return greedySpread(state, world);
    case "builder":
      return builder(state, world, options);
    case "anchor-turtle":
      return anchorTurtle(state, world);
    case "media-rush":
      return mediaRush(state, world);
    case "random":
      return randomBot(state, world);
    case "none":
      return { state, actions: [] };
  }
}
