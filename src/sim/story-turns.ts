import type { LifeStoryKind } from "../content";
import { QUARTERS_PER_YEAR } from "./calendar";
import type { EventRecord, EventState } from "./events-state";
import { childFrom, childIsDistant, drawChild, familyMemberName, headName } from "./family";
import { ageOf, hasVoice } from "./fan-voices";
import { marketPrice } from "./federation";
import { backingPrice, backStarBlocker, newBacking } from "./flagship";
import { allStories } from "./life-stories";
import { landmarks } from "./records";
import { nextSeason } from "./reversal-answers";
import { fansOf, startReversal } from "./reversals";
import { nextFloat, type Rng, restoreRng, saveRng } from "./rng";
import {
  type FanRegular,
  type GameState,
  type Landmark,
  type LifeStory,
  type LifeStoryFacts,
  PLAYER_INDEX,
  type StoryChapterId,
  type World,
} from "./types";

// The turns of personal stories (GDD v1.49, tech plan 2.40 step 6), once at End Turn's end: those
// running come back and end, and a new one starts where a recorded fact makes one, while a place is
// free. Four kinds: a league director let go because the focus moved, a flagship player who became
// a star late, the child of the founder's heir, and a regular in the
// stands known for decades (GDD v1.61). The choice is the card's (events.yaml, trigger
// `lifeStory`); letting go is its free default. All draws are on the stories' own random stream.

const NO_FACTS: LifeStoryFacts = {
  distant: false,
  job: null,
  known: null,
  hardcoreFrom: null,
  hardcoreTo: null,
  age: null,
  seasons: null,
  scores: null,
  parent: null,
  place: null,
  child: null,
};

/** A story the world's facts allow now. */
export interface StoryStart {
  kind: LifeStoryKind;
  name: string;
  countryId: string;
  sportId: string;
  /** The director's id, the player's, or the parent's place among the family's heads. */
  subjectId: number;
  beganQuarter: number;
  facts: LifeStoryFacts;
}

/** The rival with the most fans in a country, if its following there is worth a story. */
function rivalThere(state: GameState, world: World, countryId: string): string | null {
  const index = world.countries.findIndex((country) => country.id === countryId);
  const least = world.config.lifeStories.minRivalShare * (world.countries[index]?.population ?? 1);
  let best = "";
  let most = 0;
  state.sports.forEach((sport, s) => {
    const fans = fansOf(state.countries[index], s);
    if (sport.kind !== "rival" || fans < least || fans <= most) return;
    best = sport.id;
    most = fans;
  });
  return best || null;
}

/** The child of the family's head, old enough to have an opinion. */
function heirStart(state: GameState, world: World, rng: Rng): StoryStart | null {
  const { heir } = world.config.lifeStories;
  const { family } = state.identity;
  const parent = family.heads.length - 1;
  const head = family.heads[parent];
  // The founder's own child is the first heir; the first story is about that heir's.
  if (!head || parent === 0 || head.handedOver !== null) return null;
  const since = state.quarter - head.tookOver;
  const from = childFrom(state, world);
  if (since < from || since >= from + heir.windowQuarters) return null;
  const countryId = state.anchorCountryId;
  const sportId = rivalThere(state, world, countryId);
  if (!sportId) return null;
  const child = drawChild(world, countryId, family, rng);
  return {
    kind: "heir",
    name: familyMemberName(world, countryId, family, child),
    countryId,
    sportId,
    subjectId: parent,
    beganQuarter: head.tookOver,
    facts: {
      ...NO_FACTS,
      distant: childIsDistant(state, world),
      age: heir.childAge,
      parent: headName(world, countryId, family, parent),
      child,
    },
  };
}

/** A player's seasons and scores so far. */
function careerFacts(state: GameState, id: number): Pick<LifeStoryFacts, "seasons" | "scores"> {
  const career = state.flagship.players.find((p) => p.id === id)?.career ?? [];
  return {
    seasons: career.length,
    scores: career.reduce((sum, line) => sum + line.scores, 0),
  };
}

