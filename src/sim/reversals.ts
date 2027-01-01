import { LEAGUE_TIERS, OTHER_SPORT_ID, type ReversalCause } from "../content";
import { yearOfQuarter } from "./calendar";
import { rivalPush } from "./life-stories";
import { landmarks } from "./records";
import { createRngState, nextFloat, type Rng } from "./rng";
import {
  type Config,
  type CountryState,
  type GameState,
  type Landmark,
  PLAYER_INDEX,
  type Reversal,
  type ReversalAnswer,
  type ReversalChampionship,
  type ReversalMark,
  type ReversalsState,
  type World,
} from "./types";
import { venueCapacity } from "./venues";

// Reversals (GDD v1.49, tech plan 2.40 step 1). A reversal takes ground from the player in one
// region for years: another sport's triumph, the player's own success backfiring, or the wider
// world. Config `reversals` holds every number.
//   strength  0–1 in the starting country: builds over curve.buildQuarters, holds for
//             peakQuarters, fades over fadeQuarters, then the reversal is over
//   spreads   from spread.fromQuarter to untilQuarter, each neighbor rolls each quarter at
//             chancePerQuarter × its strongest link (a land border, a short sea crossing, the
//             same first language). A neighbor needs player fans to lose and, for a rival's
//             reversal, a real following for that sport. Its strength builds from its own arrival,
//             to spread.strength of the starting country's, and fades with it
//   does      in stepQuarter: lifts the rival's conversion (rivalSurge) and loosens the player's
//             hold (playerHold): lower conversion, higher casual churn, more hardcore turnover.
//             Casual fans are not exclusive, so the lift alone would take almost nothing
// Where two reversals meet, the stronger one counts; they never add up. Rolls come from the
// reversals' own random stream, so the world's random sequence never depends on them. When one
// starts, and which, is src/sim/reversal-starts.ts; `startReversal` forces one (tests, the runner).

const REVERSALS_STREAM = 0x1f83_d9ab;

export function newReversals(seed: number): ReversalsState {
  return {
    rng: createRngState((seed ^ REVERSALS_STREAM) >>> 0),
    nextId: 1,
    running: [],
    quietSince: 0,
    championships: [],
    marks: [],
  };
}

/** The curve's quarters at a reversal's pace: a campaign's first ones are shorter (GDD v1.57). */
export function pacedCurve(config: Config, pace: number): Config["reversals"]["curve"] {
  const { buildQuarters, peakQuarters, fadeQuarters } = config.reversals.curve;
  return {
    buildQuarters: Math.max(1, Math.round(buildQuarters * pace)),
    peakQuarters: Math.round(peakQuarters * pace),
    fadeQuarters: Math.max(1, Math.round(fadeQuarters * pace)),
  };
}

/** Quarters from a reversal's start to its end. */
export function reversalLength(config: Config, pace = 1): number {
  const { buildQuarters, peakQuarters, fadeQuarters } = pacedCurve(config, pace);
  return buildQuarters + peakQuarters + fadeQuarters;
}

/** How long a focus answer holds its slot: as long as the reversal builds. */
export function focusQuarters(config: Config, pace: number): number {
  return Math.round(config.reversals.answers.focusQuarters * pace);
}

/** Strength in the starting country in the quarter `elapsed` quarters after the start (0 first). */
export function reversalCurve(elapsed: number, config: Config, pace = 1): number {
  const { buildQuarters, peakQuarters, fadeQuarters } = pacedCurve(config, pace);
  if (elapsed < 0) return 0;
  const built = Math.min(1, (elapsed + 1) / buildQuarters);
  const fading = elapsed + 1 - buildQuarters - peakQuarters;
  return fading <= 0 ? built : Math.max(0, 1 - fading / fadeQuarters);
}

