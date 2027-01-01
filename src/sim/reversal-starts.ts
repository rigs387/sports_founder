import type { ReversalCause, ReversalGroup } from "../content";
import { QUARTERS_PER_YEAR } from "./calendar";
import { leagueStanding, levelled } from "./elite-places";
import { sportTotals } from "./fandom";
import { landmarks } from "./records";
import {
  causeHolds,
  drawnReversal,
  fansOf,
  type ReversalContext,
  reversalNeighbors,
  reversalRegion,
} from "./reversals";
import { nextFloat, type Rng } from "./rng";
import { tournamentsStarting } from "./tournaments";
import {
  type CountryState,
  type GameState,
  type Landmark,
  PLAYER_INDEX,
  type Reversal,
  type ReversalChampionship,
  type ReversalsState,
  type World,
} from "./types";

// When a reversal starts and which (GDD v1.49, tech plan 2.40 step 2), every number in config
// `reversals.start`, `reversals.facts` and `reversals.championships`.
//   when   from fromYear, each quarter with a place free rolls at chancePerQuietYear × the quiet
//          years (since the last start or end) ÷ 4. Places grow with the player's Fandom Score
//          against the best rival's: one at first, three close to #1
//   what   only what the world's facts allow now: a group is drawn by weight among those with a
//          candidate, then a cause in it, then the place, by the player's fans at stake there
//   where  the starting country holds a real share of its people as player fans, its region a real
//          share of the player's fans, and no running reversal is already there
// If nothing qualifies, nothing starts, and the next quarter rolls again.
// Rivals' championships run on their real cycles (tournaments.ts) but nobody wins them there: from
// fromYear each edition's host and finalists are drawn here, so a home win or an underdog's run is
// a recorded fact before a reversal is told from it. Earlier editions are left alone: their real
// hosts are known.
// All rolls use the reversals' own random stream.

/** An index drawn in proportion to `weights` (which must hold something above 0). */
function weighted(rng: Rng, weights: readonly number[]): number {
  let roll = nextFloat(rng) * weights.reduce((sum, w) => sum + w, 0);
  for (const [i, weight] of weights.entries()) {
    roll -= weight;
    if (weight > 0 && roll < 0) return i;
  }
  return weights.reduce((last, w, i) => (w > 0 ? i : last), 0);
}

/**
 * Draws an edition's host and finalists from the countries strongest in the sport. Rival stars
 * (rival-stars.ts) draw the editions before reversals begin the same way, on their own stream.
 */
export function drawChampionship(
  context: Pick<ReversalContext, "countries" | "quarter"> & { state: Pick<GameState, "sports"> },
  world: World,
  rng: Rng,
  sportId: string,
): ReversalChampionship | null {
  const settings = world.config.reversals.championships;
  const s = context.state.sports.findIndex((sport) => sport.id === sportId);
  // The same rule as the player's national teams (GDD v1.56): standing, levelled near the top.
  const levels = levelled(
    context.countries.map((country, index) =>
      leagueStanding(world, index, country.fans[s]?.hardcore ?? 0),
    ),
    world,
  );
  const field = context.countries
    .map((country, index) => ({
      countryId: country.countryId,
      strength: (levels[index] ?? 0) ** settings.oddsPower,
    }))
    .filter((team) => team.strength > 0)
    .sort((a, b) => b.strength - a.strength)
    .slice(0, settings.field);
  if (field.length < 2) return null;
  const host = weighted(
    rng,
    field.map((team) => team.strength),
  );
  const odds = field.map((team, i) => team.strength * (i === host ? settings.hostBoost : 1));
  const champion = weighted(rng, odds);
  const runnerUp = weighted(
    rng,
    odds.map((w, i) => (i === champion ? 0 : w)),
  );
  const id = (i: number) => field[i]?.countryId ?? "";
  // The finalist from further down the field, if far enough down it.
  const underdog = Math.max(champion, runnerUp);
  return {
    sportId,
    quarter: context.quarter,
    hostId: id(host),
    championId: id(champion),
    runnerUpId: id(runnerUp),
    underdogId: underdog >= settings.underdogRank ? id(underdog) : null,
  };
}

/** How many reversals may run at once: more the closer the player is to #1. */
export function reversalPlaces(
  state: Pick<GameState, "sports"> & { countries: readonly CountryState[] },
  world: World,
): number {
  const totals = sportTotals({ sports: state.sports, countries: [...state.countries] }, world);
  const player = totals.find((sport) => sport.kind === "player")?.fandomScore ?? 0;
  const best = Math.max(
    1,
    ...totals.filter((sport) => sport.kind === "rival").map((sport) => sport.fandomScore),
  );
  return world.config.reversals.start.places.reduce(
    (running, step) => (player / best >= step.fromRatio ? step.running : running),
    0,
  );
}

/** A place a cause could start now, and the player's fans at stake there. */
export interface ReversalCandidate {
  cause: { id: ReversalCause; group: ReversalGroup; weight: number };
  sportId: string | null;
  countryId: string;
  atStake: number;
}

