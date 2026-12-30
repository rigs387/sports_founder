import { fandomLevel } from "../content/fandom-levels";
import { fandomScore } from "./fandom";
import { leadingSport } from "./standings";
import {
  type GameState,
  PLAYER_INDEX,
  type Recap,
  type RecapMark,
  type RecapMarkKind,
  type RecapState,
  type World,
} from "./types";

// The turn recap's facts (GDD v1.51, build plan 2.42 step 1): where something crossed a line for the
// player since the last recap. Four kinds of mark: lost ground (a reversal starting or arriving, a
// league that went down a tier or folded, a fandom level lost), a new #1 sport, a first following,
// and a league formed or moved up. Read from the landmarks recorded since the last recap (the
// player's own actions included), the cards just offered, and each country's fandom level and #1
// sport against the last recap's. Presentation only: no rule reads it.

/** Marks in the order they matter when there are too many: lost ground first (GDD v1.51). */
const RANK: Record<RecapMarkKind, number> = { ground: 0, leader: 1, following: 2, league: 3 };

type Facts = Pick<GameState, "sports" | "countries" | "landmarks">;

function levels(state: Facts, world: World): number[] {
  const { casualWeight } = world.config.fandomScore;
  return world.countries.map((country, i) => {
    const fans = state.countries[i]?.fans[PLAYER_INDEX];
    const score = fandomScore(fans?.casual ?? 0, fans?.hardcore ?? 0, casualWeight);
    return fandomLevel(score / country.population, world.config.fandomLevels);
  });
}

const leaders = (state: Facts, world: World) =>
  world.countries.map((_, i) => leadingSport(state, world, i));

const playerFans = (state: Facts, index: number) => {
  const fans = state.countries[index]?.fans[PLAYER_INDEX];
  return (fans?.casual ?? 0) + (fans?.hardcore ?? 0);
};

const worldFans = (state: Facts) =>
  state.countries.reduce((sum, _, index) => sum + playerFans(state, index), 0);

/** The record a campaign starts with, or an older save resumes with: nothing to tell yet. */
export function newRecap(state: Facts, world: World): RecapState {
  return {
    landmarksRead: state.landmarks.length,
    fans: worldFans(state),
    levels: levels(state, world),
    leaders: leaders(state, world),
    leaderChanged: world.countries.map(() => null),
    last: null,
  };
}

/** Reads the turn just played, once its cards have been offered. */
export function updateRecap(state: GameState, world: World): GameState {
  const { recap, quarter } = state;
  const { stories, maxMarks, repeatQuarters } = world.config.recap;
  const now = { levels: levels(state, world), leaders: leaders(state, world) };
  const leaderChanged = [...recap.leaderChanged];
  const marks: RecapMark[] = [];
  // One mark of each kind a country: the first reason found is the one told.
  const told = new Set<string>();
  const mark = (found: Omit<RecapMark, "eventId">) => {
    const key = `${found.kind}|${found.countryId}`;
    if (told.has(key)) return;
    told.add(key);
    const cards = stories[found.kind];
    const story = state.events.pending.find(
      (event) => event.countryId === found.countryId && cards.includes(event.templateId),
    );
    // Field order follows the save schema, so saves re-serialize byte-identically.
    marks.push({
      kind: found.kind,
      countryId: found.countryId,
      reason: found.reason,
      fromId: found.fromId,
      toId: found.toId,
      tier: found.tier,
      eventId: story?.id ?? null,
    });
  };
  const plain = { fromId: null, toId: null, tier: null };

  const recent = state.landmarks.slice(recap.landmarksRead);
  for (const l of recent)
    if (l.kind === "reversalStarted" || l.kind === "reversalSpread")
      mark({ ...plain, kind: "ground", countryId: l.countryId, reason: l.kind });
  for (const l of recent) {
    if (l.kind === "leagueFormed")
      mark({ ...plain, kind: "league", countryId: l.countryId, reason: l.kind });
    // A bulk promotion can climb more than one tier: the latest is where the league now stands.
    if (l.kind === "leaguePromoted") {
      const earlier = marks.find((m) => m.kind === "league" && m.countryId === l.countryId);
      if (earlier) Object.assign(earlier, { reason: l.kind, tier: l.to });
      else mark({ ...plain, kind: "league", countryId: l.countryId, reason: l.kind, tier: l.to });
    }
    if (l.kind === "leagueSteppedDown")
      mark({ ...plain, kind: "ground", countryId: l.countryId, reason: l.kind, tier: l.to });
    if (l.kind === "leagueFolded" || l.kind === "anchorCollapse" || l.kind === "birthplaceOutlived")
      mark({ ...plain, kind: "ground", countryId: l.countryId, reason: "leagueFolded" });
  }
  world.countries.forEach((country, i) => {
    // A handful of fans drifting away (level 1 to none) is not ground anyone held.
    const level = recap.levels[i] ?? 0;
    if (level > 1 && (now.levels[i] ?? 0) < level)
      mark({ ...plain, kind: "ground", countryId: country.id, reason: "levelLost" });
    const fromId = recap.leaders[i] ?? null;
    const toId = now.leaders[i] ?? null;
    if (fromId === toId) return;
    // Two sports trading a near tie are news once, not every time (GDD v1.51 topic 1.4).
    const last = leaderChanged[i] ?? null;
    leaderChanged[i] = quarter;
    if (last !== null && quarter - last <= repeatQuarters) return;
    if (fromId !== null && toId !== null)
      mark({
        kind: "leader",
        countryId: country.id,
        reason: "leaderChanged",
        fromId,
        toId,
        tier: null,
      });
  });
  for (const event of state.events.pending)
    if (event.turn === state.turn && stories.following.includes(event.templateId))
      mark({ ...plain, kind: "following", countryId: event.countryId, reason: "firstFollowing" });

  const fansAt = new Map(world.countries.map((c, i) => [c.id, playerFans(state, i)]));
  marks.sort(
    (a, b) =>
      RANK[a.kind] - RANK[b.kind] ||
      (fansAt.get(b.countryId) ?? 0) - (fansAt.get(a.countryId) ?? 0),
  );
  const playerId = state.sports[PLAYER_INDEX]?.id;
  const count = (kind: RecapMarkKind) => marks.filter((m) => m.kind === kind).length;
  const taken = marks.filter((m) => m.kind === "leader" && m.toId === playerId).length;
  const fans = worldFans(state);
  return {
    ...state,
    recap: {
      landmarksRead: state.landmarks.length,
      fans,
      ...now,
      leaderChanged,
      last: {
        quarter,
        fansChange: fans - recap.fans,
        counts: {
          ground: count("ground"),
          taken,
          rivalLeads: count("leader") - taken,
          following: count("following"),
          league: count("league"),
        },
        marks: marks.slice(0, maxMarks),
        hidden: Math.max(0, marks.length - maxMarks),
      },
    },
  };
}

/** A copy of the last recap for the screen. */
export function recapSnapshot(state: Pick<GameState, "recap">): Recap | null {
  const { last } = state.recap;
  return (
    last && {
      ...last,
      counts: { ...last.counts },
      marks: last.marks.map((mark) => ({ ...mark })),
    }
  );
}
