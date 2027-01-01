import type { TraditionAnswer, TraditionAsk, TraditionOutcome } from "../content";
import { QUARTERS_PER_YEAR } from "./calendar";
import { aliveSince, living, mourn, weakClub } from "./culture";
import { leagueIncomePerQuarter } from "./deals";
import { activeClubs, loseCasual, rankTable } from "./flagship";
import { landmarks } from "./records";
import {
  type GameState,
  HEALTH_LEVELS,
  PLAYER_INDEX,
  type Tradition,
  type TraditionStoriesState,
  type TraditionStory,
  type World,
} from "./types";

// The traditions' stories (GDD v1.60, build plan 2.52): what a derby, a curse, a famous ground and a
// chant ask the player, and what comes of it. One question a season: the one a modernizing stand
// raises is asked as it is ordered (`askGround`) and uses the season up; otherwise a tradition whose own
// story has turned asks as the season opens. An unanswered question takes its free default when End
// Turn starts (`settleTraditionStories`). Nothing here is random, and no money brings a lost tradition
// back: that is culture.ts, from facts alone.

export const newTraditionStories = (): TraditionStoriesState => ({
  nextId: 1,
  askedSeason: 0,
  running: [],
  finished: [],
});

/** Every question asked: the finished, then the running. */
export const allTraditionStories = (state: Pick<GameState, "traditionStories">) => [
  ...state.traditionStories.finished,
  ...state.traditionStories.running,
];

const lastSeason = (state: GameState): number => state.flagship.season - 1;
const seatIndex = (state: GameState) =>
  state.countries.findIndex((c) => c.countryId === state.flagship.countryId);

/** A living tradition of the seat's country. */
const atSeat = (state: GameState, id: number): Tradition | undefined =>
  state.culture.traditions.find(
    (t) => t.id === id && living(t) && t.countryId === state.flagship.countryId,
  );

/** A club's place in the last finished season's table; 0 when it has none. */
const placeOf = (state: GameState, clubId: number): number =>
  (state.flagship.seasons.at(-1)?.standings.findIndex((row) => row.clubId === clubId) ?? -1) + 1;

function put(state: GameState, story: TraditionStory): GameState {
  const running = state.traditionStories.running.map((s) => (s.id === story.id ? story : s));
  return { ...state, traditionStories: { ...state.traditionStories, running } };
}

function tell(state: GameState, story: TraditionStory): GameState {
  const told = landmarks.traditionStory(
    state.turn,
    state.quarter,
    state.flagship.countryId,
    story.id,
    story.outcome,
  );
  return { ...state, landmarks: [...state.landmarks, told] };
}

/** Ends a story, telling what came of it unless nothing is left to say. */
function finish(
  state: GameState,
  story: TraditionStory,
  outcome: TraditionOutcome,
  change: Partial<TraditionStory> = {},
): GameState {
  const ended: TraditionStory = { ...story, ...change, outcome, dueSeason: null };
  const { traditionStories } = state;
  const next = {
    ...state,
    traditionStories: {
      ...traditionStories,
      running: traditionStories.running.filter((s) => s.id !== story.id),
      finished: [...traditionStories.finished, ended],
    },
  };
  return outcome === "faded" ? next : tell(next, ended);
}

function change(state: GameState, id: number, patch: Partial<Tradition>): GameState {
  const traditions = state.culture.traditions.map((t) => (t.id === id ? { ...t, ...patch } : t));
  return { ...state, culture: { ...state.culture, traditions } };
}

/** The seat league's income in a year, in cash. */
export function yearlyIncome(state: GameState, world: World): number {
  return QUARTERS_PER_YEAR * leagueIncomePerQuarter(state, world, seatIndex(state));
}

// Asking.

