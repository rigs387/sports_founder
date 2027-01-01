import { CONTINENTS } from "../content";
import { QUARTERS_PER_YEAR, yearOfQuarter } from "./calendar";
import { traditionWeights } from "./culture";
import { eliteCountries, leagueStanding, sportFans } from "./elite-places";
import { activeClubs, playerLeaves, seatStars } from "./flagship";
import { demoteHardcore } from "./leagues";
import { landmarks } from "./records";
import { transferStandout } from "./standouts";
import {
  type CountryState,
  type ElitePlace,
  type EliteState,
  type GameState,
  LEAGUE_TIERS,
  PLAYER_SPORT_ID,
  type RivalLeague,
  type World,
} from "./types";

// Elite places (GDD v1.56, build plan 2.48), every number in config `elite`.
//   who      every league on the ladder's last step, in the player's sport and each rival's, ranked
//            by standing; the flagship's is lifted by what the player has built there
//   places   at most `places` a sport, none below `minShare` of the strongest league's standing
//   settled  once a year, as the offseason opens. A holder who no longer qualifies has one year's
//            notice and then loses the place; one whose league left the last step loses it at once.
//            An open place goes to the strongest league that qualifies
//   losing   a share of the sport's hardcore fans there turn casual, for rivals too; in the player's
//            sport the league's best player may leave for a league that holds a place
//   holding  the player's leagues reach further in the media (spread.ts) and the flagship draws
//            players from abroad more often (talent.ts)

const TOP_TIER = LEAGUE_TIERS[LEAGUE_TIERS.length - 1];

/** What the flagship has built, each part 0–1 of the most it can be, and the lift it adds. */
export type BuildingPart = "venue" | "youth" | "stars" | "traditions";
export interface FlagshipBuilding {
  part: BuildingPart;
  progress: number;
  lift: number;
  most: number;
}

export function flagshipBuilding(state: GameState, world: World): FlagshipBuilding[] {
  const { building, starsForFull } = world.config.elite;
  const seat = state.countries.findIndex((c) => c.countryId === state.flagship.countryId);
  const league = state.countries[seat]?.league;
  const venueLevels = world.config.leagues.venue.capacityShare.length;
  const progress: Record<BuildingPart, number> = {
    venue: league ? (league.venue.level - 1) / Math.max(1, venueLevels - 1) : 0,
    youth: league
      ? league.youth.level / world.config.youth.maxLevel[TOP_TIER ?? "professional"]
      : 0,
    stars: seatStars(state.flagship).length / starsForFull,
    traditions: (traditionWeights(state, world)[seat] ?? 0) / world.config.culture.weightCap,
  };
  return (Object.keys(progress) as BuildingPart[]).map((part) => {
    const share = Math.min(1, Math.max(0, progress[part]));
    return { part, progress: share, lift: share * building[part], most: building[part] };
  });
}

export const flagshipLift = (state: GameState, world: World): number =>
  flagshipBuilding(state, world).reduce((sum, part) => sum + part.lift, 1);

interface Ranked {
  countryId: string;
  value: number;
  /** Whether the league is on the ladder's last step: only those can hold a place. */
  eligible: boolean;
}

const strongestFirst = (a: Ranked, b: Ranked) =>
  b.value - a.value || (a.countryId < b.countryId ? -1 : 1);

/** The player's leagues by standing, strongest first, those below the last step included. */
export function playerStandings(state: GameState, world: World): Ranked[] {
  const lift = flagshipLift(state, world);
  return state.countries
    .flatMap((country, index): Ranked[] => {
      if (!country.league) return [];
      const fans = sportFans(country, PLAYER_SPORT_ID)?.hardcore ?? 0;
      const value =
        leagueStanding(world, index, fans) *
        (country.countryId === state.flagship.countryId ? lift : 1);
      return [{ countryId: country.countryId, value, eligible: country.league.tier === TOP_TIER }];
    })
    .sort(strongestFirst);
}

function rivalStandings(
  world: World,
  countries: readonly CountryState[],
  leagues: readonly RivalLeague[],
): Map<string, Ranked[]> {
  const indexes = new Map(countries.map((country, index) => [country.countryId, index]));
  const bySport = new Map<string, Ranked[]>();
  for (const league of leagues) {
    if (league.tier !== TOP_TIER) continue;
    const index = indexes.get(league.countryId) ?? -1;
    const country = countries[index];
    const fans = country ? (sportFans(country, league.sportId)?.hardcore ?? 0) : 0;
    const entry = {
      countryId: league.countryId,
      value: leagueStanding(world, index, fans),
      eligible: true,
    };
    const list = bySport.get(league.sportId);
    if (list) list.push(entry);
    else bySport.set(league.sportId, [entry]);
  }
  for (const list of bySport.values()) list.sort(strongestFirst);
  return bySport;
}