/** A reversal's strength (0–1) in a country in the quarter played from `quarter`. */
export function reversalStrength(
  reversal: Reversal,
  countryId: string,
  quarter: number,
  config: Config,
): number {
  const whole =
    reversalCurve(quarter - reversal.startQuarter, config, reversal.pace) *
    (1 - answerSaves(reversal.answer, config));
  if (countryId === reversal.countryId) return whole;
  const reached = reversal.reached.find((r) => r.countryId === countryId);
  if (!reached || quarter < reached.quarter) return 0;
  const arrived = (quarter - reached.quarter + 1) / pacedCurve(config, reversal.pace).buildQuarters;
  return (
    config.reversals.spread.strength *
    Math.min(whole, arrived * (1 - answerSaves(reversal.answer, config)))
  );
}

type Reversing = Pick<GameState, "reversals" | "quarter" | "lifeStories">;

/** The strongest reversal in a country, among those `matches` accepts. */
function strongest(
  state: Reversing,
  world: World,
  countryId: string,
  matches: (from: { sportId: string | null }) => boolean,
): number {
  let best = 0;
  for (const reversal of state.reversals.running)
    if (matches(reversal))
      best = Math.max(
        best,
        // Someone's story softens or strengthens it (GDD v1.49, step 6).
        rivalPush(state, countryId, reversal.sportId) *
          reversalStrength(reversal, countryId, state.quarter, world.config),
      );
  // A scar's strength never fades (tech plan 2.40 step 3).
  for (const mark of state.reversals.marks)
    if (mark.countryId === countryId && mark.kind === "scar" && matches(mark))
      best = Math.max(best, world.config.reversals.marks.scarStrength);
  return best;
}

/** The share an answer takes off a reversal's strength; nothing once the player pulled out. */
export function answerSaves(answer: ReversalAnswer | null, config: Config): number {
  if (!inForce(answer)) return 0;
  const { saves, lateSaves } = config.reversals.answers;
  return (answer.late ? lateSaves : saves)[answer.kind === "money" ? "money" : "attention"];
}

function inForce(answer: ReversalAnswer | null): answer is ReversalAnswer {
  return answer !== null && answer.pulledOut === null;
}

/** Whether a running answer holds the focus slot in a country (it cannot be moved or dropped). */
export function focusHeld(
  state: Pick<GameState, "reversals" | "quarter">,
  world: World,
  countryId: string | null,
): boolean {
  const { lateCost } = world.config.reversals.answers;
  return state.reversals.running.some(
    ({ answer, pace, countryId: home }) =>
      inForce(answer) &&
      answer.kind === "focus" &&
      home === countryId &&
      state.quarter <
        answer.quarter + focusQuarters(world.config, pace) * (answer.late ? lateCost : 1),
  );
}

/**
 * The flagship seasons a flagship answer opens abroad, or its stars spend away: one, or for a late
 * flagship answer lateCost of them (a late players answer sends more stars instead).
 */
function answerSeasons(answer: ReversalAnswer, world: World): number[] {
  const first = answer.season;
  if (first === null) return [];
  const { lateCost } = world.config.reversals.answers;
  const seasons = answer.kind === "flagship" && answer.late ? lateCost : 1;
  return Array.from({ length: seasons }, (_, i) => first + i);
}

/** Whether the flagship opens a season abroad for a reversal's answer. */
export function openingMonthAway(
  state: Pick<GameState, "reversals">,
  world: World,
  season: number,
): boolean {
  return state.reversals.running.some(
    ({ answer }) =>
      inForce(answer) &&
      answer.kind === "flagship" &&
      answerSeasons(answer, world).includes(season),
  );
}

/** The stars away from their clubs for a flagship season. */
export function playersAway(
  state: Pick<GameState, "reversals">,
  world: World,
  season: number,
): number[] {
  return state.reversals.running.flatMap(({ answer }) =>
    inForce(answer) && answerSeasons(answer, world).includes(season) ? answer.playerIds : [],
  );
}

/** The years whose rule change a rule answer uses up: its own, and the next if given late. */
export function heldRuleYears(answer: ReversalAnswer, world: World): number[] {
  const year = yearOfQuarter(answer.quarter, world.config);
  const years = answer.late ? world.config.reversals.answers.lateCost : 1;
  return Array.from({ length: years }, (_, i) => year + i);
}