/** Starts a story with its question; its card is offered from the landmark, or by the caller. */
function begin(
  state: GameState,
  tradition: Tradition,
  ask: TraditionAsk,
  clubId: number,
  cash: number,
): { state: GameState; story: TraditionStory } {
  const { traditionStories } = state;
  // Key order follows the save schema, so a loaded state re-serializes identically.
  const story: TraditionStory = {
    id: traditionStories.nextId,
    traditionId: tradition.id,
    ask,
    quarter: state.quarter,
    answer: null,
    dueSeason: null,
    outcome: null,
    clubId,
    place: placeOf(state, clubId),
    cash,
    moved: 0,
  };
  // A new question closes what the tradition's last one still waited for.
  const over = traditionStories.running
    .filter((s) => s.traditionId === tradition.id)
    .map((s): TraditionStory => ({ ...s, outcome: "faded", dueSeason: null }));
  return {
    story,
    state: {
      ...state,
      traditionStories: {
        nextId: story.id + 1,
        askedSeason: state.flagship.season,
        running: [...traditionStories.running.filter((s) => s.traditionId !== tradition.id), story],
        finished: [...traditionStories.finished, ...over],
      },
    },
  };
}

/** The old ground in the way of a modernizing stand just ordered: its question, or null. */
export function askGround(
  state: GameState,
  world: World,
  paid: number,
): { state: GameState; story: TraditionStory } | null {
  const building = state.countries[seatIndex(state)]?.league?.venue.building;
  const ground = state.culture.traditions.find(
    (t) => t.type === "venue" && living(t) && t.countryId === state.flagship.countryId,
  );
  if (!building || building.level < world.config.leagues.venue.modernize.fromLevel || !ground)
    return null;
  return begin(state, ground, "ground", ground.clubIds[0] ?? 0, paid);
}

/** What a tradition has to ask as a season opens, the most pressing first. */
function openingQuestion(state: GameState, world: World): GameState {
  const { stories } = world.config.culture;
  const known = allTraditionStories(state);
  const asked = (t: Tradition, ask: TraditionAsk, from: number) =>
    known.some((s) => s.traditionId === t.id && s.ask === ask && s.quarter >= from);
  const since = (seasons: number) => state.quarter - seasons * QUARTERS_PER_YEAR;
  const here = state.culture.traditions.filter(
    (t) => living(t) && t.countryId === state.flagship.countryId,
  );
  const of = (type: Tradition["type"]) => here.find((t) => t.type === type);
  const derby = of("derby");
  const curse = of("curse");
  const chant = of("chant");
  if (derby && derby.mode !== "apart" && !asked(derby, "falling", since(stories.derby.cooldown))) {
    const recent = state.flagship.seasons.slice(-stories.derby.weakSeasons);
    const weak = recent.map((season) => weakClub(derby, season, world));
    const [clubId] = weak;
    if (weak.length === stories.derby.weakSeasons && clubId && weak.every((id) => id === clubId)) {
      const { state: next, story } = begin(state, derby, "falling", clubId, 0);
      return tell(next, story);
    }
  }
  if (curse && curse.mode === null && !asked(curse, "curse", since(stories.curse.cooldown))) {
    const clubId = curse.clubIds[0] ?? 0;
    const place = placeOf(state, clubId);
    if (place > 0 && place <= stories.curse.near) {
      const { state: next, story } = begin(state, curse, "curse", clubId, 0);
      return tell(next, story);
    }
  }
  if (chant && chant.followers.length > 1 && !asked(chant, "chant", aliveSince(chant))) {
    const offer = stories.chant.sell * yearlyIncome(state, world);
    const { state: next, story } = begin(state, chant, "chant", chant.clubIds[0] ?? 0, offer);
    return tell(next, story);
  }
  if (derby && !asked(derby, "derby", aliveSince(derby))) {
    const yearly = stories.derby.weekend * yearlyIncome(state, world);
    const { state: next, story } = begin(state, derby, "derby", derby.clubIds[0] ?? 0, yearly);
    return tell(next, story);
  }
  return state;
}

// Answering.

const DEFAULTS: Record<TraditionAsk, TraditionAnswer> = {
  derby: "leave",
  falling: "one-sided",
  curse: "deny",
  ground: "build",
  chant: "club",
};

