import type { StarAnswer, StarOutcome } from "../content";
import { leagueIncomePerQuarter } from "./deals";
import { playerStandings } from "./elite";
import { eliteCountries } from "./elite-places";
import {
  activeClubs,
  backedStars,
  capInForce,
  dropStar,
  leadingPlayer,
  loseCasual,
  newStarWage,
  playerLeaves,
  seatStars,
} from "./flagship";
import { demoteHardcore, runningCostPerQuarter } from "./leagues";
import { landmarks } from "./records";
import { nextFloat, type Rng, restoreRng, saveRng } from "./rng";
import { shapeFactors } from "./shape";
import { transferStandout } from "./standouts";
import { mentorCandidate } from "./star-cards";
import { allStarStories, recordChase, takesPlace } from "./star-facts";
import { type GameState, PLAYER_INDEX, type Player, type StarStory, type World } from "./types";

// Running stories about the flagship's stars (GDD v1.59, build plan 2.51): a rivalry, a contract that
// ends, a record chase and a decline. Each starts from a season's recorded facts, asks the player
// something and comes back later because of the answer. They move on once a season, in the turn it
// ends (`updateStarStories`); an unanswered one takes its free default when End Turn starts
// (`settleStarStories`). Contracts end here too: a star without a story of their own signs, moves or
// leaves by themselves. All draws are on the stories' own random stream.

const find = (state: GameState, id: number | null): Player | undefined =>
  state.flagship.players.find((player) => player.id === id);

/** The star, if still playing in the commissioner's league. */
const atSeat = (state: GameState, id: number | null): Player | undefined =>
  seatStars(state.flagship).find((player) => player.id === id);

/** The last season finished. */
const lastSeason = (state: GameState): number => state.flagship.season - 1;

function put(state: GameState, story: StarStory): GameState {
  const running = state.starStories.running.map((s) => (s.id === story.id ? story : s));
  return { ...state, starStories: { ...state.starStories, running } };
}

function tell(state: GameState, story: StarStory): GameState {
  const told = landmarks.starStory(
    state.turn,
    state.quarter,
    state.flagship.countryId,
    story.id,
    story.outcome,
  );
  return { ...state, landmarks: [...state.landmarks, told] };
}

/** Ends a story with what came of it, telling it unless nothing is left to say. */
function finish(
  state: GameState,
  story: StarStory,
  outcome: StarOutcome,
  told = true,
  change: Partial<StarStory> = {},
): GameState {
  const ended: StarStory = { ...story, ...change, outcome, dueSeason: null };
  const { starStories } = state;
  const next = {
    ...state,
    starStories: {
      ...starStories,
      running: starStories.running.filter((s) => s.id !== story.id),
      finished: [...starStories.finished, ended],
    },
  };
  return told ? tell(next, ended) : next;
}

type Start = Pick<StarStory, "kind" | "playerId"> & Partial<StarStory>;

/** Starts a story; its card is told from the landmark. */
function begin(state: GameState, start: Start): GameState {
  const { starStories } = state;
  // Key order follows the save schema, so a loaded state re-serializes identically.
  const story: StarStory = {
    id: starStories.nextId,
    kind: start.kind,
    playerId: start.playerId,
    otherId: start.otherId ?? null,
    clubId: find(state, start.playerId)?.clubId ?? 0,
    season: lastSeason(state),
    stage: 1,
    answer: null,
    dueSeason: null,
    outcome: null,
    from: start.from ?? 0,
    to: start.to ?? 0,
    ask: start.ask ?? 1,
    toId: start.toId ?? null,
    toClubId: start.toClubId ?? null,
    moved: 0,
  };
  const next = {
    ...state,
    starStories: {
      ...starStories,
      nextId: story.id + 1,
      running: [...starStories.running, story],
    },
  };
  return tell(next, story);
}

// Contracts.

/** The pay a star asks for, as a multiple of a new star's: seasons, backing, a world title, and the
 * most another backed star earns. */
