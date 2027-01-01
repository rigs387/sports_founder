import { QUARTERS_PER_YEAR, yearOfQuarter } from "./calendar";
import { careerShare, drawName, finalSeasonChance } from "./flagship";
import { landmarks } from "./records";
import { drawChampionship } from "./reversal-starts";
import { drawFinal } from "./rival-finals";
import { createRngState, nextFloat, type Rng, restoreRng, saveRng } from "./rng";
import { tournamentsStarting } from "./tournaments";
import type {
  CountryState,
  GameState,
  Landmark,
  ReversalChampionship,
  RivalFinal,
  RivalStar,
  RivalStarsState,
  SportState,
  World,
} from "./types";

// Rival stars (GDD v1.50 topic 3, build plan 2.41 step 4): invented people with a career and
// honors, no matches and no way to the player's sport. No rule may read them but the booms and slumps
// (swings.ts, GDD v1.57: a golden generation, a legend gone); with those off, a test plays a campaign
// with two different casts and no fan number moves. Numbers are config
// `rivalStars`; all rolls use their own random stream.
//   places   so many at once in each rival sport, by its size; born where the sport is strongest
//   careers  the flagship's rules (flagship.ts): the skill curve, its wobble, the final season
//   honors   a Player of the Year in every rival sport each year (skill × form), and the world
//            championship's MVP: the champion country's best star, or a new one who breaks through
//            there while the sport's least star fades away
//   winners  every edition, with its final (rival-finals.ts). Reversals draw theirs from reversals.start
//            (reversal-starts.ts) and are read here; the earlier ones are drawn on this stream, so
//            reversals keep their rolls
//   named    a "once-in-a-generation star" reversal is about one of them: the country's best if
//            young enough to build a decade on, else a new one. Its card says the best player in
//            the sport comes from there, so from then on that is true
//   legends  honor points at retirement: a landmark, and a toast in the player's markets

const RIVAL_STARS_STREAM = 0x9b05_688c;

type Honors = Pick<RivalStar, "mvpYears" | "awardYears">;

/** A star's honor points. */
export function honorPoints(star: Honors, world: World): number {
  const { mvp, award } = world.config.rivalStars.legend;
  return mvp * star.mvpYears.length + award * star.awardYears.length;
}

export const isLegend = (star: Honors, world: World): boolean =>
  honorPoints(star, world) >= world.config.rivalStars.legend.points;

/** The star a reversal is about, active or retired; null for none. */
export function reversalStar(
  state: Pick<GameState, "rivalStars">,
  reversalId: number,
): RivalStar | null {
  const { active, past } = state.rivalStars;
  return [...active, ...past].find((star) => star.reversalIds.includes(reversalId)) ?? null;
}

/** The rival stars while a turn's changes are made. */
interface Cast {
  world: World;
  countries: readonly CountryState[];
  sports: readonly SportState[];
  rng: Rng;
  nextId: number;
  active: RivalStar[];
  past: RivalStar[];
  championships: RivalStarsState["championships"];
  /** Names in use elsewhere (the player's own players). */
  otherNames: readonly string[];
  legends: RivalStar[];
}

const clampSkill = (value: number, world: World) => {
  const { min, max } = world.config.flagship.players.skill;
  return Math.min(max, Math.max(min, value));
};

const inSport = (cast: Cast, sportId: string) => cast.active.filter((s) => s.sportId === sportId);

/** Best first; ties by age in the cast, so nothing depends on list order. */
const bySkill = (a: RivalStar, b: RivalStar) => b.skill - a.skill || a.id - b.id;

/** Where a new star is born: hardcore share × hardcore fans ^ sizePower. Null with no fans left. */
function drawBirthCountry(cast: Cast, sportId: string): string | null {
  const s = cast.sports.findIndex((sport) => sport.id === sportId);
  const weights = cast.countries.map((country, i) => {
    const hardcore = country.fans[s]?.hardcore ?? 0;
    const population = cast.world.countries[i]?.population ?? 1;
    return (hardcore / population) * hardcore ** cast.world.config.rivalStars.sizePower;
  });
  let roll = nextFloat(cast.rng) * weights.reduce((sum, w) => sum + w, 0);
  let last: string | null = null;
  for (const [i, weight] of weights.entries()) {
    if (weight <= 0) continue;
    last = cast.countries[i]?.countryId ?? last;
    roll -= weight;
    if (roll < 0) break;
  }
  return last;
}

