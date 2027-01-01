import type { GrowthCategory } from "../content";
import { forkOf, GROWTH_TRACKS, growthNode, heldForTier, nextLevel, trackOpen } from "./growth";
import type { EventFamily } from "./late-rewards";
import { demoteHardcore } from "./leagues";
import { priceIncome } from "./prices";
import { landmarks } from "./records";
import { puristBacklash } from "./shape";
import {
  type GameState,
  type GrowthState,
  PLAYER_INDEX,
  type TrackState,
  type World,
} from "./types";

// Investment, not purchases (GDD v1.44). Prestige never banks: every quarter's income is split
// across the open tracks by the dials (a closed track's share goes to the open ones in
// proportion), in units of base Prestige income at the time (`priceIncome`), so a level's
// `quarters` is its threshold whatever the sport's size. A unit counts toward the track's next
// level and raises its efficiency (src/sim/growth.ts reads it); once the track's last level is
// open a unit counts growthTree.efficiency.afterLastLevel of one. A fork level does not open by
// itself: the track waits (`waiting`) for a side on the growth-fork card, investment still
// raising efficiency; so does a track at the last level its PP tier unlocks (GDD v1.54). Card PP goes to the card's own track by its family.

/** Each open track's share of Prestige income now, by the dials (closed tracks get none). */
export function trackShares(
  state: Pick<GameState, "growth" | "ppTier">,
  world: World,
): Record<GrowthCategory, number> {
  const open = GROWTH_TRACKS.filter((track) => trackOpen(state, world, track));
  const total = open.reduce((sum, track) => sum + state.growth[track].dial, 0);
  return Object.fromEntries(
    GROWTH_TRACKS.map((track) => [
      track,
      !open.includes(track) ? 0 : total > 0 ? state.growth[track].dial / total : 1 / open.length,
    ]),
  ) as Record<GrowthCategory, number>;
}

function withTrack(
  state: GameState,
  track: GrowthCategory,
  change: Partial<TrackState>,
): GameState {
  const growth: GrowthState = { ...state.growth, [track]: { ...state.growth[track], ...change } };
  return { ...state, growth };
}

/** Opens a level: its effects apply from now, with a landmark and any purist backlash. */
function openLevel(state: GameState, world: World, nodeId: string): GameState {
  const node = growthNode(world, nodeId);
  const track = state.growth[node.category];
  const backlash = puristBacklash(world, nodeId);
  const anchor = state.countries.findIndex((c) => c.countryId === state.anchorCountryId);
  const countries =
    backlash > 0
      ? state.countries.map((country, i) =>
          i === anchor
            ? {
                ...country,
                fans: country.fans.map((fans, f) =>
                  f === PLAYER_INDEX ? demoteHardcore(fans, backlash) : fans,
                ),
              }
            : country,
        )
      : state.countries;
  return withTrack(
    {
      ...state,
      countries,
      growthNodes: [...state.growthNodes, nodeId],
      landmarks: [...state.landmarks, landmarks.levelOpened(state.turn, state.quarter, nodeId)],
    },
    node.category,
    { sinceLevel: Math.max(0, track.sinceLevel - node.quarters), waiting: null },
  );
}

/** Opens every level the track's investment has reached, stopping at a fork (it waits). */
function openLevels(state: GameState, world: World, track: GrowthCategory): GameState {
  let next = state;
  for (;;) {
    const here = next.growth[track];
    if (here.waiting !== null) return next;
    const level = nextLevel(next, world, track);
    const first = level?.[0];
    if (!first) return next;
    if (heldForTier(next, world, track) !== null) return next;
    if (here.sinceLevel + 1e-9 < growthNode(world, first).quarters) return next;
    const fork = forkOf(world, first);
    if (fork) return withTrack(next, track, { waiting: fork.id });
    next = openLevel(next, world, first);
  }
}

