import type { EventsContent } from "./events";
import type { AffinityAttributes } from "./genome";
import { AXIS_IDS } from "./genome-axes";
import type {
  Config,
  Country,
  Curve,
  FanShares,
  GenomeContent,
  GrowthTreeContent,
  IdentityContent,
  LeagueTierId,
  Names,
  OptionModifiers,
  Places,
  RivalSport,
  Sources,
  SportsContent,
} from "./schemas";
import {
  CLIMATES,
  type Climate,
  LEVERS,
  NUMERIC_ATTRIBUTES,
  type NumericAttribute,
} from "./schemas";

// Derives what the simulation reads from raw country content (GDD Country attributes): 0–1
// attribute scores via config curves, sport culture from starting fans, media market size, the
// "other sports" hardcore share, and the per-pair spread link strengths (GDD Spread Model).

/** Validated content before derivation. */
export interface WorldContent {
  countries: Country[];
  rivals: RivalSport[];
  otherSports: SportsContent["otherSports"];
  genome: GenomeContent;
  growthTree: GrowthTreeContent;
  events: EventsContent;
  identity: IdentityContent;
  names: Names;
  /** Real places per market, biggest first: where flagship clubs are based. */
  places: Places;
  sources: Sources;
  config: Config;
}

export interface CountryDerived extends AffinityAttributes {
  /** Hardcore share held by the passive "other sports" bucket at the start. */
  otherHardcoreShare: number;
  /** Indices of every proximity link (land borders and sea links, undirected). */
  proximity: number[];
  /** The market's wealth level, 0 (Shoestring) up (GDD v1.21). */
  wealthLevel: number;
  /** How strongly genome fit applies here: 1, or less in a giant market (GDD v1.21). */
  fitScale: number;
  /** The highest league tier the market can hold unless it has the seat (GDD v1.35). */
  maxTier: LeagueTierId;
}

/** Spread link strengths from one source into a target, per channel, before any modifiers. */
export interface SpreadLink {
  source: number;
  proximity: number;
  language: number;
  media: number;
}