export function contractAsk(state: GameState, world: World, star: Player): number {
  const { perSeason, perInfluence } = world.config.flagship.payroll;
  const { seasons, worldTitleRaise } = world.config.flagship.contracts;
  const played = Math.max(0, lastSeason(state) - (star.starSince ?? 0));
  const champion = state.worldChampionship.tournaments.some(
    (cup) =>
      cup.season > lastSeason(state) - seasons &&
      cup.teams
        .find((team) => team.countryId === cup.championId)
        ?.players.some((member) => member.playerId === star.id),
  );
  const own =
    (1 + perSeason * played) *
    (1 + perInfluence * (star.backing?.influence ?? 0)) *
    (champion ? worldTitleRaise : 1);
  const others = backedStars(state.flagship)
    .filter((other) => other.id !== star.id)
    .map((other) => other.contract?.pay ?? 1);
  const ask = Math.max(own, star.contract?.pay ?? 1, ...others);
  return capInForce(state, world)
    ? Math.min(ask, world.config.flagship.agreement.cap.starWageLimit)
    : ask;
}

/** Half of what they ask, and never less than they earn. */
export const halfOffer = (star: Player | undefined, ask: number): number =>
  Math.max(star?.contract?.pay ?? 1, ask / 2);

/** A star's yearly wage at a pay, in cash. */
export function yearlyWage(state: GameState, world: World, pay: number): number {
  const seat = world.countries.findIndex((c) => c.id === state.flagship.countryId);
  const tier = state.countries[seat]?.league?.tier;
  if (tier === undefined) return 0;
  const running = runningCostPerQuarter(world, seat, tier, state);
  return 4 * pay * newStarWage(running, leagueIncomePerQuarter(state, world, seat), world);
}

/** Who would take a star: the Elite league at home, else the strongest one abroad. */
function suitorAbroad(state: GameState, world: World, star: Player): string | null {
  const held = eliteCountries(state);
  held.delete(state.flagship.countryId);
  if (held.size === 0) return null;
  if (held.has(star.countryId)) return star.countryId;
  return (
    playerStandings(state, world).find((entry) => held.has(entry.countryId))?.countryId ?? null
  );
}

/** The strongest club at the seat above the star's own whose leading player is no star. */
function suitorClub(state: GameState, star: Player): number | null {
  const { flagship } = state;
  const clubs = activeClubs(flagship);
  const own = clubs.find((club) => club.id === star.clubId)?.rating ?? 0;
  const open = clubs
    .filter((club) => {
      const leader = leadingPlayer(flagship, club.id);
      return club.rating > own && leader && leader.starSince === null && !leader.backing;
    })
    .sort((a, b) => b.rating - a.rating || a.id - b.id);
  return open[0]?.id ?? null;
}

function sign(state: GameState, world: World, id: number, pay: number, from: number): GameState {
  const contract = { until: from + world.config.flagship.contracts.seasons, pay };
  const players = state.flagship.players.map((p) => (p.id === id ? { ...p, contract } : p));
  return { ...state, flagship: { ...state.flagship, players } };
}

/** The star signs with an Elite league abroad: a place there, and half of their fans gone here. */
function goAbroad(state: GameState, world: World, star: Player, toId: string): GameState {
  const { id, name, countryId, birthplace, birthSeason, peakSkill, skill } = star;
  const abroad = { id, name, countryId, bornIn: countryId, birthplace, birthSeason };
  return transferStandout(
    playerLeaves(state, world, id, toId),
    world,
    { ...abroad, peakSkill, skill, finalSeason: false },
    toId,
  );
}

/** The star and a stronger club's leading player change places, at the pay they had. */
function changeClub(state: GameState, world: World, star: Player, clubId: number): GameState {
  const other = leadingPlayer(state.flagship, clubId);
  const players = state.flagship.players.map((p) =>
    p.id === star.id ? { ...p, clubId } : p.id === other?.id ? { ...p, clubId: star.clubId } : p,
  );
  const moved = landmarks.starMoved(
    state.turn,
    state.quarter,
    state.flagship.countryId,
    lastSeason(state),
    star.id,
    star.clubId,
    clubId,
    star.backing !== null,
  );
  return sign(
    {
      ...state,
      flagship: { ...state.flagship, players },
      landmarks: [...state.landmarks, moved],
    },
    world,
    star.id,
    star.contract?.pay ?? 1,
    lastSeason(state),
  );
}