/** Whether a rule answer uses up this year's rule change. */
export function ruleYearHeld(
  state: Pick<GameState, "reversals" | "quarter">,
  world: World,
): boolean {
  const year = yearOfQuarter(state.quarter, world.config);
  return state.reversals.running.some(
    ({ answer }) =>
      inForce(answer) && answer.kind === "rule" && heldRuleYears(answer, world).includes(year),
  );
}

/** On rivals' pull on the player's hardcore fans in a country: less where a rivalry was left. */
export function rivalryShelter(
  state: Pick<GameState, "reversals">,
  world: World,
  countryId: string,
): number {
  const held = state.reversals.marks.some((m) => m.countryId === countryId && m.kind === "rivalry");
  return held ? 1 - world.config.reversals.marks.rivalryShelter : 1;
}

/** Multipliers on a rival's conversion in a country from its own reversals there. */
export function rivalSurge(
  state: Reversing,
  world: World,
  countryId: string,
  sportId: string,
): { casual: number; hardcore: number } {
  const strength = strongest(state, world, countryId, (r) => r.sportId === sportId);
  const { casualConversionBoost, hardcoreConversionBoost } = world.config.reversals.rival;
  return {
    casual: 1 + casualConversionBoost * strength,
    hardcore: 1 + hardcoreConversionBoost * strength,
  };
}

/** Multipliers on the player's own rates in a country while reversals run there (1 = none). */
export interface PlayerHold {
  casualConversion: number;
  casualChurn: number;
  hardcoreConversion: number;
  turnover: number;
}

export function playerHold(state: Reversing, world: World, countryId: string): PlayerHold {
  const strength = strongest(state, world, countryId, () => true);
  const hold = world.config.reversals.player;
  return {
    casualConversion: 1 - hold.casualConversionCut * strength,
    casualChurn: 1 + hold.casualChurnBoost * strength,
    hardcoreConversion: 1 - hold.hardcoreConversionCut * strength,
    turnover: 1 + hold.turnoverBoost * strength,
  };
}

/** A country a reversal could spread to, by content index, and its strongest link (0–1). */
export interface ReversalNeighbor {
  index: number;
  countryId: string;
  link: number;
}

/**
 * A country's neighbors for a reversal, in content order: land borders, short sea crossings (the
 * spread model's sea links; an island country has no other neighbor) and the same first language.
 * Second languages do not count: English is one nearly everywhere.
 */
export function reversalNeighbors(world: World, countryId: string): ReversalNeighbor[] {
  const { links } = world.config.reversals.spread;
  const from = world.countries.find((country) => country.id === countryId);
  if (!from) throw new Error(`No country "${countryId}"`);
  return world.countries.flatMap((country, index) => {
    if (country.id === countryId) return [];
    const land = from.neighbors.includes(country.id) || country.neighbors.includes(countryId);
    const sea = from.seaLinks.includes(country.id) || country.seaLinks.includes(countryId);
    const language = from.languages.primary === country.languages.primary;
    const link = Math.max(
      land ? links.land : 0,
      sea ? links.sea : 0,
      language ? links.language : 0,
    );
    return link > 0 ? [{ index, countryId: country.id, link }] : [];
  });
}

/** What the causes' facts are read from: the world as a quarter ends. */
export interface ReversalContext {
  state: Pick<
    GameState,
    "sports" | "focus" | "flagship" | "turn" | "genome" | "rivals" | "rivalLeagues"
  >;
  countries: readonly CountryState[];
  championships: readonly ReversalChampionship[];
  /** Quarters simulated so far. */
  quarter: number;
}

/** One sport's fans in a country, casual and hardcore. */
export function fansOf(country: CountryState | undefined, sportIndex: number): number {
  const fans = country?.fans[sportIndex];
  return (fans?.casual ?? 0) + (fans?.hardcore ?? 0);
}

/** One sport's fans as a share of a country's people. */
function shareOf(context: ReversalContext, world: World, index: number, sportId: string): number {
  const s = context.state.sports.findIndex((sport) => sport.id === sportId);
  return fansOf(context.countries[index], s) / (world.countries[index]?.population ?? 1);
}

