import { startingRivalFanCounts } from "../content";
import { QUARTERS_PER_YEAR } from "./calendar";
import { fandomScore } from "./fandom";
import { leverMultipliers, type RivalGenome, similarity } from "./genome";
import { poachableHardcore, poachingRates } from "./poaching";
import {
  type Config,
  type CountryState,
  type Genome,
  OTHER_SPORT_ID,
  PLAYER_SPORT_ID,
  type SportState,
  type World,
} from "./types";

// One fan model for every sport (GDD v1.47 topic 1, build plan 2.38 step 2). Rivals convert,
// churn, spread and age by the player's rules (src/sim/quarter.ts): genome fit (their own
// genome), similarity to the strongest other sport in the country, exposure from their own fans
// over the same spread channels, and the player's base rates. A rival's media reach weighs each
// market it airs from by wealth (config `wealthLevels.levels[].mediaWeight`).
//
// The correction (topic 3 decisions 1–2): left alone, the model would move every sport away from
// the real 2026 shares, so each rival gets a multiplier per country on its casual and its
// hardcore conversion, solved at the starting state so the expected net flows are zero there:
//   casual   uninterested × casual rate × k_casual = casual × churn rate
//   hardcore (casual − churned) × hardcore rate × k_hardcore × share with no hardcore sport
//            = poached + aged out
// Where a rival had no 2026 fans, k is 0: it does not enter there (decided 2026-12-06 after
// measuring: its media reach saturates exposure nearly everywhere, so any positive correction there
// ran away; spread into new countries waits for its own mechanism). "Other sports" recruits hardcore
// fans straight from people with no hardcore sport at the rate that equals its 2026 poaching
// loss. The player is never corrected. The correction depends only on content: it is solved once
// per world and never saved.

export interface SportRates {
  /** uninterested → casual, before the correction and countermove boosts. */
  casualConversion: number;
  /** casual → uninterested. */
  casualChurn: number;
  /** casual → hardcore, before the share with no hardcore sport, the correction and boosts. */
  hardcoreConversion: number;
}

export interface Correction {
  casual: number;
  hardcore: number;
}

export interface FanCorrection {
  /** Per country, per sport index: a rival's correction (0 where it had no 2026 fans); null for
   * the player and "other". */
  rivals: (Correction | null)[][];
  /** Per country: "other sports"' recruiting rate from people with no hardcore sport. */
  otherRecruit: number[];
}

type Countries = readonly Pick<CountryState, "fans" | "defense" | "contests">[];

/** Each sport's genome by id: the player's and each rival's as the campaign has it. */
export function genomesById(genome: Genome, rivals: readonly RivalGenome[]): Map<string, Genome> {
  const map = new Map<string, Genome>([[PLAYER_SPORT_ID, genome]]);
  for (const rival of rivals) map.set(rival.sportId, rival.genome);
  return map;
}

const leverCache = new WeakMap<World, WeakMap<Genome, ReturnType<typeof leverMultipliers>[]>>();
/** A genome's levers in a country, cached per genome object (rival genomes change rarely). */
function leversFor(world: World, genome: Genome, countryIndex: number) {
  let byGenome = leverCache.get(world);
  if (!byGenome) {
    byGenome = new WeakMap();
    leverCache.set(world, byGenome);
  }
  let levers = byGenome.get(genome);
  if (!levers) {
    levers = [];
    byGenome.set(genome, levers);
  }
  let found = levers[countryIndex];
  if (!found) {
    found = leverMultipliers(world, genome, countryIndex);
    levers[countryIndex] = found;
  }
  return found;
}

/**
 * GDD Rival similarity, for any modeled sport: resembling the strongest other modeled sport in the
 * country (the player or a rival, by hardcore fans) eases casual conversion and crowds hardcore
 * conversion, scaled by how established that sport is.
 */
export function similarityFor(
  config: Config,
  sportIndex: number,
  fans: CountryState["fans"],
  sports: readonly SportState[],
  population: number,
  genomes: ReadonlyMap<string, Genome>,
): { casualFactor: number; hardcoreFactor: number } {
  let best = -1;
  let bestHardcore = 0;
  fans.forEach((other, index) => {
    if (index === sportIndex || sports[index]?.kind === "other") return;
    if (other.hardcore > bestHardcore) {
      best = index;
      bestHardcore = other.hardcore;
    }
  });
  const own = genomes.get(sports[sportIndex]?.id ?? "");
  const dominant = genomes.get(sports[best]?.id ?? "");
  if (best < 0 || !own || !dominant) return { casualFactor: 1, hardcoreFactor: 1 };
  const settings = config.similarity;
  const effective =
    similarity(own, dominant, config) *
    Math.min(1, bestHardcore / population / settings.fullEffectHardcoreShare);
  return {
    casualFactor: 1 + settings.casualFamiliarityBonus * effective,
    hardcoreFactor: 1 - settings.hardcoreCrowdingPenalty * effective,
  };
}