/** Contracts of stars nobody was asked about: they sign again, or go where someone wants them. */
function endContracts(input: GameState, world: World, rng: Rng): GameState {
  const { renewChance, abroadChance } = world.config.flagship.contracts;
  const stay = 1 - (1 - renewChance) * shapeFactors(world, input).starMoves;
  const told = new Set(
    input.starStories.running
      .filter((s) => s.kind === "contract" && s.outcome === null)
      .map((s) => s.playerId),
  );
  let state = input;
  for (const star of seatStars(input.flagship)) {
    const until = star.contract?.until ?? 0;
    if (until > lastSeason(state) || told.has(star.id)) continue;
    const signs = nextFloat(rng) < stay;
    const travels = nextFloat(rng) < abroadChance;
    // One in their last season plays it out.
    if (star.finalSeason) {
      const pay = star.contract?.pay ?? 1;
      state = sign(state, world, star.id, pay, lastSeason(state));
      continue;
    }
    const now = atSeat(state, star.id);
    if (!now) continue;
    const toId = signs || !travels ? null : suitorAbroad(state, world, now);
    const clubId = signs ? null : suitorClub(state, now);
    if (toId) {
      const left = landmarks.starLeft(
        state.turn,
        state.quarter,
        state.flagship.countryId,
        lastSeason(state),
        now.id,
        now.clubId,
        toId,
      );
      state = goAbroad(state, world, now, toId);
      state = { ...state, landmarks: [...state.landmarks, left] };
    } else if (clubId !== null) state = changeClub(state, world, now, clubId);
    else state = sign(state, world, now.id, contractAsk(state, world, now), lastSeason(state));
  }
  return state;
}

/** A season later: the star who was told to go, or turned half down, goes. */
function endStandoff(state: GameState, world: World, story: StarStory): GameState {
  const star = atSeat(state, story.playerId);
  if (!star) return finish(state, story, "faded", false);
  if (star.finalSeason) {
    const pay = star.contract?.pay ?? 1;
    return finish(sign(state, world, star.id, pay, lastSeason(state)), story, "faded", false);
  }
  const scores = star.career.at(-1)?.scores ?? 0;
  const toId = suitorAbroad(state, world, star);
  const clubId = suitorClub(state, star);
  if (toId) {
    const fans = Math.round(
      world.config.flagship.stars.leaveShare * (star.backing?.fans.seat ?? 0),
    );
    const gone: StarStory = {
      ...story,
      toId,
      to: scores,
      moved: fans,
      outcome: story.answer === "half" ? "angry" : "gone",
      dueSeason: lastSeason(state) + world.config.flagship.contracts.elsewhereSeasons,
    };
    return tell(put(goAbroad(state, world, star, toId), gone), gone);
  }
  if (clubId !== null)
    return finish(changeClub(state, world, star, clubId), story, "club", true, {
      toId: null,
      toClubId: clubId,
      to: scores,
    });
  const pay = star.contract?.pay ?? 1;
  return finish(sign(state, world, star.id, pay, lastSeason(state)), story, "stayed");
}

/** Seasons after a star went abroad: still playing there, or not worth a line. */
function elsewhere(state: GameState, story: StarStory): GameState {
  const name = find(state, story.playerId)?.name;
  const there = state.standouts.players.some(
    (player) => player.name === name && player.countryId === story.toId,
  );
  return finish(state, story, there ? "elsewhere" : "faded", there);
}

// The chapters of each story, once the season they wait for has ended.