/** The leagues in the running: on the last step, strong enough, and no more than the places. */
function qualifying(ranked: readonly Ranked[], world: World): string[] {
  const { places, minShare } = world.config.elite;
  const able = ranked.filter((entry) => entry.eligible && entry.value > 0);
  const least = minShare * (able[0]?.value ?? 0);
  return able
    .filter((entry) => entry.value >= least)
    .slice(0, places)
    .map((entry) => entry.countryId);
}

interface Settled {
  places: ElitePlace[];
  won: string[];
  noticed: string[];
  lost: string[];
}

/** One sport's year: who keeps, who is on notice, who loses and who takes the open places. */
export function settleSport(
  sportId: string,
  held: readonly ElitePlace[],
  ranked: readonly Ranked[],
  world: World,
  year: number,
): Settled {
  const able = new Set(ranked.filter((e) => e.eligible).map((e) => e.countryId));
  const top = qualifying(ranked, world);
  const places: ElitePlace[] = [];
  const noticed: string[] = [];
  const lost: string[] = [];
  for (const place of held) {
    if (top.includes(place.countryId)) places.push({ ...place, notice: false });
    else if (place.notice || !able.has(place.countryId)) lost.push(place.countryId);
    else {
      places.push({ ...place, notice: true });
      noticed.push(place.countryId);
    }
  }
  const holders = new Set(places.map((place) => place.countryId));
  const won = top
    .filter((id) => !holders.has(id))
    .slice(0, Math.max(0, world.config.elite.places - places.length));
  for (const countryId of won) places.push({ sportId, countryId, sinceYear: year, notice: false });
  return { places, won, noticed, lost };
}

/** The places at a campaign's start: the rivals' real leagues. The player has none to hold. */
export function newElite(
  world: World,
  countries: readonly CountryState[],
  leagues: readonly RivalLeague[],
): EliteState {
  const year = yearOfQuarter(0, world.config);
  return {
    places: [...rivalStandings(world, countries, leagues)].flatMap(
      ([sportId, ranked]) => settleSport(sportId, [], ranked, world, year).places,
    ),
  };
}

/**
 * The best player of a league that lost its place leaves for the strongest other league that holds
 * one (GDD v1.56). Null when there is nobody to go or nowhere to go.
 */
function bestPlayerLeaves(
  state: GameState,
  world: World,
  fromId: string,
  ranked: readonly Ranked[],
): { state: GameState; name: string; toId: string } | null {
  const holders = eliteCountries(state);
  const seat = state.flagship.countryId;
  const toId = ranked.find(
    (entry) =>
      entry.countryId !== fromId && entry.countryId !== seat && holders.has(entry.countryId),
  )?.countryId;
  if (!toId) return null;
  if (fromId !== seat) {
    const best = state.standouts.players
      .filter((player) => player.countryId === fromId && !player.finalSeason)
      .sort((a, b) => b.skill - a.skill || a.id - b.id)[0];
    return best
      ? { state: transferStandout(state, world, best, toId), name: best.name, toId }
      : null;
  }
  // Players the commissioner backs stay: that is what backing buys.
  const active = new Set(activeClubs(state.flagship).map((club) => club.id));
  const star = state.flagship.players
    .filter(
      (player) =>
        player.retiredSeason === null &&
        player.backing === null &&
        !player.finalSeason &&
        active.has(player.clubId),
    )
    .sort((a, b) => b.skill - a.skill || a.id - b.id)[0];
  if (!star) return null;
  const { id, name, countryId, birthplace, birthSeason, peakSkill, skill } = star;
  const abroad = { id, name, countryId, bornIn: countryId, birthplace, birthSeason };
  return {
    state: transferStandout(
      playerLeaves(state, world, star.id, toId),
      world,
      { ...abroad, peakSkill, skill, finalSeason: false },
      toId,
    ),
    name,
    toId,
  };
}