/**
 * A modeled sport's exposure in every country, from its own fans (GDD v1.47 topic 1.4): word of
 * mouth, then the proximity, language and media channels from every market where it has fans,
 * media weighted by the source market's wealth, capped as the player's is.
 */
export function sportExposure(countries: Countries, world: World, sportIndex: number): number[] {
  const { exposure: settings, fandomScore: score, wealthLevels } = world.config;
  const strengths = countries.map((country) => {
    const fans = country.fans[sportIndex];
    return fans ? fandomScore(fans.casual, fans.hardcore, score.casualWeight) : 0;
  });
  const mediaWeights = world.derived.map(
    (derived) => wealthLevels.levels[derived.wealthLevel]?.mediaWeight ?? 1,
  );
  return world.countries.map((country, target) => {
    let inbound = 0;
    for (const link of world.inbound[target] ?? []) {
      const strength = strengths[link.source] ?? 0;
      if (strength <= 0) continue;
      inbound +=
        strength * (link.proximity + link.language + link.media * (mediaWeights[link.source] ?? 1));
    }
    const local = settings.localWeight * (strengths[target] ?? 0);
    return Math.min(settings.cap, (local + inbound) / country.population);
  });
}

/** A rival's rates in one country, before the correction and its countermove boosts. */
export function rivalRates(
  world: World,
  sportIndex: number,
  countryIndex: number,
  fans: CountryState["fans"],
  sports: readonly SportState[],
  genomes: ReadonlyMap<string, Genome>,
  exposure: number,
): SportRates {
  const { config } = world;
  const base = config.dynamics.player;
  const genome = genomes.get(sports[sportIndex]?.id ?? "");
  const population = world.countries[countryIndex]?.population ?? 1;
  if (!genome) throw new Error(`No genome for sport #${sportIndex}`);
  const levers = leversFor(world, genome, countryIndex);
  const crowd = similarityFor(config, sportIndex, fans, sports, population, genomes);
  return {
    casualConversion:
      base.casualConversionRate *
      levers.accessibility *
      levers.affinity *
      crowd.casualFactor *
      exposure,
    casualChurn:
      base.casualChurnRate +
      base.casualDecayRate * (1 - Math.min(1, exposure / config.exposure.retentionSaturation)),
    hardcoreConversion:
      base.hardcoreConversionRate * levers.depth * levers.affinity * crowd.hardcoreFactor,
  };
}

/** Per-quarter turnover rate that compounds to the configured annual rate. */
export function quarterlyTurnoverRate(config: Config): number {
  return 1 - (1 - config.turnover.annualRate) ** (1 / QUARTERS_PER_YEAR);
}

/** The sports in campaign order: the player, the rivals as content lists them, then "other". */
export function campaignSports(world: World): SportState[] {
  return [
    { id: PLAYER_SPORT_ID, kind: "player" },
    ...world.rivals.map((rival): SportState => ({ id: rival.id, kind: "rival" })),
    { id: OTHER_SPORT_ID, kind: "other" },
  ];
}

/**
 * A rival's trend in a country (GDD v1.47 topic 3.3): its country override, else its continent's
 * rate; 0 for the player and "other".
 */
export function trendRate(world: World, sportId: string, countryIndex: number): number {
  const trends = world.rivals.find((rival) => rival.id === sportId)?.trends;
  const country = world.countries[countryIndex];
  if (!trends || !country) return 0;
  return trends.countries[country.id] ?? trends.continents[country.continent] ?? 0;
}

/**
 * How a fan share has moved after `years` whole in-game years of its trend: year y runs at rate ×
 * 0.5^(y ÷ half-life) (config `trends.halfLifeYears`), as the approved review projected it.
 */
export function trendMultiplier(rate: number, years: number, halfLifeYears: number): number {
  let multiplier = 1;
  for (let y = 0; y < years; y += 1) multiplier *= 1 + rate * 0.5 ** (y / halfLifeYears);
  return multiplier;
}

/**
 * The fans of one country, in campaign sport order, the player at nothing: the real 2026 fans
 * moved by `years` of each rival's trend (the projection; topic 3.3), never past the population.
 * "Other sports"' casual fans start where its poached fans would settle (its poaching loss ÷ the
 * churn rate), so it is at rest from the first quarter.
 */