/** A small country with a league that neither a focus slot nor the seat is in. */
function overlookedSmall(context: ReversalContext, world: World, index: number): boolean {
  const country = context.countries[index];
  return (
    !!country?.league &&
    (world.countries[index]?.population ?? 0) <=
      world.config.reversals.facts.ignoredSmall.maxPopulation &&
    !context.state.focus.includes(country.countryId) &&
    context.state.flagship.countryId !== country.countryId
  );
}

/**
 * Whether a cause's story is true in a country now (GDD v1.49: only true facts). Causes about a
 * rival ask for one; the starting country must also hold enough player fans (reversal-starts.ts).
 */
export function causeHolds(
  causeId: ReversalCause,
  context: ReversalContext,
  world: World,
  index: number,
  sportId: string | null,
): boolean {
  const { facts } = world.config.reversals;
  const country = context.countries[index];
  const mine = country?.fans[PLAYER_INDEX];
  if (!country || !mine) return false;
  const rivalShare = sportId === null ? 0 : shareOf(context, world, index, sportId);
  /** An edition of the rival's championship held lately that fits. */
  const lately = (fits: (edition: ReversalChampionship) => boolean) =>
    context.championships.some(
      (edition) =>
        edition.sportId === sportId &&
        context.quarter - edition.quarter < facts.championshipQuarters &&
        fits(edition),
    );
  switch (causeId) {
    // A baseball star needs a country with baseball.
    case "generational-star":
      return rivalShare >= facts.star.minRivalShare;
    case "home-championship":
      return lately((e) => e.championId === country.countryId && e.hostId === country.countryId);
    case "underdog-run":
      return lately((e) => e.underdogId === country.countryId);
    // A series about a rival club: the sport is followed and the country makes television.
    case "hit-series":
      return (
        rivalShare >= facts.hitSeries.minRivalShare &&
        (world.derived[index]?.mediaMarket ?? 0) >= facts.hitSeries.minMediaMarket
      );
    // Played by many, followed closely by few.
    case "street-version": {
      const { minFanShare, maxHardcoreOfFans } = facts.streetVersion;
      const fans = mine.casual + mine.hardcore;
      return (
        fans >= minFanShare * (world.countries[index]?.population ?? 1) &&
        mine.hardcore <= maxHardcoreOfFans * fans
      );
    }
    // A generation has grown up with the league.
    case "parents-sport":
      return (
        !!country.league &&
        context.quarter - country.league.formedQuarter >= facts.parentsSport.minLeagueQuarters
      );
    case "ignored-small-countries":
      return overlookedSmall(context, world, index);
    // Started only by someone's story (story-turns.ts), never drawn.
    case "one-of-yours":
      return false;
    // Hosted lately; a host who won has a better story.
    case "host-country":
      return lately((e) => e.hostId === country.countryId && e.championId !== country.countryId);
    // A game long enough to be cut short.
    case "short-format":
      return (
        rivalShare >= facts.shortFormat.minRivalShare &&
        context.state.rivals.some((r) => r.sportId === sportId && r.genome.matchLength !== "short")
      );
    // Two big rivals at peace there: told about the bigger.
    case "shared-season":
      return (
        rivalShare >= facts.sharedSeason.minRivalShare &&
        context.state.sports.some((other) => {
          if (other.kind !== "rival" || other.id === sportId) return false;
          const share = shareOf(context, world, index, other.id);
          const fighting = country.contests.some(
            (front) =>
              front.level !== "none" &&
              [front.sportId, front.targetId].every((id) => id === sportId || id === other.id),
          );
          return !fighting && share >= facts.sharedSeason.minRivalShare && share <= rivalShare;
        })
      );
    // One club keeps winning the flagship, seen from abroad.
    case "one-winner": {
      const { titles, seasons } = facts.oneWinner;
      const lastSeasons = context.state.flagship.seasons.slice(-seasons);
      const champion = lastSeasons.at(-1)?.championId;
      return (
        !!country.league &&
        context.state.flagship.countryId !== country.countryId &&
        lastSeasons.filter((s) => s.championId === champion).length >= titles
      );
    }
    // A long flagship season on top of a full league of its own.
    case "too-many-matches": {
      const { minMatches, minTier } = facts.manyMatches;
      const played = context.state.flagship.seasons.at(-1)?.standings[0]?.played ?? 0;
      return (
        !!country.league &&
        LEAGUE_TIERS.indexOf(country.league.tier) >= LEAGUE_TIERS.indexOf(minTier) &&
        played >= minMatches
      );
    }
    // An outdoor game in a hot country.
    case "hot-summers":
      return (
        ["grass", "street"].includes(context.state.genome.surface) &&
        facts.hotSummers.climates.some((climate) => climate === world.countries[index]?.climate)
      );
    // A game that needs room in a country of cities.
    case "no-space":
      return (
        context.state.genome.footprint !== "small" &&
        context.state.genome.surface !== "street" &&
        (world.countries[index]?.urbanShare ?? 0) >= facts.noSpace.minUrbanShare
      );
    // There is something old to revive.
    case "folk-game":
      return shareOf(context, world, index, OTHER_SPORT_ID) >= facts.folkGame.minOtherShare;
    // Rules that are not simple.
    case "hard-to-follow":
      return context.state.genome.complexity !== "simple";
    // The rival's league there pays better: it stands above the player's.
    case "paid-elsewhere": {
      const theirs = context.state.rivalLeagues.find(
        (league) => league.countryId === country.countryId && league.sportId === sportId,
      );
      return (
        !!country.league &&
        !!theirs &&
        rivalShare >= facts.star.minRivalShare &&
        LEAGUE_TIERS.indexOf(theirs.tier) > LEAGUE_TIERS.indexOf(country.league.tier)
      );
    }
    // The seat turns hardcore fans away.
    case "sold-out":
      return (
        !!country.league &&
        context.state.flagship.countryId === country.countryId &&
        mine.hardcore > venueCapacity(world, index, country.league.venue.level)
      );
    // Schools pick a sport that is there to pick, where the player runs no youth program.
    case "schools-choose-another":
      return (
        !!country.league &&
        country.league.youth.level === 0 &&
        rivalShare >= facts.schools.minRivalShare
      );
  }
}