/** A star the flagship made this turn after many ordinary seasons, whom the player could back. */
function lateBloomerStart(
  state: GameState,
  world: World,
  recent: readonly Landmark[],
): StoryStart | null {
  const { minSeasons, maxAge } = world.config.lifeStories.lateBloomer;
  const first = state.landmarks.find((l) => l.kind === "firstStar");
  for (const landmark of recent) {
    if (landmark.kind !== "seasonChampion") continue;
    const season = state.flagship.seasons.find((s) => s.season === landmark.season);
    for (const id of season?.newStarIds ?? []) {
      // The sport's first star has a card of their own (GDD v1.16).
      if (first?.kind === "firstStar" && first.playerId === id) continue;
      const player = state.flagship.players.find((p) => p.id === id);
      const debut = player?.career[0]?.season;
      if (!player || debut === undefined || player.finalSeason) continue;
      const played = landmark.season - debut + 1;
      const age = landmark.season - player.birthSeason;
      if (played < minSeasons || age > maxAge) continue;
      // The choice must be a real one: a backing slot is free.
      const blocker = backStarBlocker(state, world, id);
      if (blocker !== null && blocker !== "money") continue;
      const sportId = rivalThere(state, world, player.countryId);
      if (!sportId) continue;
      return {
        kind: "late-bloomer",
        name: player.name,
        countryId: player.countryId,
        sportId,
        subjectId: id,
        beganQuarter: Math.max(0, state.quarter - played * QUARTERS_PER_YEAR),
        facts: { ...NO_FACTS, age, ...careerFacts(state, id), place: player.birthplace },
      };
    }
  }
  return null;
}

/** A league director lately let go because the focus moved on, who left the sport bigger there. */
function directorStart(state: GameState, world: World): StoryStart | null {
  const { minQuarters, freshQuarters, minHardcore } = world.config.lifeStories.director;
  const terms = state.directors.past
    .filter(
      (term) =>
        term.reason === "focus" &&
        state.quarter - term.toQuarter <= freshQuarters &&
        term.toQuarter - term.fromQuarter >= minQuarters &&
        term.hardcoreOnLeaving >= minHardcore &&
        term.hardcoreOnLeaving > term.hardcoreOnArrival &&
        !state.focus.includes(term.countryId) &&
        state.flagship.countryId !== term.countryId &&
        !!state.countries.find((c) => c.countryId === term.countryId)?.league,
    )
    .sort((a, b) => b.hardcoreOnLeaving - a.hardcoreOnLeaving || a.id - b.id);
  for (const term of terms) {
    const sportId = rivalThere(state, world, term.countryId);
    if (!sportId) continue;
    return {
      kind: "director",
      name: term.name,
      countryId: term.countryId,
      sportId,
      subjectId: term.id,
      beganQuarter: term.fromQuarter,
      facts: {
        ...NO_FACTS,
        hardcoreFrom: Math.round(term.hardcoreOnArrival),
        hardcoreTo: Math.round(term.hardcoreOnLeaving),
      },
    };
  }
  return null;
}

/** A regular known for decades who asks for something: the one known longest, in a country not told. */
function fanStart(state: GameState, world: World): StoryStart | null {
  const { knownQuarters, spreadQuarters, gapQuarters } = world.config.lifeStories.fan;
  const { leaveAge } = world.config.fanVoices;
  const told = allStories(state).filter((s) => s.kind === "fan");
  if (told.some((s) => state.quarter - s.decidedQuarter < gapQuarters)) return null;
  const later = ({ countryId, metQuarter }: FanRegular): number => {
    const index = world.countries.findIndex((country) => country.id === countryId);
    const mixed =
      Math.imul(index + 1, 0x9e37_79b1) ^ Math.imul(metQuarter + state.seed, 0x85eb_ca6b);
    return ((mixed ^ (mixed >>> 15)) >>> 0) % (spreadQuarters + 1);
  };
  const regulars = state.fanVoices.regulars
    .filter(
      (regular) =>
        state.quarter - regular.metQuarter >= knownQuarters + later(regular) &&
        ageOf(regular, state.quarter) < leaveAge &&
        !told.some((s) => s.countryId === regular.countryId),
    )
    .sort((a, b) => a.metQuarter - b.metQuarter);
  for (const regular of regulars) {
    const { countryId } = regular;
    const index = world.countries.findIndex((country) => country.id === countryId);
    if (!hasVoice(state, world, index)) continue;
    const sportId = rivalThere(state, world, countryId);
    if (!sportId) continue;
    return {
      kind: "fan",
      name: regular.name,
      countryId,
      sportId,
      subjectId: index,
      beganQuarter: regular.metQuarter,
      facts: {
        ...NO_FACTS,
        job: regular.job,
        known: Math.floor((state.quarter - regular.metQuarter) / QUARTERS_PER_YEAR),
        age: ageOf(regular, state.quarter),
        place: regular.place,
      },
    };
  }
  return null;
}