/** Unanswered questions take their free default when End Turn starts. */
export function settleTraditionStories(state: GameState, world: World): GameState {
  return state.traditionStories.running
    .filter((story) => story.answer === null)
    .reduce(
      (next, story) => answerTraditionStory(next, world, story.id, DEFAULTS[story.ask]),
      state,
    );
}

/** Why an answer cannot be given now, or null if it can. */
export function traditionAnswerBlocker(
  state: GameState,
  storyId: number,
  answer: TraditionAnswer,
): "tradition" | null {
  const story = state.traditionStories.running.find((s) => s.id === storyId);
  if (!story || story.answer !== null || !atSeat(state, story.traditionId)) return "tradition";
  if (answer === "help" && !activeClubs(state.flagship).some((club) => club.id === story.clubId))
    return "tradition";
  return null;
}

/** Cash in or out of the seat's league. */
function seatCash(state: GameState, amount: number): GameState {
  const countries = state.countries.map((country) =>
    country.countryId === state.flagship.countryId && country.league
      ? { ...country, league: { ...country.league, cash: country.league.cash + amount } }
      : country,
  );
  return { ...state, countries };
}

/** Applies an answer; its price is paid as the choice's cost. */
export function answerTraditionStory(
  state: GameState,
  world: World,
  storyId: number,
  answer: TraditionAnswer,
): GameState {
  const story = state.traditionStories.running.find((s) => s.id === storyId);
  if (!story || story.answer !== null) return state;
  const { derby, curse, chant } = world.config.culture.stories;
  const answered: TraditionStory = { ...story, answer };
  const tradition = atSeat(state, story.traditionId);
  if (!tradition) return finish(state, answered, "faded");
  const wait = (input: GameState, seasons: number | null, mode?: Tradition["mode"]) =>
    put(mode === undefined ? input : change(input, tradition.id, { mode }), {
      ...answered,
      dueSeason: seasons === null ? null : lastSeason(state) + seasons,
    });
  switch (answer) {
    case "weekend":
      return finish(change(state, tradition.id, { mode: "weekend" }), answered, "faded");
    case "apart":
      return wait(state, derby.later, "apart");
    case "leave":
      return wait(state, derby.later);
    case "help":
      return wait(helpClub(state, world, story.clubId), derby.helpSeasons);
    case "one-sided":
      return finish(state, answered, "faded");
    case "invite":
      return wait(state, 1, "invited");
    case "sell-curse":
      return wait(state, curse.mug, "sold");
    case "deny":
      return wait(state, curse.shrug);
    case "around":
      return wait(state, null, "around");
    case "wait": {
      // The order is taken back, and the money with it.
      const countries = state.countries.map((country) =>
        country.countryId === state.flagship.countryId && country.league
          ? {
              ...country,
              league: { ...country.league, venue: { ...country.league.venue, building: null } },
            }
          : country,
      );
      return wait(seatCash({ ...state, countries }, story.cash), 1);
    }
    case "build":
      return finish(state, answered, "faded");
    case "sell-chant":
      return wait(seatCash(state, story.cash), chant.seasons, "advert");
    case "keep-chant":
      return wait(state, chant.songSeasons, "kept");
    case "club":
      return wait(state, 1);
  }
}

/** A falling derby club's squad improves, and the other clubs take it badly. */
function helpClub(state: GameState, world: World, clubId: number): GameState {
  const { rating, stories } = world.config.flagship;
  const lift = world.config.culture.stories.derby.steps * stories.ratingStep;
  const clubs = state.flagship.clubs.map((club) =>
    club.id === clubId ? { ...club, rating: Math.min(rating.max, club.rating + lift) } : club,
  );
  const countries = state.countries.map((country) => {
    if (country.countryId !== state.flagship.countryId || !country.league) return country;
    const rung = HEALTH_LEVELS.indexOf(country.league.health) + 1;
    const health = HEALTH_LEVELS[Math.min(HEALTH_LEVELS.length - 1, rung)] ?? country.league.health;
    return { ...country, league: { ...country.league, health } };
  });
  return { ...state, countries, flagship: { ...state.flagship, clubs } };
}