/** Whether a reversal can reach a neighbor: player fans to lose, and a story that carries. */
function canReach(
  context: ReversalContext,
  world: World,
  index: number,
  causeId: string,
  sportId: string | null,
): boolean {
  if (fansOf(context.countries[index], PLAYER_INDEX) === 0) return false;
  if (causeId === "ignored-small-countries") return overlookedSmall(context, world, index);
  // Heat and crowded cities stop where they are not true.
  if (causeId === "hot-summers" || causeId === "no-space")
    return causeHolds(causeId, context, world, index, null);
  return (
    sportId === null ||
    shareOf(context, world, index, sportId) >= world.config.reversals.spread.minRivalShare
  );
}

/**
 * The player's fans a reversal starting in a country would put at stake: that country's, and as
 * many neighbors' as it can reach, taken at their average (which it reaches is up to the rolls).
 */
export function reversalRegion(
  context: ReversalContext,
  world: World,
  index: number,
  causeId: string,
  sportId: string | null,
  neighbors: readonly ReversalNeighbor[],
): number {
  const reachable = neighbors
    .filter((n) => canReach(context, world, n.index, causeId, sportId))
    .map((n) => fansOf(context.countries[n.index], PLAYER_INDEX));
  const home = fansOf(context.countries[index], PLAYER_INDEX);
  if (reachable.length === 0) return home;
  const mean = reachable.reduce((sum, fans) => sum + fans, 0) / reachable.length;
  return home + mean * Math.min(world.config.reversals.spread.maxNeighbors, reachable.length);
}

export interface ReversalStart {
  /** A cause in config `reversals.causes`. */
  causeId: ReversalCause;
  /** The rival it is about; null for a cause without one. */
  sportId: string | null;
  countryId: string;
}