/** Quarters drawn from a range, both ends included. */
function drawQuarters(rng: Rng, range: { min: number; max: number }): number {
  return range.min + Math.floor(nextFloat(rng) * (range.max - range.min + 1));
}

function tell(state: GameState, story: LifeStory, chapter: StoryChapterId): GameState {
  const told = landmarks.lifeStory(state.turn, state.quarter, story, chapter);
  return { ...state, landmarks: [...state.landmarks, told] };
}

function withStory(state: GameState, story: LifeStory): GameState {
  const running = state.lifeStories.running.map((s) => (s.id === story.id ? story : s));
  return { ...state, lifeStories: { ...state.lifeStories, running } };
}

/** Starts a story now; its card is told from the landmark. */
export function beginStory(state: GameState, world: World, rng: Rng, start: StoryStart): GameState {
  const { lifeStories } = state;
  // Key order follows the save schema, so a loaded state re-serializes identically.
  const story: LifeStory = {
    id: lifeStories.nextId,
    kind: start.kind,
    name: start.name,
    countryId: start.countryId,
    sportId: start.sportId,
    subjectId: start.subjectId,
    beganQuarter: start.beganQuarter,
    decidedQuarter: state.quarter,
    choice: null,
    returnDue: state.quarter + drawQuarters(rng, world.config.lifeStories.returnQuarters),
    returnedQuarter: null,
    endDue: null,
    endedQuarter: null,
    effect: null,
    effectUntil: null,
    push: null,
    openingSeason: null,
    openingDays: 0,
    again: null,
    facts: start.facts,
  };
  const running = [...lifeStories.running, story];
  const next = { ...lifeStories, nextId: lifeStories.nextId + 1, running };
  return tell({ ...state, lifeStories: next }, story, "decision");
}

/** What the person does now that they are back, by their kind and the choice. */
function outcomeOf(
  state: GameState,
  world: World,
  story: LifeStory,
): Pick<LifeStory, "effect" | "effectUntil" | "push"> {
  const { director, lateBloomer, heir, fan, worsen, pushQuarters } = world.config.lifeStories;
  const push = (effect: "softens" | "strengthens", factor: number) => ({
    effect,
    effectUntil: state.quarter + pushQuarters,
    push: factor,
  });
  const lasting = (effect: "youth" | "fans", quarters: number) => ({
    effect,
    effectUntil: state.quarter + quarters,
    push: null,
  });
  if (story.choice === "kept") {
    if (story.kind === "director") return push("softens", director.soften);
    if (story.kind === "heir") return lasting("fans", heir.quarters);
    if (story.kind === "fan") return lasting("fans", fan.quarters);
    return lasting("youth", lateBloomer.fieldQuarters);
  }
  if (story.kind === "late-bloomer") return push("strengthens", lateBloomer.strengthen);
  if (story.kind === "fan") return push("strengthens", fan.strengthen);
  // A director or a child who left starts a surge, or feeds the one already running.
  const running = state.reversals.running.some(
    (r) => r.countryId === story.countryId && r.sportId === story.sportId,
  );
  if (running) return push("strengthens", worsen);
  return { effect: "starts", effectUntil: null, push: null };
}

/** The person comes back, as the choice made them, and what that does begins. */
function comeBack(state: GameState, world: World, rng: Rng, story: LifeStory): GameState {
  const back: LifeStory = {
    ...story,
    returnedQuarter: state.quarter,
    endDue: state.quarter + drawQuarters(rng, world.config.lifeStories.endQuarters),
    ...outcomeOf(state, world, story),
    facts:
      story.kind === "late-bloomer"
        ? { ...story.facts, ...careerFacts(state, story.subjectId) }
        : story.facts,
  };
  const told = tell(withStory(state, back), back, "return");
  if (back.effect !== "starts") return told;
  const { sportId, countryId } = story;
  return startReversal(told, world, { causeId: "one-of-yours", sportId, countryId });
}

