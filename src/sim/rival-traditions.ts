import { QUARTERS_PER_YEAR, yearOfQuarter } from "./calendar";
import { freshName } from "./culture";
import { namePool } from "./flagship";
import { landmarks } from "./records";
import type {
  CountryState,
  GameState,
  Landmark,
  RivalTradition,
  RivalTraditionMoment,
  RivalTraditionsState,
  SportState,
  World,
} from "./types";

// Rival traditions (GDD v1.50 topic 4, build plan 2.41 step 5). Each rival starts with the few
// names.yaml gives it and gains and loses them from recorded facts, never by chance:
//   births   the world championship won at home (a famous ground), a legend's retirement (a
//            legacy), #1 in a country taken back from the player (a song); only in countries of
//            minPopulation people. One of that kind already living there is renewed instead
//   losses   that sport's league there collapses, or at a year's end its hardcore fans there have
//            fallen lostShare below their best since the tradition began
//   limit    perRival born in play; one more pushes out the one longest without a new moment. The
//            starting ones never count or fade this way
// Numbers are config `rivalTraditions`. The shelter (a rival's living traditions in a country
// against the player's poaching there) is built and held at zero: no fan number moves until
// measuring asks for it. A loss is a landmark; a birth is told with its moment.

/** The kind of tradition each moment makes. */
const BORN = { home: "venue", legend: "legacy", retook: "chant" } as const;

const livingAt = (t: RivalTradition, sportId: string, countryId: string) =>
  t.lost === null && t.sportId === sportId && t.countryId === countryId;

function hardcoreIn(
  countries: readonly CountryState[],
  sports: readonly SportState[],
  t: { sportId: string; countryId: string },
): number {
  const s = sports.findIndex((sport) => sport.id === t.sportId);
  return countries.find((c) => c.countryId === t.countryId)?.fans[s]?.hardcore ?? 0;
}

/** The starting set (names.yaml `traditions.rivals`), for the rivals in this world. */
export function newRivalTraditions(
  world: World,
  countries: readonly CountryState[],
  sports: readonly SportState[],
): RivalTraditionsState {
  const list = sports.flatMap((sport) =>
    sport.kind === "rival" ? (world.names.traditions.rivals[sport.id] ?? []) : [],
  );
  const owner = new Map(
    sports.flatMap((sport) =>
      (world.names.traditions.rivals[sport.id] ?? []).map((t) => [t, sport.id] as const),
    ),
  );
  return {
    nextId: list.length + 1,
    list: list.map((t, i) => {
      const sportId = owner.get(t) ?? "";
      return {
        id: i + 1,
        sportId,
        countryId: t.countryId,
        type: t.type,
        moment: "start",
        name: t.name,
        bornQuarter: null,
        renewedQuarter: null,
        peakHardcore: hardcoreIn(countries, sports, { sportId, countryId: t.countryId }),
        lost: null,
      };
    }),
  };
}

/** A star's family name, by the order of their country's names; the whole name if unsure. */
function familyName(world: World, countryId: string, name: string): string {
  const pool = namePool(world, countryId);
  const found = pool.family
    .filter((f) =>
      pool.order === "familyFirst" ? name.startsWith(`${f} `) : name.endsWith(` ${f}`),
    )
    .sort((a, b) => b.length - a.length)[0];
  return found ?? name;
}

interface Moment {
  moment: Exclude<RivalTraditionMoment, "start">;
  sportId: string;
  countryId: string;
  quarter: number;
  /** The legend, for a legacy. */
  starName: string | null;
}

/** The moments of the quarters after `fromQuarter`, in the order they happened. */
function momentsSince(
  state: GameState,
  recent: readonly Landmark[],
  fromQuarter: number,
): Moment[] {
  const { championships, past } = state.rivalStars;
  const found: Moment[] = championships
    .filter((e) => e.quarter > fromQuarter && e.hostId === e.championId)
    .map((e) => ({
      moment: "home",
      sportId: e.sportId,
      countryId: e.championId,
      quarter: e.quarter,
      starName: null,
    }));
  for (const l of recent) {
    if (l.kind === "rivalLegendRetired")
      found.push({
        moment: "legend",
        sportId: l.sportId,
        countryId: l.countryId,
        quarter: l.quarter,
        starName: past.find((star) => star.id === l.starId)?.name ?? null,
      });
    else if (l.kind === "rivalLeads" && l.fromId === "player")
      found.push({
        moment: "retook",
        sportId: l.sportId,
        countryId: l.countryId,
        quarter: l.quarter,
        starName: null,
      });
  }
  return found.sort((a, b) => a.quarter - b.quarter);
}