/** Invests `units` in a track: toward its next level (unless a fork waits) and its efficiency. */
export function investUnits(
  state: GameState,
  world: World,
  track: GrowthCategory,
  units: number,
): GameState {
  if (!(units > 0)) return state;
  const here = state.growth[track];
  const done = nextLevel(state, world, track) === null;
  const held = here.waiting !== null || heldForTier(state, world, track) !== null;
  const rate = done ? world.growthTree.efficiency.afterLastLevel : 1;
  const invested = withTrack(state, track, {
    units: here.units + units,
    efficiency: here.efficiency + units * rate,
    sinceLevel: done || held ? here.sinceLevel : here.sinceLevel + units,
  });
  return openLevels(invested, world, track);
}

/** A quarter's Prestige income, split across the open tracks by the dials. */
export function investIncome(state: GameState, world: World, pp: number): GameState {
  if (!(pp > 0)) return state;
  const units = pp / priceIncome(state, world);
  const shares = trackShares(state, world);
  let next = state;
  for (const track of GROWTH_TRACKS) next = investUnits(next, world, track, units * shares[track]);
  return next;
}

/** The track a card's PP feeds (GDD v1.44 item 5), by its family. */
const FAMILY_TRACK: Record<EventFamily, GrowthCategory> = {
  sport: "grassroots",
  season: "media",
  star: "media",
  rival: "media",
  business: "institutions",
  tradition: "culture",
  hall: "culture",
};

/**
 * Where a card's PP goes: its family's track, or, while that track is not open, the open track
 * with the largest dial (the first in content order on a tie).
 */
export function cardTrack(
  state: Pick<GameState, "growth" | "ppTier">,
  world: World,
  family: EventFamily,
): GrowthCategory {
  const own = FAMILY_TRACK[family];
  if (trackOpen(state, world, own)) return own;
  const open = GROWTH_TRACKS.filter((track) => trackOpen(state, world, track));
  return open.reduce(
    (best, track) => (state.growth[track].dial > state.growth[best].dial ? track : best),
    open[0] ?? "grassroots",
  );
}

/** A card's PP, invested in the card's track in units at today's base income. */
export function investCardPP(
  state: GameState,
  world: World,
  family: EventFamily,
  pp: number,
): GameState {
  if (!(pp > 0)) return state;
  return investUnits(state, world, cardTrack(state, world, family), pp / priceIncome(state, world));
}

/** Why a fork side cannot be taken now (GDD v1.44): its track must wait on that fork. */
export function sideBlocker(state: GameState, world: World, nodeId: string): string | null {
  const node = world.growthTree.nodes.find((candidate) => candidate.id === nodeId);
  if (!node) return `unknown growth level "${nodeId}"`;
  const fork = forkOf(world, nodeId);
  if (!fork) return `"${nodeId}" is not a fork side`;
  if (state.growth[node.category].waiting !== fork.id)
    return `the ${node.category} track is not waiting on this fork`;
  return null;
}

/** Takes a fork side for good (GDD v1.44): it opens, and the track moves on. */
export function takeSide(state: GameState, world: World, nodeId: string): GameState {
  if (sideBlocker(state, world, nodeId) !== null) return state;
  const track = growthNode(world, nodeId).category;
  return openLevels(openLevel(state, world, nodeId), world, track);
}

/** Why dials cannot be set (GDD v1.44): whole percents for every track, adding up to 100. */
export function dialsBlocker(dials: Readonly<Record<string, number>>): string | null {
  const keys = Object.keys(dials);
  if (keys.length !== GROWTH_TRACKS.length || GROWTH_TRACKS.some((t) => !(t in dials)))
    return `dials need every track: ${GROWTH_TRACKS.join(", ")}`;
  const values = GROWTH_TRACKS.map((track) => dials[track] ?? Number.NaN);
  if (values.some((value) => !Number.isInteger(value) || value < 0 || value > 100))
    return "each dial is a whole percent from 0 to 100";
  if (values.reduce((sum, value) => sum + value, 0) !== 100) return "the dials must add up to 100";
  return null;
}

export function setDials(
  state: GameState,
  dials: Readonly<Record<GrowthCategory, number>>,
): GameState {
  const growth = Object.fromEntries(
    GROWTH_TRACKS.map((track) => [track, { ...state.growth[track], dial: dials[track] }]),
  ) as GrowthState;
  return { ...state, growth };
}