// What comes of it.

/** Ends a tradition whose song was sold, and tells it in the story's own words. */
function soldOut(state: GameState, world: World, story: TraditionStory): GameState {
  const song = atSeat(state, story.traditionId);
  if (!song) return finish(state, story, "faded");
  const lost = { turn: state.turn, quarter: state.quarter, reason: "sold" as const, fans: 0 };
  const gone = change(state, song.id, { strength: 0, mode: null, lost });
  const told = landmarks.traditionLost(
    state.turn,
    state.quarter,
    song.countryId,
    song.id,
    song.type,
    "sold",
  );
  const mourned = mourn({ ...gone, landmarks: [...gone.landmarks, told] }, world, [song.id]);
  const moved = mourned.culture.traditions.find((t) => t.id === song.id)?.lost?.fans ?? 0;
  return finish(mourned, story, story.answer === "club" ? "undersold" : "advert", { moved });
}

/** Moves a story on once the season it waited for has ended. */
function advance(state: GameState, world: World, story: TraditionStory): GameState {
  const { derby, curse, chant } = world.config.culture.stories;
  const tradition = atSeat(state, story.traditionId);
  if (!tradition) return finish(state, story, "faded");
  const league = state.countries[seatIndex(state)]?.league;
  if (story.answer === "around") {
    if (league?.venue.building) return state;
    return finish(change(state, tradition.id, { mode: null }), story, "stand");
  }
  if (story.dueSeason === null || story.dueSeason > lastSeason(state)) return state;
  const place = placeOf(state, story.clubId);
  const seat = world.countries[seatIndex(state)];
  const fans = state.countries[seatIndex(state)]?.fans[PLAYER_INDEX];
  switch (story.answer) {
    case "apart":
      return finish(state, story, "quiet");
    case "leave":
      return finish(state, story, "still");
    case "help": {
      const last = state.flagship.seasons.at(-1);
      if (!last || weakClub(tradition, last, world) !== null)
        return finish(state, story, "spent", { place });
      const moved = Math.floor(
        derby.crowd *
          Math.max(0, (seat?.population ?? 0) - (fans?.casual ?? 0) - (fans?.hardcore ?? 0)),
      );
      const crowd = winCasual(change(state, tradition.id, { strength: 1 }), moved);
      return finish(crowd, story, "monday", { place, moved });
    }
    case "invite": {
      const moved = Math.floor(curse.stayAway * (fans?.casual ?? 0));
      const countries = loseCasual(state.countries, new Map([[state.flagship.countryId, moved]]));
      const over = change({ ...state, countries }, tradition.id, { mode: null });
      return finish(over, story, "watched", { place, moved });
    }
    case "sell-curse":
      return finish(state, story, "mug");
    case "deny":
      return finish(state, story, "shrug", { place });
    case "wait":
      return finish(state, story, league?.venue.building ? "faded" : "queue");
    case "sell-chant":
    case "club":
      return soldOut(state, world, story);
    case "keep-chant":
      return tradition.followers.length >= chant.countries
        ? finish(change(state, tradition.id, { mode: "song" }), story, "song")
        : finish(state, story, "faded");
    default:
      return state;
  }
}

function winCasual(state: GameState, moved: number): GameState {
  const countries = state.countries.map((country) =>
    country.countryId === state.flagship.countryId
      ? {
          ...country,
          fans: country.fans.map((f, i) =>
            i === PLAYER_INDEX ? { ...f, casual: f.casual + moved } : f,
          ),
        }
      : country,
  );
  return { ...state, countries };
}