/** The rival traditions' turn, once per `endTurn`, for the quarters after `fromQuarter`. */
export function updateRivalTraditions(
  state: GameState,
  world: World,
  fromQuarter: number,
): GameState {
  const { minPopulation, perRival, lostShare } = world.config.rivalTraditions;
  const recent: Landmark[] = [];
  for (let i = state.landmarks.length - 1; i >= 0; i -= 1) {
    const landmark = state.landmarks[i];
    if (!landmark || landmark.quarter < fromQuarter) break;
    if (landmark.quarter > fromQuarter) recent.unshift(landmark);
  }
  const list = state.rivalTraditions.list.map((t) => ({ ...t }));
  let { nextId } = state.rivalTraditions;
  const lost: Landmark[] = [];
  const lose = (t: RivalTradition, quarter: number, reason: "collapse" | "fans") => {
    t.lost = { quarter, reason };
    lost.push(landmarks.rivalTraditionLost(state.turn, quarter, t, reason));
  };

  for (const l of recent)
    if (l.kind === "rivalLeagueCollapsed")
      for (const t of list.filter((x) => livingAt(x, l.sportId, l.countryId)))
        lose(t, l.quarter, "collapse");
  const yearEnd = Math.floor(state.quarter / QUARTERS_PER_YEAR) * QUARTERS_PER_YEAR;
  if (yearEnd > fromQuarter)
    for (const t of list) {
      if (t.lost) continue;
      const hardcore = hardcoreIn(state.countries, state.sports, t);
      t.peakHardcore = Math.max(t.peakHardcore, hardcore);
      if (hardcore < (1 - lostShare) * t.peakHardcore) lose(t, yearEnd, "fans");
    }

  for (const { moment, sportId, countryId, quarter, starName } of momentsSince(
    state,
    recent,
    fromQuarter,
  )) {
    const population = world.countries.find((c) => c.id === countryId)?.population ?? 0;
    if (population < minPopulation) continue;
    const type = BORN[moment];
    const known = list.find((t) => livingAt(t, sportId, countryId) && t.type === type);
    if (known) {
      known.renewedQuarter = quarter;
      continue;
    }
    const born = list.filter((t) => t.sportId === sportId && t.moment !== "start" && !t.lost);
    if (born.length >= perRival) {
      const stalest = born.sort(
        (a, b) =>
          (a.renewedQuarter ?? a.bornQuarter ?? 0) - (b.renewedQuarter ?? b.bornQuarter ?? 0) ||
          a.id - b.id,
      )[0];
      if (stalest) stalest.lost = { quarter, reason: "faded" };
    }
    const used = new Set<string | null>(list.map((t) => t.name));
    const { rivalGrounds, rivalSongs } = world.names.traditions;
    const family = familyName(world, countryId, starName ?? "");
    const name =
      moment === "legend"
        ? used.has(family)
          ? starName
          : family
        : freshName(
            moment === "home" ? rivalGrounds : rivalSongs,
            `${state.seed}|${sportId}|${countryId}`,
            used,
          );
    if (!name) continue;
    list.push({
      id: nextId,
      sportId,
      countryId,
      type,
      moment,
      name,
      bornQuarter: quarter,
      renewedQuarter: null,
      peakHardcore: hardcoreIn(state.countries, state.sports, { sportId, countryId }),
      lost: null,
    });
    nextId += 1;
  }
  return {
    ...state,
    rivalTraditions: { nextId, list },
    landmarks: lost.length > 0 ? [...state.landmarks, ...lost] : state.landmarks,
  };
}

/**
 * On the player's pull on each sport's hardcore fans in a country: less where that rival keeps
 * traditions. Null while the shelter is switched off (config `rivalTraditions.shelter`).
 */
export function rivalTraditionShelter(
  state: Pick<GameState, "rivalTraditions" | "sports">,
  world: World,
  countryId: string,
): number[] | null {
  const { perTradition, max } = world.config.rivalTraditions.shelter;
  if (perTradition === 0) return null;
  return state.sports.map((sport) => {
    const held = state.rivalTraditions.list.filter((t) => livingAt(t, sport.id, countryId)).length;
    return 1 - Math.min(max, perTradition * held);
  });
}

/** A rival tradition as the player sees it, living or lost. */
export interface RivalTraditionSnapshot {
  id: number;
  sportId: string;
  countryId: string;
  type: RivalTradition["type"];
  moment: RivalTraditionMoment;
  name: string;
  /** Null for a starting one. */
  bornYear: number | null;
  renewedYear: number | null;
  lost: { year: number; reason: "collapse" | "fans" | "faded" } | null;
}

export function rivalTraditionsSnapshot(state: GameState, world: World): RivalTraditionSnapshot[] {
  // Read at a year's end, a fact belongs to the year that ended; a championship to its start.
  const year = (quarter: number) => yearOfQuarter(Math.max(0, quarter - 1), world.config);
  return state.rivalTraditions.list.map((t) => {
    const at = (quarter: number | null) =>
      quarter === null
        ? null
        : t.moment === "home"
          ? yearOfQuarter(quarter, world.config)
          : year(quarter);
    return {
      id: t.id,
      sportId: t.sportId,
      countryId: t.countryId,
      type: t.type,
      moment: t.moment,
      name: t.name,
      bornYear: at(t.bornQuarter),
      renewedYear: at(t.renewedQuarter),
      lost: t.lost && { year: year(t.lost.quarter), reason: t.lost.reason },
    };
  });
}

/** Every way the rival traditions are invalid (invariants.ts). */
export function rivalTraditionProblems(state: GameState, world: World): string[] {
  const problems: string[] = [];
  const { list, nextId } = state.rivalTraditions;
  const rivals = new Set(state.sports.filter((s) => s.kind === "rival").map((s) => s.id));
  const countries = new Set(state.countries.map((country) => country.countryId));
  let last = 0;
  for (const t of list) {
    const where = `rival tradition ${t.id}`;
    if (t.id <= last) problems.push(`${where} is out of order`);
    last = t.id;
    if (!rivals.has(t.sportId)) problems.push(`${where} is of unknown sport "${t.sportId}"`);
    if (!countries.has(t.countryId)) problems.push(`${where} is in unknown "${t.countryId}"`);
    if ((t.moment === "start") !== (t.bornQuarter === null))
      problems.push(`${where} has no birth on record`);
  }
  if (last >= nextId) problems.push(`rival tradition ${last} is not below the next id ${nextId}`);
  for (const sportId of rivals) {
    const born = list.filter((t) => t.sportId === sportId && t.moment !== "start" && !t.lost);
    if (born.length > world.config.rivalTraditions.perRival)
      problems.push(`${sportId} keeps ${born.length} traditions born in play`);
  }
  return problems;
}