/** The player's fans a reversal puts at stake now. */
function stakeNow(state: GameState, world: World, reversal: Reversal): number {
  const { countryId, causeId, sportId } = reversal;
  const context = {
    state,
    countries: state.countries,
    championships: state.reversals.championships,
    quarter: state.quarter,
  };
  const index = world.countries.findIndex((country) => country.id === countryId);
  const neighbors = reversalNeighbors(world, countryId);
  return reversalRegion(context, world, index, causeId, sportId, neighbors);
}

/** Whether a reversal came by the draw; one a personal story started leaves the draw as it was. */
export function drawnReversal(reversal: Pick<Reversal, "causeId">, world: World): boolean {
  return world.config.reversals.causes.some((c) => c.id === reversal.causeId && c.weight > 0);
}

/** Starts a reversal now, whatever the world looks like: tests and the runner force one here. */
export function startReversal(state: GameState, world: World, start: ReversalStart): GameState {
  const { reversals } = state;
  const reversal: Reversal = {
    id: reversals.nextId,
    causeId: start.causeId,
    sportId: start.sportId,
    countryId: start.countryId,
    startQuarter: state.quarter,
    pace: 1,
    reached: [],
    answer: null,
  };
  const problems = reversalProblems(reversal, state, world);
  if (problems.length > 0) throw new Error(`Cannot start a reversal: ${problems.join("; ")}`);
  return {
    ...state,
    reversals: {
      ...reversals,
      nextId: reversals.nextId + 1,
      running: [...reversals.running, reversal],
      quietSince: drawnReversal(reversal, world) ? state.quarter : reversals.quietSince,
    },
    landmarks: [
      ...state.landmarks,
      landmarks.reversalStarted(
        state.turn,
        state.quarter,
        reversal,
        stakeNow(state, world, reversal),
      ),
    ],
  };
}

/**
 * The running reversals at the end of a quarter: finished ones end, the rest may spread to
 * neighbors. Rolls only while one is spreading.
 */
export function advanceReversals(
  context: ReversalContext,
  world: World,
  reversals: ReversalsState,
  rng: Rng,
): { reversals: ReversalsState; landmarks: Landmark[] } {
  if (reversals.running.length === 0) return { reversals, landmarks: [] };
  const { quarter } = context;
  const { turn } = context.state;
  const { spread } = world.config.reversals;
  const found: Landmark[] = [];
  const running: Reversal[] = [];
  let marks = reversals.marks;
  for (const reversal of reversals.running) {
    const elapsed = quarter - reversal.startQuarter;
    const { pace } = reversal;
    if (elapsed >= reversalLength(world.config, pace)) {
      const kind = markLeft(reversal);
      const { countryId, sportId } = reversal;
      if (kind)
        marks = [
          ...marks.filter((mark) => mark.countryId !== countryId),
          { countryId, kind, sportId, quarter },
        ];
      found.push(landmarks.reversalEnded(turn, quarter, reversal, kind));
      continue;
    }
    if (elapsed === pacedCurve(world.config, pace).buildQuarters)
      found.push(landmarks.reversalTurned(turn, quarter, reversal));
    const room = spread.maxNeighbors - reversal.reached.length;
    const spreads =
      elapsed >= Math.round(spread.fromQuarter * pace) &&
      elapsed < Math.round(spread.untilQuarter * pace);
    if (!spreads || room <= 0) {
      running.push(reversal);
      continue;
    }
    const hits: { countryId: string; margin: number }[] = [];
    for (const { index, countryId, link } of reversalNeighbors(world, reversal.countryId)) {
      if (reversal.reached.some((r) => r.countryId === countryId)) continue;
      if (!canReach(context, world, index, reversal.causeId, reversal.sportId)) continue;
      const margin = nextFloat(rng) - spread.chancePerQuarter * link;
      if (margin < 0) hits.push({ countryId, margin });
    }
    // With more neighbors caught than places left, the clearest rolls take them.
    const caught = hits.sort((x, y) => x.margin - y.margin).slice(0, room);
    for (const { countryId } of caught)
      found.push(landmarks.reversalSpread(turn, quarter, reversal, countryId));
    const reached = [
      ...reversal.reached,
      ...caught.map(({ countryId }) => ({ countryId, quarter })),
    ];
    running.push(caught.length === 0 ? reversal : { ...reversal, reached });
  }
  const ended = reversals.running.some(
    (r) => drawnReversal(r, world) && !running.some((left) => left.id === r.id),
  );
  return {
    reversals: {
      ...reversals,
      running,
      quietSince: ended ? quarter : reversals.quietSince,
      marks,
    },
    landmarks: found,
  };
}