function advance(state: GameState, world: World, story: StarStory): GameState {
  if (story.dueSeason === null || story.dueSeason > lastSeason(state)) return state;
  switch (story.kind) {
    case "contract":
      return story.outcome === null ? endStandoff(state, world, story) : elsewhere(state, story);
    case "record": {
      if (story.answer === "retire") return finish(state, story, "second");
      // The record itself is a front page of its own (`scoringRecord`).
      const player = find(state, story.playerId);
      const chase = player && recordChase(state.flagship, player);
      const made = state.landmarks.some(
        (l) =>
          l.kind === "scoringRecord" &&
          l.playerId === story.playerId &&
          l.season === story.dueSeason,
      );
      return finish(state, story, made ? "made" : "short", !made, {
        from: chase?.scores ?? story.from,
        to: chase?.record ?? story.to,
      });
    }
    case "decline":
      return endDecline(state, world, story);
    case "rivalry":
      return advanceRivalry(state, world, story);
  }
}

/** The best season in a star's recent past, the last left out. */
function recentBest(star: Player, span: number): number {
  return Math.max(0, ...star.career.slice(-span - 1, -1).map((line) => line.scores));
}

function endDecline(state: GameState, world: World, story: StarStory): GameState {
  const { share, loss } = world.config.flagship.starStories.decline;
  const star = find(state, story.playerId);
  if (story.answer === "teach") {
    if (star?.retiredSeason === null && star.backing?.mentee === story.otherId)
      return put(state, { ...story, dueSeason: lastSeason(state) + 1 });
    const taught = find(state, story.otherId)?.backing?.season === lastSeason(state) + 1;
    return finish(state, story, taught ? "taught" : "faded", taught);
  }
  if (!star?.backing || star.backing.honors || star.retiredSeason !== null)
    return finish(state, story, "faded", false);
  const scores = star.career.at(-1)?.scores ?? 0;
  if (scores > share * story.from) return finish(state, story, "back", true, { to: scores });
  // Another bad season in the public eye: some of the fans they won stop following.
  const lost = Math.round(loss * star.backing.fans.seat);
  const fans = { ...star.backing.fans, seat: star.backing.fans.seat - lost };
  const backing = { ...star.backing, fans };
  const next = {
    ...state,
    countries: loseCasual(state.countries, new Map([[state.flagship.countryId, lost]])),
    flagship: {
      ...state.flagship,
      players: state.flagship.players.map((p) => (p.id === star.id ? { ...p, backing } : p)),
    },
  };
  return finish(next, story, "limp", true, { to: scores, moved: lost });
}

function advanceRivalry(state: GameState, world: World, story: StarStory): GameState {
  const { closeShare, crowd, ugly } = world.config.flagship.starStories.rivalry;
  // A season that boiled is judged even if it was the last for one of them.
  const played = (id: number | null) => {
    const player = find(state, id);
    return player?.career.at(-1)?.season === lastSeason(state) ? player : undefined;
  };
  const there = story.stage === 2 ? played : (id: number | null) => atSeat(state, id);
  const one = there(story.playerId);
  const two = there(story.otherId);
  if (!one || !two || story.answer === "stay-out") return finish(state, story, "faded");
  if (story.answer === "poster")
    return finish(state, story, one.backing && two.backing ? "poster" : "faded");
  if (story.stage === 1) {
    const asked: StarStory = { ...story, stage: 2, answer: null, dueSeason: null };
    return tell(put(state, asked), asked);
  }
  // It boiled for a season: how close their clubs finished decides how it is remembered.
  const table = state.flagship.seasons.at(-1)?.standings ?? [];
  const row = (clubId: number) => table.find((entry) => entry.clubId === clubId);
  const clubIds = [one, two].map((p) => p.career.at(-1)?.clubId ?? p.clubId).sort((x, y) => x - y);
  const [a, b] = clubIds.map(row);
  const gap = a && b ? Math.abs(a.points - b.points) : Number.POSITIVE_INFINITY;
  const most = (a?.played ?? 0) * world.config.flagship.points.win;
  const homes = new Set([state.flagship.countryId, one.countryId, two.countryId]);
  if (gap > closeShare * most) {
    const countries = state.countries.map((country) =>
      country.countryId === state.flagship.countryId
        ? {
            ...country,
            fans: country.fans.map((f, i) => (i === PLAYER_INDEX ? demoteHardcore(f, ugly) : f)),
          }
        : country,
    );
    return finish({ ...state, countries }, story, "ugly");
  }
  let moved = 0;
  const countries = state.countries.map((country, index) => {
    const own = country.fans[PLAYER_INDEX];
    if (!own || !homes.has(country.countryId)) return country;
    const people = world.countries[index]?.population ?? 0;
    // Abroad only those who follow the sport already talk about it: a share of its fans.
    const reach = Math.max(0, people - own.casual - own.hardcore);
    const seat = country.countryId === state.flagship.countryId;
    const won = Math.floor(seat ? crowd * reach : Math.min(reach, crowd * own.casual));
    if (seat) moved = won;
    const fans = country.fans.map((f, i) =>
      i === PLAYER_INDEX ? { ...f, casual: f.casual + won } : f,
    );
    return { ...country, fans };
  });
  const stokes = [...state.culture.stokes, { clubIds, season: lastSeason(state) }];
  const next = { ...state, countries, culture: { ...state.culture, stokes } };
  return finish(next, story, "great", true, { moved });
}