/** A running story's turn: an unanswered choice is settled, then it comes back or ends if due. */
function advanceStory(state: GameState, world: World, rng: Rng, before: LifeStory): GameState {
  const player =
    before.kind === "late-bloomer"
      ? state.flagship.players.find((p) => p.id === before.subjectId)
      : undefined;
  // A distant child thinks it over for a while, then is asked once more (GDD v1.61).
  if (before.choice === null && before.again && !before.again.asked) {
    if (state.quarter < before.again.quarter) return state;
    const asked = { ...before, again: { ...before.again, asked: true } };
    return tell(withStory(state, asked), asked, "again");
  }
  let story = before;
  // The card is settled by now, so no choice means letting go. A star passed over may be backed
  // later all the same.
  if (story.choice === null) story = { ...story, choice: "passed" };
  if (story.choice === "passed" && player?.backing) story = { ...story, choice: "kept" };
  const next = story === before ? state : withStory(state, story);
  if (story.returnedQuarter === null) {
    // A player comes back once they have retired.
    const playing = player !== undefined && player.retiredSeason === null;
    return state.quarter >= story.returnDue && !playing ? comeBack(next, world, rng, story) : next;
  }
  if (story.endDue === null || state.quarter < story.endDue) return next;
  const ended = { ...story, endedQuarter: state.quarter };
  const lifeStories = {
    ...next.lifeStories,
    running: next.lifeStories.running.filter((s) => s.id !== story.id),
    finished: [...next.lifeStories.finished, ended],
  };
  return tell({ ...next, lifeStories }, ended, "end");
}

/** The story the turn's facts start, if a place is free: the rarest kind first. */
function findStart(state: GameState, world: World, rng: Rng): StoryStart | null {
  const settings = world.config.lifeStories;
  const { running } = state.lifeStories;
  const from = (settings.fromYear - world.config.calendar.startYear) * QUARTERS_PER_YEAR;
  const told = allStories(state);
  const last = Math.max(Number.NEGATIVE_INFINITY, ...told.map((s) => s.decidedQuarter));
  if (
    state.quarter < from ||
    running.length >= settings.running ||
    state.quarter - last < settings.gapQuarters
  )
    return null;
  const recent = state.landmarks.slice(state.events.landmarkCursor);
  // The rarest first, but never the same kind twice in a row while another is ready (GDD v1.61).
  const readers: readonly [LifeStoryKind, () => StoryStart | null][] = [
    ["heir", () => heirStart(state, world, rng)],
    ["late-bloomer", () => lateBloomerStart(state, world, recent)],
    ["director", () => directorStart(state, world)],
    ["fan", () => fanStart(state, world)],
  ];
  const before = told.find((s) => s.decidedQuarter === last)?.kind;
  const kinds = [
    ...readers.filter(([kind]) => kind !== before),
    ...readers.filter(([kind]) => kind === before),
  ];
  for (const [, read] of kinds) {
    const start = read();
    // Nobody is told twice, and two stories never share a country or a kind.
    if (
      start &&
      !told.some((s) => s.kind === start.kind && s.subjectId === start.subjectId) &&
      !running.some((s) => s.kind === start.kind || s.countryId === start.countryId)
    )
      return start;
  }
  return null;
}

/** Stories come back, end and start, at End Turn's end. */
export function updateLifeStories(state: GameState, world: World): GameState {
  if (state.outcome !== null) return state;
  const rng = restoreRng(state.lifeStories.rng);
  let next = state;
  for (const story of state.lifeStories.running) next = advanceStory(next, world, rng, story);
  const start = findStart(next, world, rng);
  if (start) next = beginStory(next, world, rng, start);
  return { ...next, lifeStories: { ...next.lifeStories, rng: saveRng(rng) } };
}

/** The story a card tells. */
export function toldStory(
  state: Pick<GameState, "lifeStories">,
  event: Pick<EventRecord, "facts">,
): LifeStory | undefined {
  return allStories(state).find((s) => s.id === event.facts.story?.storyId);
}