/** A new star of `year`; `age` is the range their age is drawn from. */
function bear(
  cast: Cast,
  sportId: string,
  countryId: string,
  year: number,
  ages: { min: number; max: number },
  lift = 0,
): RivalStar {
  const { world, rng } = cast;
  const { peakSkill } = world.config.flagship.players;
  const age = ages.min + Math.floor(nextFloat(rng) * (ages.max - ages.min + 1));
  const lean = world.config.rivalStars.peakLift + lift;
  const peak = clampSkill(
    peakSkill.mean + lean + peakSkill.spread * (2 * nextFloat(rng) - 1),
    world,
  );
  const taken = new Set([
    ...cast.otherNames,
    ...cast.active.map((star) => star.name),
    ...cast.past.map((star) => star.name),
  ]);
  const star: RivalStar = {
    id: cast.nextId,
    sportId,
    countryId,
    name: drawName(world, rng, countryId, taken),
    bornYear: year - age,
    sinceYear: year,
    peakSkill: peak,
    skill: clampSkill(peak * careerShare(age, world), world),
    finalSeason: false,
    mvpYears: [],
    awardYears: [],
    reversalIds: [],
    leftYear: null,
  };
  cast.nextId += 1;
  cast.active.push(star);
  return star;
}

/** A star's last year was `year`: off the active list, on record, and a legend if they earned it. */
function leave(cast: Cast, star: RivalStar, year: number): void {
  const gone = { ...star, leftYear: year };
  cast.active = cast.active.filter((s) => s.id !== star.id);
  cast.past.push(gone);
  if (isLegend(gone, cast.world)) cast.legends.push(gone);
}

/** A star born for a moment: with no place free, the sport's least star fades away first. */
function breakThrough(
  cast: Cast,
  sportId: string,
  countryId: string,
  year: number,
  runningReversals: ReadonlySet<number>,
): RivalStar {
  const { world } = cast;
  const { places, breakthroughLift } = world.config.rivalStars;
  const here = inSport(cast, sportId);
  if (here.length >= (places[sportId] ?? 0)) {
    // Never the star a reversal is running on, unless there is nobody else.
    const free = here.filter((s) => !s.reversalIds.some((id) => runningReversals.has(id)));
    const least = [...(free.length > 0 ? free : here)].sort(
      (a, b) => honorPoints(a, world) - honorPoints(b, world) || a.skill - b.skill || a.id - b.id,
    )[0];
    if (least) leave(cast, least, year);
  }
  const { age } = world.config.flagship.players.replacement;
  return bear(cast, sportId, countryId, year, age, breakthroughLift);
}

/** Every open place filled: at the start by stars of every age, later by young ones. */
function fillPlaces(cast: Cast, year: number, young: boolean): void {
  const { rivalStars, flagship } = cast.world.config;
  const ages = young ? flagship.players.replacement.age : flagship.players.foundingAge;
  for (const sport of cast.sports) {
    if (sport.kind !== "rival") continue;
    while (inSport(cast, sport.id).length < (rivalStars.places[sport.id] ?? 0)) {
      const countryId = drawBirthCountry(cast, sport.id);
      if (countryId === null) break;
      bear(cast, sport.id, countryId, year, ages);
    }
  }
}

/** The year that just ended: its Players of the Year, then retirements, another year of age. */
function endYear(cast: Cast, year: number): void {
  const { world, rng } = cast;
  const { form } = world.config.rivalStars;
  for (const sport of cast.sports) {
    let best: { star: RivalStar; rating: number } | null = null;
    for (const star of inSport(cast, sport.id)) {
      const rating = star.skill * (1 + form * (2 * nextFloat(rng) - 1));
      if (best === null || rating > best.rating) best = { star, rating };
    }
    if (best) best.star.awardYears.push(year);
  }
  const { wobble } = world.config.flagship.players.career;
  for (const star of [...cast.active]) {
    if (star.finalSeason) {
      leave(cast, star, year);
      continue;
    }
    const age = year + 1 - star.bornYear;
    star.skill = clampSkill(
      star.peakSkill * careerShare(age, world) + wobble * (2 * nextFloat(rng) - 1),
      world,
    );
    star.finalSeason = nextFloat(rng) < finalSeasonChance(star, age, world);
  }
  fillPlaces(cast, year + 1, true);
}

/** The world championships starting at `quarter`: their champions and MVPs. */
function crown(
  cast: Cast,
  state: GameState,
  quarter: number,
  runningReversals: ReadonlySet<number>,
): void {
  const { world } = cast;
  const year = yearOfQuarter(quarter, world.config);
  for (const { sportId } of tournamentsStarting(quarter, world.config)) {
    const edition: ReversalChampionship | null =
      state.reversals.championships.find((e) => e.sportId === sportId && e.quarter === quarter) ??
      drawChampionship({ state, countries: cast.countries, quarter }, world, cast.rng, sportId);
    if (!edition) continue;
    const best = inSport(cast, sportId)
      .filter((star) => star.countryId === edition.championId)
      .sort(bySkill)[0];
    const mvp = best ?? breakThrough(cast, sportId, edition.championId, year, runningReversals);
    mvp.mvpYears.push(year);
    cast.championships.push({
      sportId,
      quarter,
      hostId: edition.hostId,
      championId: edition.championId,
      mvpId: mvp.id,
      breakthrough: best === undefined,
      final: drawFinal(world, state.seed, edition, edition.underdogId === edition.championId),
    });
  }
}