// Starting.

/** Contracts a backed star's card asks about: the season about to be played is its last. */
function startContracts(input: GameState, world: World): GameState {
  let state = input;
  for (const star of seatStars(input.flagship)) {
    if (!star.backing || star.finalSeason || !star.contract) continue;
    if (star.contract.until > lastSeason(state) + 1) continue;
    if (state.starStories.running.some((s) => s.kind === "contract" && s.playerId === star.id))
      continue;
    const toId = suitorAbroad(state, world, star);
    const { pay } = star.contract;
    // The one whose pay they have read about, if it set the price.
    const ask = contractAsk(state, world, star);
    const dearer = backedStars(state.flagship).find(
      (other) => other.id !== star.id && other.contract?.pay === ask && ask > pay,
    );
    state = begin(state, {
      kind: "contract",
      playerId: star.id,
      otherId: dearer?.id ?? null,
      from: pay,
      ask,
      toId,
      toClubId: toId ? null : suitorClub(state, star),
    });
  }
  return state;
}

/** Stars who played their last season and are held for the record (chasesRecord, flagship.ts). */
function startRecords(input: GameState): GameState {
  let state = input;
  const over = input.flagship.seasons.at(-1)?.season;
  for (const star of seatStars(input.flagship)) {
    // A star announced for next season has no chase to ask about yet: only one held is past it.
    const announced = input.landmarks.some(
      (l) => l.kind === "starFinalSeason" && l.playerId === star.id && l.season === over,
    );
    if (!star.finalSeason || announced || over !== lastSeason(input)) continue;
    if (allStarStories(state).some((s) => s.kind === "record" && s.playerId === star.id)) continue;
    const chase = recordChase(state.flagship, star);
    if (!chase) continue;
    state = begin(state, {
      kind: "record",
      playerId: star.id,
      otherId: chase.holderId,
      from: chase.scores,
      to: chase.record,
    });
  }
  return state;
}

/** A backed star who scored far less than they used to. */
function declineStart(state: GameState, world: World): Start | null {
  const { share, span } = world.config.flagship.starStories.decline;
  for (const star of seatStars(state.flagship)) {
    if (!star.backing || star.backing.mentee !== null || star.finalSeason) continue;
    const line = star.career.at(-1);
    const best = recentBest(star, span);
    if (!line || line.season !== lastSeason(state) || line.scores > share * best || best === 0)
      continue;
    const busy = allStarStories(state).some(
      (s) => s.playerId === star.id && (s.kind === "decline" || s.outcome === null),
    );
    if (busy) continue;
    const pupil = mentorCandidate(state, world, star, lastSeason(state));
    return {
      kind: "decline",
      playerId: star.id,
      otherId: pupil?.id ?? null,
      from: best,
      to: line.scores,
    };
  }
  return null;
}