/** Every start the world's facts allow now. */
export function reversalCandidates(
  context: ReversalContext,
  world: World,
  running: readonly Reversal[],
  history: readonly Landmark[],
): ReversalCandidate[] {
  const { countries, quarter } = context;
  const { causes, start, facts } = world.config.reversals;
  const worldFans = countries.reduce((sum, country) => sum + fansOf(country, PLAYER_INDEX), 0);
  if (worldFans <= 0) return [];
  const taken = new Set(
    running.flatMap((r) => [r.countryId, ...r.reached.map((x) => x.countryId)]),
  );
  const recentCauses = new Set<string>();
  for (const landmark of history) {
    if (landmark.kind !== "reversalStarted") continue;
    const ago = quarter - landmark.quarter;
    if (ago < start.causeCooldownQuarters) recentCauses.add(landmark.causeId);
    if (ago < start.countryCooldownQuarters) taken.add(landmark.countryId);
  }
  const open = causes.filter((cause) => !recentCauses.has(cause.id));
  const rivals = context.state.sports.flatMap((sport) => (sport.kind === "rival" ? sport.id : []));
  const found: ReversalCandidate[] = [];
  countries.forEach((country, index) => {
    const population = world.countries[index]?.population ?? 1;
    const mine = fansOf(country, PLAYER_INDEX);
    if (taken.has(country.countryId) || mine === 0 || mine < start.minCountryShare * population)
      return;
    let neighbors: ReturnType<typeof reversalNeighbors> | null = null;
    for (const cause of open) {
      for (const sportId of cause.rival ? rivals : [null]) {
        if (!causeHolds(cause.id, context, world, index, sportId)) continue;
        neighbors ??= reversalNeighbors(world, country.countryId);
        const atStake = reversalRegion(context, world, index, cause.id, sportId, neighbors);
        const needed =
          cause.id === "ignored-small-countries"
            ? facts.ignoredSmall.minRegionShare
            : start.minRegionShare;
        if (atStake >= needed * worldFans && mine >= start.minHomeOfRegion * atStake)
          found.push({ cause, sportId, countryId: country.countryId, atStake });
      }
    }
  });
  return found;
}

/** How many reversals the draw has started: one a personal story began does not count. */
const drawnBefore = (history: readonly Landmark[], world: World): number =>
  history.filter((l) => l.kind === "reversalStarted" && drawnReversal(l, world)).length;

/** Draws one start from the candidates: the group, the cause, then the place. */
function drawStart(rng: Rng, candidates: ReversalCandidate[], world: World): ReversalCandidate {
  const { groups, stakePower } = world.config.reversals.start;
  const ids = [...new Set(candidates.map((c) => c.cause.group))];
  const group =
    ids[
      weighted(
        rng,
        ids.map((id) => groups[id]),
      )
    ];
  const inGroup = candidates.filter((c) => c.cause.group === group);
  const causes = [...new Map(inGroup.map((c) => [c.cause.id, c.cause])).values()];
  const cause =
    causes[
      weighted(
        rng,
        causes.map((c) => c.weight),
      )
    ];
  const places = inGroup.filter((c) => c.cause.id === cause?.id);
  const place =
    places[
      weighted(
        rng,
        places.map((c) => c.atStake ** stakePower),
      )
    ];
  if (!place) throw new Error("No reversal to draw");
  return place;
}

/** Championships drawn and, if the roll falls, a reversal started at the end of a quarter. */
export function startReversals(
  context: ReversalContext,
  world: World,
  reversals: ReversalsState,
  rng: Rng,
  history: readonly Landmark[],
): { reversals: ReversalsState; landmarks: Landmark[] } {
  const { state, countries, quarter } = context;
  const { config } = world;
  const { start } = config.reversals;
  const from = (start.fromYear - config.calendar.startYear) * QUARTERS_PER_YEAR;
  if (quarter < from) return { reversals, landmarks: [] };

  const drawn = tournamentsStarting(quarter, config).flatMap((tournament) => {
    const edition = drawChampionship(context, world, rng, tournament.sportId);
    return edition ? [edition] : [];
  });
  const championships =
    drawn.length > 0 ? [...reversals.championships, ...drawn] : reversals.championships;
  const quiet = { reversals: { ...reversals, championships }, landmarks: [] };

  const quietYears = (quarter - Math.max(from, reversals.quietSince)) / QUARTERS_PER_YEAR;
  const chance = Math.min(1, start.chancePerQuietYear * quietYears) / QUARTERS_PER_YEAR;
  if (chance <= 0) return quiet;
  // One a personal story started takes no place from the draw.
  const drawnNow = reversals.running.filter((r) => drawnReversal(r, world)).length;
  if (drawnNow >= reversalPlaces({ sports: state.sports, countries }, world)) return quiet;
  if (nextFloat(rng) >= chance) return quiet;
  const candidates = reversalCandidates(
    { ...context, championships },
    world,
    reversals.running,
    history,
  );
  if (candidates.length === 0) return quiet;
  const chosen = drawStart(rng, candidates, world);
  const reversal: Reversal = {
    id: reversals.nextId,
    causeId: chosen.cause.id,
    sportId: chosen.sportId,
    countryId: chosen.countryId,
    startQuarter: quarter,
    pace: drawnBefore(history, world) < start.short.first ? start.short.pace : 1,
    reached: [],
    answer: null,
  };
  return {
    reversals: {
      ...reversals,
      nextId: reversals.nextId + 1,
      running: [...reversals.running, reversal],
      quietSince: quarter,
      championships,
    },
    landmarks: [landmarks.reversalStarted(state.turn, quarter, reversal, chosen.atStake)],
  };
}