/** Every running "once-in-a-generation star" reversal gets its star. */
function nameReversals(cast: Cast, state: GameState, runningReversals: ReadonlySet<number>): void {
  const { world } = cast;
  const year = yearOfQuarter(state.quarter, world.config);
  const { max } = world.config.flagship.players.skill;
  for (const reversal of state.reversals.running) {
    const { sportId, countryId } = reversal;
    if (reversal.causeId !== "generational-star" || sportId === null) continue;
    const named = [...cast.active, ...cast.past].some((s) => s.reversalIds.includes(reversal.id));
    if (named) continue;
    const star =
      inSport(cast, sportId)
        .filter(
          (s) =>
            s.countryId === countryId &&
            !s.finalSeason &&
            year - s.bornYear <= world.config.rivalStars.generationMaxAge,
        )
        .sort(bySkill)[0] ?? breakThrough(cast, sportId, countryId, year, runningReversals);
    star.reversalIds.push(reversal.id);
    // The card says the sport's best player comes from here.
    star.peakSkill = max;
    star.skill = Math.max(...inSport(cast, sportId).map((s) => s.skill));
  }
}

function castOf(
  world: World,
  countries: readonly CountryState[],
  sports: readonly SportState[],
  before: RivalStarsState,
  otherNames: readonly string[],
): Cast {
  return {
    world,
    countries,
    sports,
    rng: restoreRng(before.rng),
    nextId: before.nextId,
    // Copies: the year's honors and skills are written on them.
    active: before.active.map((star) => ({
      ...star,
      mvpYears: [...star.mvpYears],
      awardYears: [...star.awardYears],
      reversalIds: [...star.reversalIds],
    })),
    past: [...before.past],
    championships: [...before.championships],
    otherNames,
    legends: [],
  };
}

const settled = (cast: Cast): RivalStarsState => ({
  rng: saveRng(cast.rng),
  nextId: cast.nextId,
  active: cast.active,
  past: cast.past,
  championships: cast.championships,
});

/** The first stars, of every age, where each sport is strongest at `quarter`. */
export function newRivalStars(
  seed: number,
  world: World,
  countries: readonly CountryState[],
  sports: readonly SportState[],
  quarter: number,
): RivalStarsState {
  const empty: RivalStarsState = {
    rng: createRngState((seed ^ RIVAL_STARS_STREAM) >>> 0),
    nextId: 1,
    active: [],
    past: [],
    championships: [],
  };
  const cast = castOf(world, countries, sports, empty, []);
  fillPlaces(cast, yearOfQuarter(quarter, world.config), false);
  return settled(cast);
}

/** The rival stars' turn, once per `endTurn`: the quarters after `fromQuarter`, in order. */
export function updateRivalStars(state: GameState, world: World, fromQuarter: number): GameState {
  const running = new Set(state.reversals.running.map((reversal) => reversal.id));
  const cast = castOf(world, state.countries, state.sports, state.rivalStars, [
    ...state.flagship.players.map((player) => player.name),
    ...state.standouts.players.map((player) => player.name),
  ]);
  const retired: Landmark[] = [];
  // The campaign's first quarter has championships too (GDD v1.52), but no year ends with it.
  const first = fromQuarter === 0 ? 0 : fromQuarter + 1;
  for (let quarter = first; quarter <= state.quarter; quarter += 1) {
    if (quarter > 0 && quarter % QUARTERS_PER_YEAR === 0)
      endYear(cast, yearOfQuarter(quarter - 1, world.config));
    crown(cast, state, quarter, running);
    for (const star of cast.legends.splice(0))
      retired.push(landmarks.rivalLegendRetired(state.turn, quarter, star));
  }
  nameReversals(cast, state, running);
  for (const star of cast.legends)
    retired.push(landmarks.rivalLegendRetired(state.turn, state.quarter, star));
  return {
    ...state,
    rivalStars: settled(cast),
    landmarks: retired.length > 0 ? [...state.landmarks, ...retired] : state.landmarks,
  };
}

/** What the player sees of a rival star: a name and a record. Skill stays hidden. */
export interface RivalStarSnapshot {
  id: number;
  sportId: string;
  countryId: string;
  name: string;
  bornYear: number;
  mvpYears: number[];
  awards: number;
}