/** Validated, static game content plus everything derived from it. Never changes in a campaign. */
export interface World extends WorldContent {
  /** Same order as countries. */
  derived: CountryDerived[];
  /** inbound[target]: every source with a nonzero link into it. */
  inbound: SpreadLink[][];
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** Turns a raw figure into a 0–1 score (config attributeCurves). */
export function applyCurve(curve: Curve, value: number): number {
  if (curve.type === "log") {
    if (value <= 0) return 0;
    return clamp01(
      (Math.log(value) - Math.log(curve.low)) / (Math.log(curve.high) - Math.log(curve.low)),
    );
  }
  return clamp01((value - curve.low) / (curve.high - curve.low));
}

/** Starting rival fan counts for a country. Shared by validation and campaign setup. */
export function startingRivalFanCounts(
  population: number,
  shares: FanShares | undefined,
): { casual: number; hardcore: number } {
  if (!shares) return { casual: 0, hardcore: 0 };
  return {
    casual: Math.floor(population * shares.casual),
    hardcore: Math.floor(population * shares.hardcore),
  };
}

export function otherHardcoreShare(country: Country, otherSports: WorldContent["otherSports"]) {
  return country.otherHardcoreShare ?? otherSports.hardcoreShareByContinent[country.continent];
}

/** The floor "other sports" never falls below in a country (GDD v1.45 topic 6). */
export function otherHardcoreFloor(country: Country, otherSports: WorldContent["otherSports"]) {
  return country.otherHardcoreFloor ?? otherSports.residualFloorByContinent[country.continent];
}

/**
 * The "other sports" share once rivals split out of it hold `splitHardcore` of a country (GDD
 * v1.45 topic 6): the share before less their hardcore, never below the floor, and the floor
 * never raises it above what it was. Shared by the loader's check, the --rivals sweep and
 * scripts/build-rival-fans.ts. Rounded to the precision content figures use.
 */
export function residualOtherShare(before: number, splitHardcore: number, floor: number): number {
  const share = Math.max(before - splitHardcore, Math.min(before, floor));
  return Math.round(share * 1e6) / 1e6;
}

/** Share of the population already hardcore about any sport (rivals + other) at the start. */
export function startingSportCulture(
  country: Country,
  otherSports: WorldContent["otherSports"],
): number {
  let share = otherHardcoreShare(country, otherSports);
  for (const fans of Object.values(country.startingRivalFans)) share += fans.hardcore;
  return share;
}

function deriveCountry(
  country: Country,
  content: WorldContent,
  indexOf: Map<string, number>,
): Omit<CountryDerived, "position"> {
  const { attributeCurves } = content.config;
  const wealth = applyCurve(attributeCurves.wealth, country.incomePerPerson);
  const links = new Set<number>();
  for (const id of [...country.neighbors, ...country.seaLinks]) {
    const index = indexOf.get(id);
    if (index !== undefined) links.add(index);
  }
  return {
    climate: country.climate,
    wealth,
    urbanDensity: applyCurve(attributeCurves.urbanDensity, country.urbanShare),
    sportCulture: clamp01(startingSportCulture(country, content.otherSports)),
    mediaMarket: applyCurve(attributeCurves.mediaMarket, country.population * wealth),
    otherHardcoreShare: otherHardcoreShare(country, content.otherSports),
    proximity: [...links].sort((a, b) => a - b),
    fitScale: Math.max(
      content.config.bigMarkets.minScale,
      Math.min(
        1,
        (content.config.bigMarkets.referencePopulation / country.population) **
          content.config.bigMarkets.fitExponent,
      ),
    ),
    maxTier:
      content.config.leagues.ceilings.find((band) => country.population < band.below)?.maxTier ??
      "professional",
    wealthLevel: content.config.wealthLevels.thresholds.filter(
      (threshold) => country.incomePerPerson >= threshold,
    ).length,
  };
}

const zeroPositions = (): Record<NumericAttribute, number> =>
  Object.fromEntries(NUMERIC_ATTRIBUTES.map((a) => [a, 0])) as Record<NumericAttribute, number>;

/**
 * Each country's position on every numeric attribute relative to the world (decided 2026-09-14):
 * (score − population-weighted world average) ÷ the largest distance from that average to any
 * country, so 0 is the average country and ±1 the most extreme. Numeric conditions are neutral at
 * the world's average country rather than at a fixed score.
 */
export function attributePositions(
  countries: readonly Record<NumericAttribute, number>[],
  populations: readonly number[],
): Record<NumericAttribute, number>[] {
  const total = populations.reduce((sum, p) => sum + p, 0);
  const out = countries.map(() => zeroPositions());
  for (const attribute of NUMERIC_ATTRIBUTES) {
    const scores = countries.map((c) => c[attribute]);
    const centre =
      total > 0 ? scores.reduce((sum, s, i) => sum + s * (populations[i] ?? 0), 0) / total : 0.5;
    const spread = Math.max(0, ...scores.map((s) => Math.abs(s - centre)));
    scores.forEach((s, i) => {
      const position = out[i];
      if (position) position[attribute] = spread > 0 ? (s - centre) / spread : 0;
    });
  }
  return out;
}

/**
 * Every genome option's climate conditions, centred on the world's people (decided 2026-09-21):
 * each climate delta less the population-weighted mean of that option's climate map, so the map
 * averages zero across the world. A climate condition then says where a sport does better or worse
 * than its own world average, never whether it thrives at all - the same thing `attributePositions`
 * does for numeric conditions, which are neutral at the average country by construction.
 *
 * Without this, geography was a flat handicap: the world's people are 45% tropical and 4% cold, so
 * an option asking for cold paid its penalty across almost everyone and collected its bonus almost
 * nowhere. The four options with the largest handicaps were the four that balance runs never chose
 * (ice, strength, long, continuous), and because an axis's top-quartile shares sum to one, their
 * dead weight is what pushed their neighbours past the dominance limit.
 */
export function centreClimateConditions(
  genome: GenomeContent,
  countries: readonly Country[],
): GenomeContent {
  const total = countries.reduce((sum, country) => sum + country.population, 0);
  if (total <= 0) return genome;
  const share = {} as Record<Climate, number>;
  for (const climate of CLIMATES) share[climate] = 0;
  for (const country of countries) share[country.climate] += country.population / total;

  const options = {} as GenomeContent["options"];
  for (const axis of AXIS_IDS) {
    const centred: Record<string, OptionModifiers> = {};
    for (const [option, modifiers] of Object.entries(genome.options[axis])) {
      const conditions = { ...modifiers.conditions };
      for (const lever of LEVERS) {
        const climate = conditions[lever]?.climate;
        if (!climate) continue;
        const mean = CLIMATES.reduce((sum, zone) => sum + share[zone] * (climate[zone] ?? 0), 0);
        if (mean === 0) continue;
        conditions[lever] = {
          ...conditions[lever],
          climate: Object.fromEntries(
            CLIMATES.map((zone) => [zone, (climate[zone] ?? 0) - mean]),
          ) as Record<Climate, number>,
        };
      }
      centred[option] = { ...modifiers, conditions };
    }
    options[axis] = centred;
  }
  return { ...genome, options };
}

/** Language channel link factor: 1 for shared primary spheres, scaled for secondary ones. */
export function languageLinkFactor(a: Country, b: Country, secondaryWeight: number): number {
  let best = 0;
  const spheres = (country: Country): [string, number][] => {
    const out: [string, number][] = [[country.languages.primary, 1]];
    if (country.languages.secondary) out.push([country.languages.secondary, secondaryWeight]);
    return out;
  };
  for (const [sphereA, weightA] of spheres(a)) {
    for (const [sphereB, weightB] of spheres(b)) {
      if (sphereA === sphereB) best = Math.max(best, weightA * weightB);
    }
  }
  return best;
}

function buildInboundLinks(content: WorldContent, derived: CountryDerived[]): SpreadLink[][] {
  const { spread } = content.config;
  const n = content.countries.length;
  const inbound: SpreadLink[][] = [];
  for (let target = 0; target < n; target += 1) {
    const targetCountry = content.countries[target];
    const targetDerived = derived[target];
    const links: SpreadLink[] = [];
    if (!targetCountry || !targetDerived) continue;
    for (let source = 0; source < n; source += 1) {
      if (source === target) continue;
      const sourceCountry = content.countries[source];
      const sourceDerived = derived[source];
      if (!sourceCountry || !sourceDerived) continue;

      // Proximity links are undirected: a link listed on either side counts for both.
      const adjacent =
        targetDerived.proximity.includes(source) || sourceDerived.proximity.includes(target);
      const proximity = adjacent ? spread.proximity.weight : 0;
      const language =
        spread.language.weight *
        languageLinkFactor(sourceCountry, targetCountry, spread.language.secondaryWeight);
      const bothLarge =
        sourceDerived.mediaMarket >= spread.media.minMarketScore &&
        targetDerived.mediaMarket >= spread.media.minMarketScore;
      const media = bothLarge
        ? spread.media.weight * sourceDerived.mediaMarket * targetDerived.mediaMarket
        : 0;
      if (proximity > 0 || language > 0 || media > 0) {
        links.push({ source, proximity, language, media });
      }
    }
    inbound.push(links);
  }
  return inbound;
}

/** Computes every derived value. Call again after changing config or countries. */
export function deriveWorld(content: WorldContent): World {
  const indexOf = new Map(content.countries.map((country, index) => [country.id, index]));
  const raw = content.countries.map((country) => deriveCountry(country, content, indexOf));
  const positions = attributePositions(
    raw,
    content.countries.map((country) => country.population),
  );
  const derived = raw.map(
    (country, i): CountryDerived => ({
      ...country,
      position: positions[i] ?? zeroPositions(),
    }),
  );
  const base: WorldContent = {
    countries: content.countries,
    rivals: content.rivals,
    otherSports: content.otherSports,
    genome: centreClimateConditions(content.genome, content.countries),
    growthTree: content.growthTree,
    events: content.events,
    identity: content.identity,
    names: content.names,
    places: content.places,
    sources: content.sources,
    config: content.config,
  };
  return { ...base, derived, inbound: buildInboundLinks(base, derived) };
}