/** What a finished reversal leaves: a rivalry, a scar, or nothing if the player stepped in late. */
function markLeft({ answer }: Reversal): ReversalMark["kind"] | null {
  if (!inForce(answer)) return "scar";
  return answer.late ? null : "rivalry";
}

function reversalProblems(
  reversal: Reversal,
  state: Pick<GameState, "sports" | "quarter">,
  world: World,
): string[] {
  const problems: string[] = [];
  const known = (id: string) => world.countries.some((country) => country.id === id);
  const cause = world.config.reversals.causes.find((c) => c.id === reversal.causeId);
  if (!cause) problems.push(`unknown cause "${reversal.causeId}"`);
  else if (cause.rival !== (reversal.sportId !== null))
    problems.push(`cause "${cause.id}" ${cause.rival ? "needs a rival sport" : "has no rival"}`);
  if (
    reversal.sportId !== null &&
    !state.sports.some((sport) => sport.kind === "rival" && sport.id === reversal.sportId)
  )
    problems.push(`"${reversal.sportId}" is not a rival sport`);
  if (!known(reversal.countryId)) problems.push(`unknown country "${reversal.countryId}"`);
  if (reversal.startQuarter > state.quarter)
    problems.push(`starts at quarter ${reversal.startQuarter}, in the future`);
  const seen = new Set([reversal.countryId]);
  for (const reached of reversal.reached) {
    if (!known(reached.countryId)) problems.push(`reached unknown country "${reached.countryId}"`);
    if (seen.has(reached.countryId)) problems.push(`reached "${reached.countryId}" twice`);
    seen.add(reached.countryId);
    if (reached.quarter <= reversal.startQuarter || reached.quarter > state.quarter)
      problems.push(`reached "${reached.countryId}" at an impossible quarter ${reached.quarter}`);
  }
  return problems;
}

/** Every way the reversals state is invalid (invariants.ts). */
export function reversalsProblems(state: GameState, world: World): string[] {
  const { running, nextId, quietSince, championships, marks } = state.reversals;
  const problems: string[] = [];
  if (new Set(marks.map((mark) => mark.countryId)).size !== marks.length)
    problems.push("reversals left two marks on one country");
  for (const mark of marks)
    if (!world.countries.some((country) => country.id === mark.countryId))
      problems.push(`a reversal's mark is on unknown country "${mark.countryId}"`);
  if (quietSince > state.quarter)
    problems.push(`reversals quiet since quarter ${quietSince}, in the future`);
  for (const edition of championships) {
    const where = `${edition.sportId} championship at quarter ${edition.quarter}`;
    if (edition.quarter > state.quarter) problems.push(`${where}: in the future`);
    if (!state.sports.some((sport) => sport.kind === "rival" && sport.id === edition.sportId))
      problems.push(`${where}: not a rival sport`);
    for (const id of [edition.hostId, edition.championId, edition.runnerUpId, edition.underdogId])
      if (id !== null && !world.countries.some((country) => country.id === id))
        problems.push(`${where}: unknown country "${id}"`);
  }
  const ids = new Set<number>();
  for (const reversal of running) {
    const where = `reversal ${reversal.id}`;
    if (ids.has(reversal.id)) problems.push(`${where} is listed twice`);
    ids.add(reversal.id);
    if (reversal.id >= nextId) problems.push(`${where} is not below the next id ${nextId}`);
    problems.push(...reversalProblems(reversal, state, world).map((p) => `${where}: ${p}`));
  }
  return problems;
}