/** Why the person cannot be kept close now, or null if they can. */
export function keepBlocker(
  state: GameState,
  world: World,
  event: Pick<EventRecord, "facts">,
): "star" | "slots" | "league" | "missing" | null {
  const story = toldStory(state, event);
  if (!story) return "missing";
  if (story.kind === "director")
    return state.countries.find((c) => c.countryId === story.countryId)?.league ? null : "league";
  if (story.kind === "heir" || story.kind === "fan") return null;
  const blocker = backStarBlocker(state, world, story.subjectId);
  if (blocker === null || blocker === "money") return null;
  return blocker === "slots" ? "slots" : "star";
}

/** What keeping the person close costs now: a star's backing, a fan's request; the others are paid as they go. */
export function keepPrice(
  state: GameState,
  world: World,
  event: Pick<EventRecord, "facts">,
): number {
  const story = toldStory(state, event);
  if (story?.kind === "late-bloomer") return backingPrice(state, world);
  if (story?.kind !== "fan") return 0;
  const index = world.countries.findIndex((country) => country.id === story.countryId);
  return marketPrice(state, world, index, world.config.lifeStories.fan.price);
}

/** Keeps the person close (its price is paid as the choice's cost). */
export function keepClose(
  state: GameState,
  world: World,
  event: Pick<EventRecord, "facts">,
): GameState {
  const story = toldStory(state, event);
  if (!story) return state;
  const { againQuarters, againDays } = world.config.lifeStories.heir;
  // A distant child turns the first offer down (GDD v1.61).
  if (story.facts.distant && story.again === null)
    return withStory(state, {
      ...story,
      again: { quarter: state.quarter + againQuarters, asked: false },
    });
  const openingSeason = story.kind === "heir" ? nextSeason(state) : null;
  const openingDays = openingSeason === null ? 0 : story.again ? againDays : 1;
  const next = withStory(state, { ...story, choice: "kept", openingSeason, openingDays });
  if (story.kind !== "late-bloomer") return next;
  // The posters are a backing like any other (GDD v1.16).
  const { season } = next.flagship;
  const backing = newBacking(season, backingPrice(state, world));
  const players = next.flagship.players.map((player) =>
    player.id === story.subjectId ? { ...player, backing } : player,
  );
  return { ...next, flagship: { ...next.flagship, players } };
}

/** Whether a story's card already asks about a star's breakout, in place of the backing card. */
export function storyTellsStar(state: Pick<GameState, "lifeStories">, playerId: number): boolean {
  return state.lifeStories.running.some(
    (s) => s.kind === "late-bloomer" && s.subjectId === playerId && s.choice === null,
  );
}

/** Offers the cards the recent landmarks call for; none takes a slot. */
export function offerStoryCards(
  state: GameState,
  world: World,
  recent: readonly Landmark[],
  events: EventState,
): EventState {
  const pending = [...events.pending];
  let nextId = events.nextId;
  for (const landmark of recent) {
    if (landmark.kind !== "lifeStory") continue;
    const story = allStories(state).find((s) => s.id === landmark.storyId);
    if (!story) continue;
    const tells =
      landmark.chapter === "return" || landmark.chapter === "end" ? landmark.chapter : story.kind;
    const card = world.events.cards.find((c) => c.lifeStory === tells);
    const country = state.countries.find((c) => c.countryId === story.countryId);
    const fans = country?.fans[PLAYER_INDEX];
    if (!card || !country || !fans) continue;
    pending.push({
      id: nextId++,
      templateId: card.id,
      countryId: story.countryId,
      turn: state.turn,
      quarter: landmark.quarter,
      // Key order follows the save schema, so a loaded state re-serializes identically.
      facts: {
        casual: fans.casual,
        hardcore: fans.hardcore,
        leagueTier: country.league?.tier ?? null,
        health: country.league?.health ?? null,
        rivalId: null,
        season: null,
        star: null,
        tradition: null,
        deal: null,
        venue: null,
        hall: null,
        countermove: null,
        championship: null,
        legacy: null,
        stoppage: null,
        story: {
          storyId: story.id,
          kind: story.kind,
          chapter: landmark.chapter,
          choice: story.choice,
        },
      },
      resolution: null,
    });
  }
  return { ...events, pending, nextId };
}