/** A curse lifted this turn: its crowd, more for one everybody was watching (GDD v1.60). */
function liftCurses(state: GameState, world: World, before: GameState): GameState {
  const { crowdPerSeason, crowdMax } = world.config.culture.curse;
  const { soldReward, invitedReward } = world.config.culture.stories.curse;
  let next = state;
  for (const cursed of before.culture.traditions) {
    if (cursed.type !== "curse" || !living(cursed)) continue;
    const now = state.culture.traditions.find((t) => t.id === cursed.id);
    if (now?.lost?.reason !== "lifted") continue;
    const miracle = state.culture.traditions
      .filter((t) => t.type === "redemption" && t.clubIds[0] === cursed.clubIds[0])
      .at(-1);
    const [from = 0, to = 0] = miracle?.seasons ?? [];
    const factor =
      cursed.mode === "sold" ? soldReward : cursed.mode === "invited" ? invitedReward : 1;
    const share = factor * Math.min(crowdMax, crowdPerSeason * (to - from));
    let moved = 0;
    const countries = next.countries.map((country) => {
      if (country.countryId !== cursed.countryId) return country;
      const people = world.countries.find((c) => c.id === country.countryId)?.population ?? 0;
      const free = Math.max(0, people - country.fans.reduce((sum, f) => sum + f.hardcore, 0));
      return {
        ...country,
        fans: country.fans.map((f, i) => {
          if (i !== PLAYER_INDEX) return f;
          moved = Math.min(free, Math.floor(f.casual * share));
          return { ...f, casual: f.casual - moved, hardcore: f.hardcore + moved };
        }),
      };
    });
    next = { ...next, countries };
    if (miracle) next = change(next, miracle.id, { brought: { ...miracle.brought, fans: moved } });
  }
  return next;
}

/** A cursed club everybody was invited to watch, in the title race with a quarter left. */
function lastDay(state: GameState): GameState {
  const { flagship } = state;
  if (flagship.offseason || flagship.quartersPlayed !== flagship.seasonQuarters - 1) return state;
  const story = state.traditionStories.running.find((s) => s.answer === "invite");
  if (!story || !atSeat(state, story.traditionId)) return state;
  const table = rankTable(flagship.table);
  const at = table.findIndex((row) => row.clubId === story.clubId);
  const [first, second] = table;
  const own = table[at];
  if (at < 0 || at > 1 || !first || !second || !own) return state;
  const near: TraditionStory = { ...story, place: at + 1, moved: first.points - second.points };
  return tell(put(state, near), { ...near, outcome: "last-day" });
}

/** The traditions' stories move on, once a turn after culture has read its facts. */
export function updateTraditionStories(
  input: GameState,
  world: World,
  before: GameState,
  opened: boolean,
): GameState {
  if (input.outcome !== null) return input;
  let state = liftCurses(input, world, before);
  const ended = state.flagship.season !== before.flagship.season;
  if (ended) {
    const traditions = state.culture.traditions.map((t) => {
      const { now } = t.brought;
      if (now.fans === 0 && now.income === 0) return t;
      return { ...t, brought: { ...t.brought, now: { fans: 0, income: 0 }, last: now } };
    });
    state = { ...state, culture: { ...state.culture, traditions } };
  }
  for (const story of state.traditionStories.running) state = advance(state, world, story);
  state = lastDay(state);
  if (opened && !state.flagship.offseason && !ended)
    if (state.traditionStories.askedSeason < state.flagship.season)
      state = openingQuestion(state, world);
  return state;
}

/** Every way the traditions' stories are invalid. */
export function traditionStoryProblems(state: GameState): string[] {
  const problems: string[] = [];
  const seen = new Set<number>();
  for (const story of allTraditionStories(state)) {
    if (seen.has(story.id) || story.id >= state.traditionStories.nextId)
      problems.push(`tradition story ${story.id} has a bad id`);
    seen.add(story.id);
    if (!state.culture.traditions.some((t) => t.id === story.traditionId))
      problems.push(`tradition story ${story.id} names an unknown tradition`);
  }
  if (state.traditionStories.finished.some((story) => story.outcome === null))
    problems.push("a finished tradition story has no outcome");
  const types = ["derby", "curse", "venue", "chant"];
  for (const type of types) {
    const here = state.culture.traditions.filter(
      (t) => t.type === type && living(t) && t.countryId === state.flagship.countryId,
    );
    if (here.length > 1) problems.push(`the seat's country has ${here.length} of "${type}"`);
  }
  return problems;
}