const shown = (star: RivalStar): RivalStarSnapshot => ({
  id: star.id,
  sportId: star.sportId,
  countryId: star.countryId,
  name: star.name,
  bornYear: star.bornYear,
  mvpYears: star.mvpYears,
  awards: star.awardYears.length,
});

/** The stars playing now, by sport, the most honored first. */
export function rivalStarsSnapshot(state: GameState, world: World): RivalStarSnapshot[] {
  const order = new Map(state.sports.map((sport, i) => [sport.id, i]));
  return [...state.rivalStars.active]
    .sort(
      (a, b) =>
        (order.get(a.sportId) ?? 0) - (order.get(b.sportId) ?? 0) ||
        honorPoints(b, world) - honorPoints(a, world) ||
        a.id - b.id,
    )
    .map(shown);
}

/** A legend in the Almanac's Rival sports wing (GDD v1.50 topic 4). */
export interface RivalLegendSnapshot extends RivalStarSnapshot {
  /** Null for a star of the campaign's first cast: they were already playing when it began. */
  fromYear: number | null;
  toYear: number;
}

/** Every legend who has retired, the latest first. */
export function rivalLegendsSnapshot(state: GameState, world: World): RivalLegendSnapshot[] {
  const { startYear } = world.config.calendar;
  return state.rivalStars.past
    .filter((star) => isLegend(star, world))
    .map((star) => ({
      ...shown(star),
      fromYear: star.sinceYear > startYear ? star.sinceYear : null,
      toYear: star.leftYear ?? star.sinceYear,
    }))
    .reverse();
}

/** A rival sport's world championship in the Almanac (GDD v1.50 topic 4). */
export interface RivalChampionshipSnapshot {
  sportId: string;
  /** The year of the next edition that will name an MVP. */
  nextYear: number;
  /** Every edition on record, the latest first; the MVP plays for the champions. */
  editions: { year: number; championId: string; mvp: string; final: RivalFinal | null }[];
}

/** One for each rival sport that has a world championship, in the sports' order. */
export function rivalChampionshipsSnapshot(
  state: GameState,
  world: World,
): RivalChampionshipSnapshot[] {
  const { config } = world;
  const { active, past, championships } = state.rivalStars;
  const names = new Map([...active, ...past].map((star) => [star.id, star.name]));
  return state.sports.flatMap((sport) => {
    const tournament = config.rivalAI.tournaments.find((t) => t.sportId === sport.id);
    if (!tournament) return [];
    const { firstYear, everyYears, startQuarterOfYear } = tournament;
    let nextYear = firstYear;
    // The first quarter's editions are crowned as the first turn ends.
    const lastCrowned = state.quarter === 0 ? -1 : state.quarter;
    while (
      (nextYear - config.calendar.startYear) * QUARTERS_PER_YEAR + startQuarterOfYear - 1 <=
      lastCrowned
    )
      nextYear += everyYears;
    return [
      {
        sportId: sport.id,
        nextYear,
        editions: championships
          .filter((edition) => edition.sportId === sport.id)
          .map((edition) => ({
            year: yearOfQuarter(edition.quarter, config),
            championId: edition.championId,
            mvp: names.get(edition.mvpId) ?? "",
            final: edition.final ?? null,
          }))
          .reverse(),
      },
    ];
  });
}

/** Every way the rival stars are invalid (invariants.ts). */
export function rivalStarProblems(state: GameState, world: World): string[] {
  const problems: string[] = [];
  const { active, past, championships, nextId } = state.rivalStars;
  const rivals = new Set(state.sports.filter((s) => s.kind === "rival").map((s) => s.id));
  const countries = new Set(state.countries.map((country) => country.countryId));
  const ids = new Set<number>();
  for (const star of [...active, ...past]) {
    const where = `rival star ${star.id}`;
    if (ids.has(star.id)) problems.push(`${where} is listed twice`);
    ids.add(star.id);
    if (star.id >= nextId) problems.push(`${where} is not below the next id ${nextId}`);
    if (!rivals.has(star.sportId)) problems.push(`${where} plays unknown sport "${star.sportId}"`);
    if (!countries.has(star.countryId))
      problems.push(`${where} is from unknown country "${star.countryId}"`);
  }
  if (active.some((star) => star.leftYear !== null))
    problems.push("a retired rival star is still active");
  if (past.some((star) => star.leftYear === null)) problems.push("a past rival star never retired");
  for (const sportId of rivals) {
    const count = active.filter((star) => star.sportId === sportId).length;
    if (count > (world.config.rivalStars.places[sportId] ?? 0))
      problems.push(`${sportId} has ${count} stars, more than its places`);
  }
  for (const edition of championships)
    if (!ids.has(edition.mvpId)) problems.push(`championship MVP ${edition.mvpId} is unknown`);
  return problems;
}