/** Two stars who were the top two scorers, or led the top two clubs, more than once lately. */
function rivalryStart(state: GameState, world: World): Start | null {
  const { span, seasons } = world.config.flagship.starStories.rivalry;
  const stars = seatStars(state.flagship).filter((star) => !star.finalSeason);
  const recent = state.flagship.seasons.slice(-span);
  if (recent.at(-1)?.season !== lastSeason(state)) return null;
  const pairOf = (ids: (number | undefined)[]) =>
    ids.every((id) => stars.some((star) => star.id === id))
      ? [...(ids as number[])].sort((a, b) => a - b).join()
      : null;
  const met = recent.map((summary) => {
    const line = (p: Player) => p.career.find((l) => l.season === summary.season);
    const scorers = state.flagship.players
      .filter((p) => line(p))
      .sort((a, b) => (line(b)?.scores ?? 0) - (line(a)?.scores ?? 0) || a.id - b.id)
      .slice(0, 2)
      .map((p) => p.id);
    const leaderOf = (clubId: number) =>
      state.flagship.players.find((p) => line(p)?.clubId === clubId)?.id;
    return new Set([
      pairOf(scorers),
      pairOf([leaderOf(summary.championId), leaderOf(summary.runnerUpId)]),
    ]);
  });
  for (const pair of met.at(-1) ?? []) {
    if (!pair || met.filter((set) => set.has(pair)).length < seasons) continue;
    const [playerId = 0, otherId = 0] = pair.split(",").map(Number);
    const known = allStarStories(state).some(
      (s) =>
        (s.kind === "rivalry" && [s.playerId, s.otherId].includes(playerId)) ||
        (s.kind === "rivalry" && [s.playerId, s.otherId].includes(otherId)) ||
        (s.outcome === null && [playerId, otherId].includes(s.playerId)),
    );
    if (known || playerId === otherId) continue;
    const scores = (id: number) => find(state, id)?.career.at(-1)?.scores ?? 0;
    return { kind: "rivalry", playerId, otherId, from: scores(playerId), to: scores(otherId) };
  }
  return null;
}

/** Star stories move on, contracts end and new stories start, in the turn a season ends. */
export function updateStarStories(state: GameState, world: World, before: GameState): GameState {
  if (state.outcome !== null || state.flagship.season === before.flagship.season) return state;
  const rng = restoreRng(state.starStories.rng);
  let next = state;
  for (const story of state.starStories.running) next = advance(next, world, story);
  next = endContracts(next, world, rng);
  next = startRecords(startContracts(next, world));
  const { running } = world.config.flagship.starStories;
  for (const read of [declineStart, rivalryStart]) {
    if (next.starStories.running.filter(takesPlace).length >= running) break;
    const start = read(next, world);
    if (start) next = begin(next, start);
  }
  return { ...next, starStories: { ...next.starStories, rng: saveRng(rng) } };
}

/** Each kind's free default, for a card nobody answered. */
const DEFAULTS: Record<StarStory["kind"], readonly [StarAnswer, StarAnswer]> = {
  rivalry: ["stay-out", "let-boil"],
  contract: ["let-go", "let-go"],
  record: ["retire", "retire"],
  decline: ["keep", "keep"],
};

/** Unanswered stories take their default when End Turn starts (after every card is settled). */
export function settleStarStories(state: GameState, world: World): GameState {
  let next = state;
  for (const story of state.starStories.running)
    if (story.answer === null)
      next = answerStarStory(
        next,
        world,
        story.id,
        DEFAULTS[story.kind][story.stage - 1] ?? "keep",
      );
  return next;
}