/** The year's settlement, in the turn that brings the offseason: every sport, then what it costs. */
export function updateElite(state: GameState, world: World, fromQuarter: number): GameState {
  const years = (quarter: number) => Math.floor(quarter / QUARTERS_PER_YEAR);
  if (years(state.quarter) === years(fromQuarter)) return state;
  const year = yearOfQuarter(state.quarter, world.config);
  const own = playerStandings(state, world);
  const rivals = rivalStandings(world, state.countries, state.rivalLeagues);
  const settled = new Map(
    state.sports
      .filter((sport) => sport.id === PLAYER_SPORT_ID || sport.kind === "rival")
      .map((sport) => [
        sport.id,
        settleSport(
          sport.id,
          state.elite.places.filter((place) => place.sportId === sport.id),
          sport.id === PLAYER_SPORT_ID ? own : (rivals.get(sport.id) ?? []),
          world,
          year,
        ),
      ]),
  );
  const share = world.config.elite.loss.hardcoreShare;
  let next: GameState = {
    ...state,
    elite: { places: [...settled.values()].flatMap((sport) => sport.places) },
    countries: state.countries.map((country) => {
      const hit = country.fans.some((f) =>
        settled.get(f.sportId)?.lost.includes(country.countryId),
      );
      return hit
        ? {
            ...country,
            fans: country.fans.map((fans) =>
              settled.get(fans.sportId)?.lost.includes(country.countryId)
                ? demoteHardcore(fans, share)
                : fans,
            ),
          }
        : country;
    }),
  };
  const mine = settled.get(PLAYER_SPORT_ID);
  if (!mine) return next;
  const able = own.filter((entry) => entry.eligible);
  const rank = (id: string) => able.findIndex((entry) => entry.countryId === id) + 1 || null;
  const found = [
    ...mine.won.map((id) => landmarks.eliteWon(state.turn, state.quarter, id, rank(id))),
    ...mine.noticed.map((id) => landmarks.eliteNotice(state.turn, state.quarter, id, rank(id))),
  ];
  for (const id of mine.lost) {
    const gone = bestPlayerLeaves(next, world, id, able);
    if (gone) next = gone.state;
    found.push(
      landmarks.eliteLost(
        state.turn,
        state.quarter,
        id,
        rank(id),
        gone && { name: gone.name, toId: gone.toId },
      ),
    );
  }
  return found.length > 0 ? { ...next, landmarks: [...next.landmarks, ...found] } : next;
}

/** The continents with at least one of the player's Elite leagues (a legacy goal). */
export function eliteContinents(state: GameState, world: World): number {
  const held = eliteCountries(state);
  const on = new Set(world.countries.filter((c) => held.has(c.id)).map((c) => c.continent));
  return CONTINENTS.filter((continent) => on.has(continent)).length;
}

/** Where a league of the player's stands, as the screen shows it. */
export interface EliteStanding {
  held: boolean;
  /** On notice: it keeps the place this year and loses it if it still falls short. */
  notice: boolean;
  sinceYear: number | null;
  /** Its place by standing among the leagues on the ladder's last step; null below it. */
  rank: number | null;
}

export interface EliteSnapshot {
  places: number;
  flagship: EliteStanding & {
    /** Its standing against the last place's, 1 and up when it is strong enough. */
    reach: number;
    above: string | null;
    below: string | null;
    building: FlagshipBuilding[];
  };
}

export function eliteStandings(state: GameState, world: World): (EliteStanding | null)[] {
  const able = playerStandings(state, world).filter((entry) => entry.eligible);
  const rank = new Map(able.map((entry, index) => [entry.countryId, index + 1]));
  const held = new Map(
    state.elite.places.filter((p) => p.sportId === PLAYER_SPORT_ID).map((p) => [p.countryId, p]),
  );
  return state.countries.map((country) => {
    if (!country.league) return null;
    const place = held.get(country.countryId);
    return {
      held: place !== undefined,
      notice: place?.notice ?? false,
      sinceYear: place?.sinceYear ?? null,
      rank: rank.get(country.countryId) ?? null,
    };
  });
}

export function eliteSnapshot(state: GameState, world: World): EliteSnapshot {
  const { places, minShare } = world.config.elite;
  const seatId = state.flagship.countryId;
  const seat = state.countries.findIndex((country) => country.countryId === seatId);
  const all = playerStandings(state, world);
  const able = all.filter((entry) => entry.eligible);
  const own = all.find((entry) => entry.countryId === seatId)?.value ?? 0;
  // What a place takes: the eighth other league's standing, or a share of the strongest one's.
  const others = able.filter((entry) => entry.countryId !== seatId);
  const bar = Math.max(others[places - 1]?.value ?? 0, minShare * (others[0]?.value ?? 0));
  const at = able.findIndex((entry) => entry.countryId === seatId);
  return {
    places,
    flagship: {
      ...(eliteStandings(state, world)[seat] ?? {
        held: false,
        notice: false,
        sinceYear: null,
        rank: null,
      }),
      reach: bar > 0 ? own / bar : 1,
      above: at > 0 ? (able[at - 1]?.countryId ?? null) : null,
      below: at >= 0 ? (able[at + 1]?.countryId ?? null) : null,
      building: flagshipBuilding(state, world),
    },
  };
}

/** Every way the places are invalid. */
export function eliteProblems(state: GameState, world: World): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  const counts = new Map<string, number>();
  for (const { sportId, countryId } of state.elite.places) {
    const key = `${sportId}/${countryId}`;
    if (seen.has(key)) problems.push(`Elite place ${key} is held twice`);
    seen.add(key);
    counts.set(sportId, (counts.get(sportId) ?? 0) + 1);
    if (!state.countries.some((country) => country.countryId === countryId))
      problems.push(`Elite place ${key} is in an unknown country`);
    if (!state.sports.some((sport) => sport.id === sportId))
      problems.push(`Elite place ${key} is in an unknown sport`);
  }
  for (const [sportId, count] of counts)
    if (count > world.config.elite.places) problems.push(`${sportId} holds ${count} Elite places`);
  return problems;
}