export function startingFans(
  world: World,
  countryIndex: number,
  sports: readonly SportState[],
  years = 0,
): CountryState["fans"] {
  const country = world.countries[countryIndex];
  if (!country) throw new Error(`No country #${countryIndex}`);
  const { config } = world;
  const population = country.population;
  const fans = sports.map((sport) => {
    if (sport.kind === "player") return { sportId: sport.id, casual: 0, hardcore: 0 };
    if (sport.kind === "other") {
      const share = world.derived[countryIndex]?.otherHardcoreShare ?? 0;
      return { sportId: sport.id, casual: 0, hardcore: Math.floor(population * share) };
    }
    const counts = startingRivalFanCounts(population, country.startingRivalFans[sport.id]);
    if (years === 0) return { sportId: sport.id, ...counts };
    const m = trendMultiplier(
      trendRate(world, sport.id, countryIndex),
      years,
      config.trends.halfLifeYears,
    );
    const hardcore = Math.min(population, Math.round(counts.hardcore * m));
    return {
      sportId: sport.id,
      casual: Math.min(population - hardcore, Math.round(counts.casual * m)),
      hardcore,
    };
  });
  // Hardcore is exclusive: projected rivals never hold more than the people "other" leaves.
  const rivalHardcore = fans.reduce(
    (sum, f, s) => (sports[s]?.kind === "rival" ? sum + f.hardcore : sum),
    0,
  );
  const otherIndex = sports.findIndex((sport) => sport.kind === "other");
  const room = population - (fans[otherIndex]?.hardcore ?? 0);
  const fitted =
    rivalHardcore > room
      ? fans.map((f, s) =>
          sports[s]?.kind === "rival"
            ? { ...f, hardcore: Math.floor((f.hardcore * room) / rivalHardcore) }
            : f,
        )
      : fans;
  const rates = poachingRates(
    { fans: fitted, defense: [], contests: [] },
    sports,
    population,
    config,
  );
  const churn = config.dynamics.player.casualChurnRate;
  return fitted.map((f, s) => {
    if (sports[s]?.kind !== "other" || churn <= 0) return f;
    const poached = poachableHardcore(f.hardcore, population, config) * (rates[s] ?? 0);
    return { ...f, casual: Math.min(Math.round(poached / churn), population - f.hardcore) };
  });
}

const corrections = new WeakMap<World, Map<number, FanCorrection>>();

/**
 * The correction for a world in its `years`-th in-game year: solved at the projected shares that
 * year with no player (the real 2026 shares at 0), so the resting point follows the trends (GDD
 * v1.47 topic 3.3). Solved once per world and year, never saved.
 */
export function fanCorrection(world: World, years = 0): FanCorrection {
  let byYear = corrections.get(world);
  if (!byYear) {
    byYear = new Map();
    corrections.set(world, byYear);
  }
  const cached = byYear.get(years);
  if (cached) return cached;
  const result = solveCorrection(world, years);
  byYear.set(years, result);
  return result;
}

function solveCorrection(world: World, years: number): FanCorrection {
  const { config } = world;
  const sports = campaignSports(world);
  // No player: the 2026 world as the data has it.
  const genomes = new Map<string, Genome>(world.rivals.map((rival) => [rival.id, rival.genome]));
  const countries = world.countries.map((_country, index) => ({
    fans: startingFans(world, index, sports, years),
    defense: [],
    contests: [],
  }));
  const exposures = sports.map((sport, index) =>
    sport.kind === "rival" ? sportExposure(countries, world, index) : [],
  );
  const turnover = quarterlyTurnoverRate(config);

  const otherRecruit: number[] = [];
  const solved = countries.map(({ fans }, c): (Correction | null)[] => {
    const population = world.countries[c]?.population ?? 1;
    const totalHardcore = fans.reduce((sum, sport) => sum + sport.hardcore, 0);
    const unattached = population - totalHardcore;
    const unattachedShare = unattached / population;
    const poaching = poachingRates({ fans, defense: [], contests: [] }, sports, population, config);
    const floor = Math.ceil(config.turnover.floorShare * population);
    return sports.map((sport, s) => {
      const own = fans[s];
      if (!own || sport.kind === "player") return null;
      const poached = poachableHardcore(own.hardcore, population, config) * (poaching[s] ?? 0);
      if (sport.kind === "other") {
        otherRecruit[c] = unattached > 0 ? poached / unattached : 0;
        return null;
      }
      const rates = rivalRates(world, s, c, fans, sports, genomes, exposures[s]?.[c] ?? 0);
      // New ground (decided 2026-12-06): no entry where the sport had no 2026 fans.
      if (own.casual + own.hardcore === 0) return { casual: 0, hardcore: 0 };
      const lost = poached + Math.max(0, own.hardcore - poached - floor) * turnover;
      const uninterested = population - own.casual - own.hardcore;
      const casualIn = uninterested * rates.casualConversion;
      const hardcoreIn =
        own.casual * (1 - rates.casualChurn) * rates.hardcoreConversion * unattachedShare;
      return {
        casual: casualIn > 0 ? (own.casual * rates.casualChurn) / casualIn : 0,
        hardcore: hardcoreIn > 0 ? lost / hardcoreIn : 0,
      };
    });
  });

  return { rivals: solved, otherRecruit };
}