/** Applies an answer; its price is paid as the choice's cost. */
export function answerStarStory(
  state: GameState,
  world: World,
  storyId: number,
  answer: StarAnswer,
): GameState {
  const story = state.starStories.running.find((s) => s.id === storyId);
  if (!story || story.answer !== null) return state;
  const { contracts, starStories } = world.config.flagship;
  const wait = (seasons: number) =>
    put(state, { ...story, answer, dueSeason: lastSeason(state) + seasons });
  const answered: StarStory = { ...story, answer };
  const retire = (input: GameState) => {
    const star = find(input, story.playerId);
    if (!star || star.retiredSeason !== null) return input;
    const told = landmarks.starLandmark(
      "starRetired",
      input.turn,
      input.quarter,
      input.flagship.countryId,
      lastSeason(input),
      star.id,
      star.clubId,
    );
    const gone = playerLeaves(input, world, star.id, null);
    return { ...gone, landmarks: [...gone.landmarks, told] };
  };
  switch (answer) {
    case "sell":
    case "poster":
    case "stay-out":
      return wait(starStories.rivalry.later);
    case "let-boil":
    case "let-go":
    case "keep":
    case "more":
      return wait(1);
    case "calm":
      return finish(state, answered, "calm");
    case "pay": {
      const star = find(state, story.playerId);
      const from = Math.max(star?.contract?.until ?? 0, lastSeason(state));
      return finish(sign(state, world, story.playerId, story.ask, from), answered, "paid", false);
    }
    case "half": {
      const rng = restoreRng(state.starStories.rng);
      const accepts = nextFloat(rng) < contracts.halfAccept;
      const rolled = { ...state, starStories: { ...state.starStories, rng: saveRng(rng) } };
      const star = find(state, story.playerId);
      const from = Math.max(star?.contract?.until ?? 0, lastSeason(state));
      if (accepts) {
        const pay = halfOffer(star, story.ask);
        return finish(sign(rolled, world, story.playerId, pay, from), answered, "signed");
      }
      // Told at once, and remembered: they play the season angry and go when it ends.
      const refused: StarStory = { ...answered, dueSeason: lastSeason(state) + 1 };
      return tell(put(rolled, refused), { ...refused, outcome: "refused" });
    }
    case "farewell": {
      // An honored star's fans stay (GDD v1.16, v1.59).
      const players = state.flagship.players.map((p) =>
        p.id === story.playerId && p.backing
          ? { ...p, backing: { ...p.backing, honors: true } }
          : p,
      );
      const honored = { ...state, flagship: { ...state.flagship, players } };
      return finish(retire(honored), answered, "farewell");
    }
    case "retire": {
      const due = { ...answered, dueSeason: lastSeason(state) + 1 };
      return retire(put(state, due));
    }
    case "teach": {
      const players = state.flagship.players.map((p) =>
        p.id === story.playerId && p.backing
          ? { ...p, backing: { ...p.backing, mentee: story.otherId } }
          : p,
      );
      const teaching = { ...state, flagship: { ...state.flagship, players } };
      return put(teaching, { ...answered, dueSeason: lastSeason(state) + 1 });
    }
    case "stop":
      return finish(dropStar(state, world, story.playerId), answered, "stopped", false);
  }
}

/** Why an answer cannot be given now, or null if it can. */
export function answerStarBlocker(
  state: GameState,
  storyId: number,
  answer: StarAnswer,
): "star" | "bothBacked" | "noPupil" | null {
  const story = state.starStories.running.find((s) => s.id === storyId);
  const star = atSeat(state, story?.playerId ?? 0);
  if (!story || story.answer !== null || !star) return "star";
  if (answer === "poster")
    return star.backing && atSeat(state, story.otherId)?.backing ? null : "bothBacked";
  if (answer === "teach") {
    const pupil = find(state, story.otherId);
    const ready = pupil && pupil.retiredSeason === null && !pupil.backing && !pupil.starSince;
    return ready && star.backing ? null : "noPupil";
  }
  return answer === "stop" && !star.backing ? "star" : null;
}

/** Every way the star stories are invalid. */
export function starStoryProblems(state: GameState): string[] {
  const problems: string[] = [];
  const seen = new Set<number>();
  for (const story of allStarStories(state)) {
    if (seen.has(story.id) || story.id >= state.starStories.nextId)
      problems.push(`star story ${story.id} has a bad id`);
    seen.add(story.id);
    if (!find(state, story.playerId) || (story.otherId !== null && !find(state, story.otherId)))
      problems.push(`star story ${story.id} names an unknown player`);
  }
  if (state.starStories.finished.some((story) => story.outcome === null))
    problems.push("a finished star story has no outcome");
  const leaving = state.flagship.players.filter((p) => p.contract && p.retiredSeason !== null);
  if (leaving.length > 0) problems.push("a retired player has a contract");
  return problems;
}
