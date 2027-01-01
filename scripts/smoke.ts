import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { loadWorldFromDisk } from "../src/runner/content-from-disk";
import { runBot } from "../src/runner/policy";
import {
  createCampaign,
  type EventRecord,
  endTurn,
  eventChoiceCost,
  eventSnapshots,
  type GameState,
  hasStory,
  hasVoice,
  isLegend,
  type LifeStory,
  newBacking,
  newLeague,
  offseasonOpen,
  PLAYER_INDEX,
  type Player,
  type ReversalAnswer,
  type StarStory,
  seatStars,
  serializeSave,
  snapshot,
  startReversal,
  type TraditionStory,
  type World,
} from "../src/sim";
import { offerMilestoneCards } from "../src/sim/milestone-cards";
import { landmarks } from "../src/sim/records";
import { offerStarCards } from "../src/sim/star-cards";
import { offerSwingCards } from "../src/sim/swing-cards";
import { startSwing, swingLength } from "../src/sim/swings";
import { offerTraditionCards } from "../src/sim/tradition-cards";

// Launches the built app with the smoke hook enabled (src/main/smoke.ts).
// Usage: npm run smoke [-- <output dir>]   (default: runs/smoke)

const outDir = resolve(process.argv[2] ?? "runs/smoke");

// The smoke campaign is young: it never wins, and never promotes a league abroad. The late game
// (retiring and the retrospective, GDD v1.38) is checked on a campaign a bot has played for
// LATE_GAME.turns turns, saved here and loaded through the real Load path (a few seconds a seed).
// It needs a win and a Builders plaque (GDD v1.40), which only some campaigns earn, so the seeds are tried in
// order and the first with both is used. The recap step's turns may come from any campaign tried. So a
// balance change that reshuffles one campaign does not fail the smoke.
const LATE_GAME = {
  seeds: [18, 6, 4, 8, 11, 13, 7, 5, 9, 14, 15, 16, 17, 19, 20],
  anchorCountryId: "nigeria",
  turns: 350,
};
// The map lenses (GDD v1.48) are checked at this turn of the same campaign too.
const MID_GAME_TURN = 40;
{
  const world = loadWorldFromDisk();
  const genome = world.genome.presets[0]?.genome;
  if (!genome) throw new Error("Content has no genome preset");
  let chosen: GameState | null = null;
  let chosenMid: GameState | null = null;
  const recaps: RecapSaves = {};
  for (const seed of LATE_GAME.seeds) {
    let mid: GameState | null = null;
    let state = createCampaign(world, { seed, anchorCountryId: LATE_GAME.anchorCountryId, genome });
    for (let turn = 0; turn < LATE_GAME.turns && state.outcome === null; turn += 1) {
      const before = runBot("builder", state, world).state;
      state = endTurn(before, world);
      if (state.turn === MID_GAME_TURN) mid = state;
      stageRecaps(recaps, before, state, world);
    }
    const lacks = missing(state, world);
    if (!chosen && lacks.length === 0) {
      console.log(`[smoke] late-game campaign: seed ${seed}`);
      chosen = state;
      chosenMid = mid;
    }
    if (chosen && recaps.busy && recaps.quiet && recaps.late) break;
    console.log(
      `[smoke] late-game seed ${seed} tried (${lacks.join(", ") || "nothing"} missing); recap turns so far: ${Object.keys(recaps).join(", ") || "none"}`,
    );
  }
  if (!chosen || !chosenMid)
    throw new Error("No late-game smoke campaign won with a Builders plaque");
  mkdirSync(outDir, { recursive: true });
  for (const kind of ["busy", "quiet", "late"] as const) {
    const staged = recaps[kind];
    if (!staged) throw new Error(`No ${kind} turn for the turn recap's smoke step`);
    writeFileSync(join(outDir, `recap-${kind}.sfsave`), serializeSave(staged));
  }
  // The late turn just played, with a regular speaking from a country that has a mark.
  if (recaps.late) {
    const played = endTurn(recaps.late, world);
    const countryId = speakingMark(played, world);
    if (!countryId) throw new Error("No marked country has a regular to speak");
    writeFileSync(
      join(outDir, "recap-bubble.sfsave"),
      serializeSave({
        ...played,
        fanVoices: { ...played.fanVoices, bubble: { countryId, quarter: played.quarter } },
      }),
    );
  }
  writeFileSync(
    join(outDir, "campaign-start.sfsave"),
    serializeSave(
      createCampaign(world, { seed: 4, anchorCountryId: LATE_GAME.anchorCountryId, genome }),
    ),
  );
  writeFileSync(join(outDir, "leagues.sfsave"), serializeSave(stageLeagues(world, genome)));
  writeFileSync(join(outDir, "mid-game.sfsave"), serializeSave(chosenMid));
  writeFileSync(join(outDir, "late-game.sfsave"), serializeSave(chosen));
  writeFileSync(join(outDir, "spend-drive.sfsave"), serializeSave(stageDrive(chosen, world)));
  writeFileSync(join(outDir, "decisions.sfsave"), serializeSave(stageDecisions(chosen, world)));
  // The step answers more than one reversal with money, so the fund must cover them all.
  const reversed = stageReversals(chosen, world);
  const { cash } = reversed.federation;
  // India's reversal was staged past its start: only its turning point's card is to be answered.
  const started = reversed.events.pending.find((e) => e.templateId === "reversal-parents-sport");
  const pending = reversed.events.pending.filter((event) => event !== started);
  writeFileSync(
    join(outDir, "reversal.sfsave"),
    serializeSave({
      ...reversed,
      events: { ...reversed.events, pending },
      federation: { ...reversed.federation, cash: cash * 20 },
    }),
  );
  writeFileSync(join(outDir, "grouped.sfsave"), serializeSave(stageGrouped(chosen, world)));
  writeFileSync(join(outDir, "budget.sfsave"), serializeSave(stageBudget(chosen, world)));
  writeFileSync(join(outDir, "swings.sfsave"), serializeSave(stageSwings(chosen, world)));
  for (const again of [false, true]) {
    const name = `dethroned${again ? "-again" : ""}.sfsave`;
    writeFileSync(join(outDir, name), serializeSave(stageDethroned(chosen, world, again)));
  }
  writeFileSync(join(outDir, "championship.sfsave"), serializeSave(stageTournament(chosen, world)));
  writeFileSync(join(outDir, "elite.sfsave"), serializeSave(stageElite(chosen, world)));
  for (const endings of [false, true]) {
    const name = `star-stories-${endings ? "told" : "asked"}.sfsave`;
    writeFileSync(join(outDir, name), serializeSave(stageStarStories(chosen, world, endings)));
  }
  for (const endings of [false, true]) {
    const name = `tradition-stories-${endings ? "told" : "asked"}.sfsave`;
    writeFileSync(join(outDir, name), serializeSave(stageTraditionStories(chosen, world, endings)));
  }
  // The next offseason, with this year's decisions still open (GDD v1.61).
  let asking = chosen;
  while (!offseasonOpen(asking)) asking = endTurn(asking, world);
  writeFileSync(join(outDir, "family-says.sfsave"), serializeSave(asking));
  writeFileSync(join(outDir, "people.sfsave"), serializeSave(stagePeople(chosen, world)));
  writeFileSync(join(outDir, "stories.sfsave"), serializeSave(stageStories(chosen, world)));
  writeFileSync(
    join(outDir, "rival-leagues.sfsave"),
    serializeSave(stageRivalLeagues(chosen, world)),
  );
  writeFileSync(join(outDir, "rival-stars.sfsave"), serializeSave(stageRivalStars(chosen, world)));
  writeFileSync(
    join(outDir, "rival-traditions.sfsave"),
    serializeSave(stageRivalTraditions(chosen, world)),
  );
  // A regular in South Korea speaks on the map this turn (GDD v1.49, step 7).
  writeFileSync(
    join(outDir, "fans.sfsave"),
    serializeSave({
      ...chosen,
      fanVoices: {
        ...chosen.fanVoices,
        bubble: { countryId: "south-korea", quarter: chosen.quarter },
      },
    }),
  );
}

/** Whether a late game has what the staged saves need. */
/** What the smoke steps need from a late-game campaign and this one does not have. */
function missing(state: GameState, world: World): string[] {
  return [
    state.win.won === null && "a win",
    state.hallOfFame.builders.length === 0 && "a Builders plaque",
    !canStage(state, world) && "stars to stage",
  ].filter((need) => need !== false);
}

function canStage(state: GameState, world: World): boolean {
  try {
    stageDecisions(state, world);
    stageGrouped(state, world);
    return true;
  } catch {
    return false;
  }
}

/**
 * A young campaign from Brazil with a healthy amateur league in Tonga, big enough to promote. Tonga cannot
 * afford Semi-Pro for long, so a bailout and a restructuring follow within a few years.
 */
function stageLeagues(
  world: World,
  genome: World["genome"]["presets"][number]["genome"],
): GameState {
  let state = createCampaign(world, { seed: 1, anchorCountryId: "brazil", genome });
  for (let turn = 0; turn < 20; turn += 1)
    state = endTurn(runBot("builder", state, world).state, world);
  return {
    ...state,
    countries: state.countries.map((country, index) =>
      country.countryId !== "tonga"
        ? country
        : {
            ...country,
            league: {
              ...newLeague(world, index, state.quarter, 1700, state.growthNodes),
              cash: 10,
            },
            fans: country.fans.map((fans, sport) =>
              sport === PLAYER_INDEX
                ? { ...fans, casual: Math.max(fans.casual, 12_000), hardcore: 1700 }
                : fans,
            ),
          },
    ),
  };
}

/**
 * The next offseason with World Championship bids open (GDD v1.53), staged with leagues waiting for
 * the fund, young ones it carries, and one that has gone without support for two quarters.
 */
function stageBudget(late: GameState, world: World): GameState {
  let state = late;
  for (let i = 0; i < 24 && state.worldChampionship.bids.length === 0; i += 1)
    state = endTurn(state, world);
  if (state.worldChampionship.bids.length === 0) throw new Error("No bids to stage a budget on");
  const waiting = ["germany", "france", "chile", "peru", "poland"].filter(
    (id) => id !== state.flagship.countryId && id !== state.anchorCountryId,
  );
  const young = ["japan", "egypt", "sweden"].filter((id) => id !== state.flagship.countryId);
  return {
    ...state,
    countries: state.countries.map((country) =>
      waiting.includes(country.countryId)
        ? { ...country, league: null, formationReadyQuarter: 0 }
        : young.includes(country.countryId) && country.league
          ? { ...country, league: { ...country.league, tier: "amateur" as const } }
          : country,
    ),
    budget: { ...state.budget, unpaid: [{ countryId: "egypt", quarters: 2 }] },
  };
}

/**
 * A flagship on notice with a turn to go before the places are settled (GDD v1.56): its league has
 * lost most of its lifelong fans, so the next turn takes its place and its best player.
 */
/**
 * First place lost, or lost again soon after (build plan 2.54): the causes are the campaign's own last
 * year, at the first moment from here with two of them to tell. Only the loss itself is staged.
 */
function stageDethroned(late: GameState, world: World, again: boolean): GameState {
  let state = late;
  for (let played = 0; played < 20; played += 1) {
    const { "sport-dethroned": _told, ...offered } = state.events.offered;
    const events = {
      ...state.events,
      pending: [],
      offered: again ? { ...offered, "sport-dethroned": state.turn - 1 } : offered,
    };
    const lost = [landmarks.rankOneLost(state.turn, state.quarter, "soccer")];
    const staged = {
      ...state,
      events: offerMilestoneCards({ ...state, events }, world, lost, events),
    };
    if ((staged.events.pending.at(-1)?.facts.topLoss?.causes.length ?? 0) >= 2) return staged;
    state = endTurn(runBot("builder", state, world).state, world);
  }
  throw new Error("No lost first place to stage");
}

/**
 * A rival sport's slump as news today and at its lowest next turn, another's boom over next turn, and a
 * country a third defends harder (GDD v1.57).
 */
function stageSwings(late: GameState, world: World): GameState {
  const { curve } = world.config.swings;
  const size = 0.5;
  let state: GameState = {
    ...late,
    swings: { ...late.swings, running: [], last: [], grudges: [] },
    events: { ...late.events, pending: [] },
    federation: { ...late.federation, cash: late.federation.cash + 1e6 },
  };
  const slump = {
    causeId: "match-fixing",
    sportId: "soccer",
    countryId: "italy",
    star: null,
  } as const;
  const boom = {
    causeId: "streaming-giant",
    sportId: "basketball",
    countryId: "china",
    star: null,
  } as const;
  state = startSwing(state, world, slump, size);
  state = {
    ...state,
    events: offerSwingCards(state, world, state.landmarks.slice(-1), state.events),
  };
  state = startSwing(state, world, boom, size);
  // Each as far along, and as far from where it began, as the next turn's story needs.
  const since = { soccer: curve.buildQuarters - 1, basketball: swingLength(world.config) - 1 };
  const moved = { soccer: 0.86, basketball: 1.31 };
  const running = state.swings.running.map((swing) => {
    const id = swing.sportId as keyof typeof since;
    return {
      ...swing,
      startQuarter: state.quarter - since[id],
      fans: Math.round(swing.fans / moved[id]),
    };
  });
  const grudges = [{ sportId: "cricket", countryId: "india", untilQuarter: state.quarter + 12 }];
  return { ...state, swings: { ...state.swings, running, grudges } };
}

function stageElite(late: GameState, world: World): GameState {
  let state = late;
  while (state.quarter % 4 !== 3) state = endTurn(state, world);
  const seat = state.flagship.countryId;
  const others = state.elite.places.filter((p) => p.sportId === "player" && p.countryId !== seat);
  return {
    ...state,
    countries: state.countries.map((country) =>
      country.countryId === seat && country.league
        ? {
            ...country,
            league: {
              ...country.league,
              tier: "professional" as const,
              health: "healthy" as const,
            },
            fans: country.fans.map((fans, sport) =>
              sport === PLAYER_INDEX
                ? { ...fans, hardcore: Math.round(fans.hardcore * 0.4) }
                : fans,
            ),
          }
        : country,
    ),
    elite: {
      places: [
        ...state.elite.places.filter((p) => p.sportId !== "player"),
        ...others.slice(0, world.config.elite.places - 1),
        { sportId: "player", countryId: seat, sinceYear: 2060, notice: true },
      ],
    },
  };
}

/**
 * The traditions' stories (GDD v1.60) in the late game's offseason: every question at once, or every
 * ending. The clubs, grounds and titles are the campaign's own; which traditions live is staged.
 */
function stageTraditionStories(late: GameState, world: World, endings: boolean): GameState {
  let state = late;
  while (!state.flagship.offseason) state = endTurn(runBot("builder", state, world).state, world);
  const seat = state.flagship.countryId;
  const rows = state.flagship.seasons.at(-1)?.standings ?? [];
  const [one = 0, two = 0, three = 0] = rows.map((row) => row.clubId);
  // The derby's other club is one far down the table.
  const low = rows.at(-3)?.clubId ?? 0;
  const season = state.flagship.season;
  const abroad = world.countries.filter((c) => c.id !== seat).slice(0, 4);
  const kinds = [
    { type: "derby", clubIds: [Math.min(one, low), Math.max(one, low)], fans: 41_000 },
    { type: "curse", clubIds: [three], fans: -8_200 },
    { type: "venue", clubIds: [one], fans: 12_500 },
    { type: "chant", clubIds: [two], fans: 30_400 },
  ] as const;
  const { nextId } = state.culture;
  const staged = kinds.map(({ type, clubIds, fans }, i) => ({
    id: nextId + i,
    type,
    countryId: seat,
    clubIds: [...clubIds],
    playerId: null,
    name: type === "chant" ? "Down to the Wire" : null,
    seasons: [season - 9, season - 7, season - 5, season - 3],
    rules: {},
    bornTurn: Math.max(0, state.turn - 20),
    bornQuarter: Math.max(0, state.quarter - 20),
    strength: 0.8,
    renewedYear: 2026,
    followers: type === "chant" ? [seat, ...abroad.map((c) => c.id)] : [seat],
    lost: null,
    lapses: [],
    mode: null,
    brought: {
      fans,
      income: type === "derby" ? 9_000 : 0,
      now: { fans: 0, income: 0 },
      last: { fans: Math.round(fans / 10), income: type === "derby" ? 900 : 0 },
    },
  }));
  // The places belong to these four; the campaign's own are shown as lost ones are.
  const traditions = state.culture.traditions.map((t) =>
    hasStory(t.type) && t.lost === null
      ? {
          ...t,
          strength: 0,
          mode: null,
          lost: { turn: state.turn, quarter: state.quarter, reason: "faded" as const, fans: 900 },
        }
      : t,
  );
  state = {
    ...state,
    culture: { ...state.culture, traditions: [...traditions, ...staged], nextId: nextId + 4 },
    events: { ...state.events, pending: [] },
  };
  const [derby = nextId, curse = nextId, ground = nextId, chant = nextId] = staged.map((t) => t.id);
  const story = (
    index: number,
    traditionId: number,
    ask: TraditionStory["ask"],
    clubId: number,
    more: Partial<TraditionStory> = {},
  ): TraditionStory => ({
    id: state.traditionStories.nextId + index,
    traditionId,
    ask,
    quarter: state.quarter,
    answer: null,
    dueSeason: null,
    outcome: null,
    clubId,
    place: rows.findIndex((row) => row.clubId === clubId) + 1,
    cash: 2_000,
    moved: 0,
    ...more,
  });
  const stories = endings
    ? [
        story(0, derby, "falling", low, { answer: "help", outcome: "monday", moved: 21_000 }),
        story(1, curse, "curse", three, { answer: "invite", outcome: "watched", moved: 5_100 }),
        story(2, ground, "ground", one, { answer: "around", outcome: "stand" }),
        story(3, chant, "chant", two, { answer: "keep-chant", outcome: "song" }),
      ]
    : [
        story(0, derby, "derby", one),
        story(1, derby, "falling", low),
        story(2, curse, "curse", three),
        story(3, ground, "ground", one),
        story(4, chant, "chant", two),
      ];
  const { finished, running } = state.traditionStories;
  state = {
    ...state,
    traditionStories: {
      nextId: state.traditionStories.nextId + stories.length,
      askedSeason: season,
      running: endings ? [] : [...running, ...stories],
      // A question of the campaign's own has no outcome yet, so it is left out.
      finished: endings ? [...finished, ...stories] : finished,
    },
  };
  const facts = stories.map((told) =>
    landmarks.traditionStory(state.turn, state.quarter, seat, told.id, told.outcome),
  );
  return { ...state, events: offerTraditionCards(state, world, facts, state.events) };
}

/**
 * The flagship's stars with their stories (GDD v1.59): every kind of question at once, or endings. The
 * careers are the campaign's own; only which story runs, and the decline's numbers, are staged.
 */
function stageStarStories(late: GameState, world: World, endings: boolean): GameState {
  let state = late;
  while (!state.flagship.offseason || seatStars(state.flagship).length < 4)
    state = endTurn(runBot("builder", state, world).state, world);
  const stars = [...seatStars(state.flagship)].sort((a, b) => b.career.length - a.career.length);
  const [one, two, three, four] = stars;
  const seat = state.flagship.countryId;
  const pupil = state.flagship.players.find(
    (p) =>
      p.starSince === null && p.retiredSeason === null && p.backing === null && p.career.length > 0,
  );
  const abroad =
    world.countries.find((c) => c.id === "japan" && c.id !== seat) ?? world.countries[0];
  if (!one || !two || !three || !four || !pupil || !abroad) throw new Error("No stars to stage");
  const season = state.flagship.season - 1;
  const scored = (p: Player) => p.career.reduce((sum, line) => sum + line.scores, 0);
  const last = (p: Player) => p.career.at(-1)?.scores ?? 0;
  const best = [...state.flagship.players].sort((a, b) => scored(b) - scored(a))[0] ?? one;
  const record = {
    kind: "record",
    playerId: one.id,
    otherId: best.id,
    from: scored(one),
    to: scored(one) + 7,
  } as const;
  const rivalry = {
    kind: "rivalry",
    playerId: two.id,
    otherId: three.id,
    from: last(two),
    to: last(three),
  } as const;
  const contract = {
    kind: "contract",
    playerId: four.id,
    otherId: two.id,
    from: 1,
    ask: 3,
    toId: abroad.id,
    to: last(four),
  } as const;
  const decline = {
    kind: "decline",
    playerId: three.id,
    otherId: pupil.id,
    from: Math.max(...three.career.map((line) => line.scores)),
    to: last(three),
  } as const;
  type Staged = Pick<StarStory, "kind" | "playerId"> & Partial<StarStory>;
  const staged: Staged[] = endings
    ? [
        { ...rivalry, outcome: "great", moved: 214_000 },
        { ...record, outcome: "farewell" },
        { ...contract, answer: "half", outcome: "refused" },
        { ...decline, outcome: "limp", moved: 31_000 },
      ]
    : [contract, rivalry, decline, record];
  const stories = staged.map(
    (story, i): StarStory => ({
      id: state.starStories.nextId + i,
      kind: story.kind,
      playerId: story.playerId,
      otherId: story.otherId ?? null,
      clubId: stars.find((star) => star.id === story.playerId)?.clubId ?? 0,
      season,
      stage: 1,
      answer: story.answer ?? null,
      dueSeason: null,
      outcome: story.outcome ?? null,
      from: story.from ?? 0,
      to: story.to ?? 0,
      ask: story.ask ?? 1,
      toId: story.toId ?? null,
      toClubId: null,
      moved: story.moved ?? 0,
    }),
  );
  const known = {
    ...newBacking(season - 3, 2500, 1, 1),
    fans: { seat: 182_000, home: 41_000 },
    income: 3900,
  };
  const told = {
    ...state,
    flagship: {
      ...state.flagship,
      players: state.flagship.players.map((p) =>
        p.id === three.id || p.id === four.id
          ? {
              ...p,
              finalSeason: false,
              // One of them newly backed in the endings' save: nothing to show yet.
              backing: endings && p.id === four.id ? newBacking(season + 1, 2500) : known,
              contract: { until: season + 1, pay: 1 },
            }
          : { ...p, backing: null },
      ),
    },
    starStories: {
      ...state.starStories,
      nextId: state.starStories.nextId + stories.length,
      running: endings ? [] : stories,
      finished: endings ? [...state.starStories.finished, ...stories] : state.starStories.finished,
    },
    landmarks: [
      ...state.landmarks,
      ...stories.map((s) => landmarks.starStory(state.turn, state.quarter, seat, s.id, s.outcome)),
    ],
  };
  const room = { moment: 9, decision: 9 };
  const recent = told.landmarks.slice(-stories.length);
  const events = offerStarCards(told, world, recent, { ...told.events, pending: [] }, room);
  return { ...told, events: { ...events, landmarkCursor: told.landmarks.length } };
}

/** The turn before a World Championship of 32 teams that starts with groups (GDD v1.58). */
function stageTournament(late: GameState, world: World): GameState {
  let state = late;
  for (let turn = 0; turn < 40; turn += 1) {
    const ready = runBot("builder", state, world).state;
    const next = endTurn(ready, world);
    if (next.worldChampionship.live)
      return {
        ...ready,
        worldChampionship: {
          ...ready.worldChampionship,
          size: 32,
          format: "groups" as const,
          deals: {
            broadcaster: { kind: "public" as const, region: null, cash: 0 },
            sponsor: { kind: "drama" as const, countryId: null, cash: 200_000 },
          },
        },
      };
    state = next;
  }
  throw new Error("No World Championship to stage");
}

/**
 * A turn with several cards of a kind (GDD v1.52): two retirements, six followings, and a youth level
 * lost at the flagship, whose league can hardly pay for the next.
 */
function stageGrouped(late: GameState, world: World): GameState {
  const template = stageDrive(late, world).events.pending.at(-1);
  const stars = seatStars(late.flagship).slice(0, 2);
  const seat = late.flagship.countryId;
  const league = late.countries.find((c) => c.countryId === seat)?.league;
  if (!template || !league || stars.length < 2) throw new Error("Nothing to stage grouped news on");
  const base = { ...template, facts: { ...template.facts, director: undefined } };
  const retired = stars.map((star) => ({
    ...base,
    templateId: "star-retired",
    countryId: seat,
    facts: {
      ...base.facts,
      star: {
        playerId: star.id,
        clubId: star.clubId,
        otherClubId: null,
        candidateId: null,
        season: star.career.at(-1)?.season ?? 1,
        scores: 40,
        matches: 80,
        clubScores: 100,
        seasons: star.career.length,
      },
    },
  }));
  const lost = {
    ...base,
    templateId: "youth-lost",
    countryId: seat,
    facts: {
      ...base.facts,
      venue: {
        level: 2,
        crowd: null,
        clubId: null,
        matchCrowd: null,
        youthLost: "upkeep" as const,
      },
    },
  };
  const followings = ["peru", "india", "chile", "egypt", "japan", "brazil"].map((countryId) => ({
    ...base,
    templateId: "first-following",
    countryId,
    resolution: {
      choiceId: null,
      automatic: false,
      turn: late.turn,
      quarter: late.quarter,
      cost: 0,
      ppGained: 5,
      reward: null,
    },
  }));
  const numbered = [...followings, ...retired, lost].map((event, i) => ({
    ...event,
    id: late.events.nextId + i,
  }));
  const youth = { level: 2, building: null, opened: [1, 1] };
  const countries = (cash: number) =>
    late.countries.map((c) =>
      c.countryId === seat && c.league ? { ...c, league: { ...c.league, cash, youth } } : c,
    );
  // Its youth card says what it needs; hold a little more than that.
  const needed = snapshot({ ...late, countries: countries(0) }, world).youth[0]?.risk?.needed ?? 0;
  return {
    ...late,
    countries: countries(needed * 1.4),
    events: {
      ...late.events,
      nextId: late.events.nextId + numbered.length,
      history: [...late.events.history, ...numbered.slice(0, followings.length)],
      pending: numbered.slice(followings.length),
    },
  };
}

/** Campaigns one End Turn away from a turn recap worth looking at (GDD v1.51). */
interface RecapSaves {
  /** Every kind of mark, two in one country, more than the limit, and the offseason opening after. */
  busy?: GameState;
  /** Nothing to mark, and a decision waiting. */
  quiet?: GameState;
  /** Marks over the late game's rings, pennants and reversals. */
  late?: GameState;
}
function stageRecaps(saves: RecapSaves, before: GameState, after: GameState, world: World): void {
  const recap = after.recap.last;
  if (!recap) return;
  const has = (kind: string) => recap.marks.some((mark) => mark.kind === kind);
  const opens = before.flagship.offseason !== after.flagship.offseason;
  if (!saves.busy && opens && has("following")) {
    const taken = recap.marks.find((mark) => mark.kind === "leader");
    if (taken) {
      // Four leagues form this turn (GDD v1.53): countries without marks wait, with the money there.
      const marked = new Set(recap.marks.map((mark) => mark.countryId));
      const home = [before.anchorCountryId, before.flagship.countryId];
      const waiting = before.countries
        .map((country) => country.countryId)
        .filter((id, i) => before.countries[i]?.league && !marked.has(id) && !home.includes(id))
        .slice(0, 4);
      const rich = {
        ...before,
        budget: { ...before.budget, leagueCash: 1e6 },
        countries: before.countries.map((country) =>
          waiting.includes(country.countryId)
            ? { ...country, league: null, formationReadyQuarter: 0 }
            : country,
        ),
      };
      const staged = startReversal(rich, world, {
        causeId: "generational-star",
        sportId: "soccer",
        countryId: taken.countryId,
      });
      const played = endTurn(staged, world);
      const kinds = new Set(played.recap.last?.marks.map((mark) => mark.kind));
      const hidden = played.recap.last?.hidden ?? 0;
      // The news opens before the offseason, so the turn needs a big story (GDD v1.54).
      const news = eventSnapshots(played, world).some(
        (event) => event.kind === "moment" && event.weight !== "minor",
      );
      if (kinds.size === 4 && hidden > 0 && played.flagship.offseason && news) saves.busy = staged;
    }
  }
  if (!saves.quiet && after.turn > 100 && recap.marks.length === 0 && !after.flagship.offseason) {
    const cards = after.events.pending.map((event) => event.templateId);
    if (cards.includes("growth-fork")) saves.quiet = before;
  }
  if (
    !saves.late &&
    after.turn > 150 &&
    recap.marks.length >= 5 &&
    after.reversals.running.length > 0 &&
    speakingMark(after, world)
  )
    saves.late = before;
}
/** A country with a mark this turn where a regular can speak (GDD v1.49). */
function speakingMark(state: GameState, world: World): string | undefined {
  return state.recap.last?.marks.find((mark) =>
    hasVoice(
      state,
      world,
      world.countries.findIndex((country) => country.id === mark.countryId),
    ),
  )?.countryId;
}

/**
 * Rival leagues (GDD v1.50): at the end of a year, the biggest Professional soccer league is close to
 * collapse, the second collapses this turn (the year's first rival news) and the third struggles.
 */
function stageRivalLeagues(state: GameState, world: World): GameState {
  let staged = state;
  while (staged.quarter % 4 !== 3) staged = endTurn(runBot("builder", staged, world).state, world);
  const hardcore = (countryId: string) =>
    staged.countries
      .find((c) => c.countryId === countryId)
      ?.fans.find((f) => f.sportId === "soccer")?.hardcore ?? 0;
  const biggest = staged.rivalLeagues
    .filter((l) => l.sportId === "soccer" && l.tier === "professional" && l.fell === null)
    .sort((a, b) => hardcore(b.countryId) - hardcore(a.countryId));
  const trouble = [
    { health: "near-collapse", quarters: 2.5 },
    { health: "near-collapse", quarters: -1 },
    { health: "struggling", quarters: 8 },
  ] as const;
  const rivalLeagues = staged.rivalLeagues.map((league) => {
    const told = trouble[biggest.indexOf(league)];
    if (!told) return league;
    // Cost a fifth over what it is now, and `quarters` of that loss in the bank.
    const cost = league.cost * 1.25;
    return {
      ...league,
      health: told.health,
      cost,
      cash: cost * 0.2 * told.quarters,
      calmQuarters: 0,
      peakIncome: league.peakIncome * 1.6,
      peakQuarter: 60,
    };
  });
  return endTurn({ ...staged, rivalLeagues }, world);
}

/**
 * Rival stars (GDD v1.50 topic 3): Japan has just produced soccer's once-in-a-generation star, in
 * the same turn a legend's retirement makes the news and with a championship's MVP on record. Stars
 * already legends are made to announce a final season; everything else plays out by itself.
 */
function stageRivalStars(state: GameState, world: World): GameState {
  let staged = state;
  for (let turn = 0; turn < 80; turn += 1) {
    if (staged.quarter % 4 === 3) {
      const active = staged.rivalStars.active.map((star) =>
        isLegend(star, world) ? { ...star, finalSeason: true } : star,
      );
      const calm: GameState = {
        ...staged,
        rivalStars: { ...staged.rivalStars, active },
        reversals: { ...staged.reversals, running: [] },
      };
      const told = endTurn(
        startReversal(calm, world, {
          causeId: "generational-star",
          sportId: "soccer",
          countryId: "japan",
        }),
        world,
      );
      const { pending, history } = told.events;
      if (
        // One whose name lives on (GDD v1.50 topic 4), not a renewal.
        pending.some(
          (e) => e.templateId === "rival-legend-retired" && e.facts.rivalNews?.born !== undefined,
        ) &&
        history.some((e) => e.facts.rivalChampion !== undefined)
      )
        return told;
    }
    staged = endTurn(runBot("builder", staged, world).state, world);
  }
  throw new Error("No legend retired into the news for the rival stars' smoke save");
}

/**
 * Rival traditions (GDD v1.50 topic 4): at a year's end one goes down with its Professional league, and
 * another has lost the fans who kept it.
 */
function stageRivalTraditions(state: GameState, world: World): GameState {
  let staged = state;
  for (let turn = 0; turn < 40; turn += 1) {
    if (staged.quarter % 4 === 3) {
      const living = staged.rivalTraditions.list.filter((t) => t.lost === null);
      const professional = (t: (typeof living)[number]) =>
        staged.rivalLeagues.find(
          (l) =>
            l.countryId === t.countryId && l.sportId === t.sportId && l.tier === "professional",
        );
      const doomed = living.find((t) => professional(t));
      const fading = living.find((t) => t.countryId !== doomed?.countryId && t.moment !== "start");
      const league = doomed && professional(doomed);
      if (league && fading) {
        const told = endTurn(
          {
            ...staged,
            rivalLeagues: staged.rivalLeagues.map((l) =>
              l === league
                ? { ...l, health: "near-collapse", cost: l.cost * 1.25, cash: -l.cost }
                : l,
            ),
            rivalTraditions: {
              ...staged.rivalTraditions,
              list: staged.rivalTraditions.list.map((t) =>
                t === fading ? { ...t, peakHardcore: t.peakHardcore * 3 } : t,
              ),
            },
          },
          world,
        );
        const news = told.events.pending.flatMap((e) =>
          e.facts.rivalNews?.lost ? [e.templateId] : [],
        );
        if (news.includes("rival-league-collapsed") && news.includes("rival-tradition-lost"))
          return told;
      }
    }
    staged = endTurn(runBot("builder", staged, world).state, world);
  }
  throw new Error("No tradition's loss made the news for the rival traditions' smoke save");
}

/**
 * Reversals (GDD v1.49): the late-game campaign with only three running: one that has just
 * started, and two that reach their turning point this turn, one unanswered and one answered.
 */
function stageReversals(state: GameState, world: World): GameState {
  let staged: GameState = { ...state, reversals: { ...state.reversals, running: [] } };
  staged = startReversal(staged, world, {
    causeId: "parents-sport",
    sportId: null,
    countryId: "india",
  });
  staged = startReversal(staged, world, {
    causeId: "home-championship",
    sportId: "baseball",
    countryId: "japan",
  });
  const startQuarter = state.quarter - world.config.reversals.curve.buildQuarters + 1;
  const answer: ReversalAnswer = {
    kind: "money",
    quarter: startQuarter + 1,
    late: false,
    season: null,
    playerIds: [],
    pulledOut: null,
  };
  const running = staged.reversals.running.map((reversal) => {
    const answered = reversal.countryId === "japan";
    const reached = answered ? ["south-korea"] : ["pakistan", "nepal"];
    return {
      ...reversal,
      startQuarter,
      reached: reached.map((countryId) => ({ countryId, quarter: state.quarter - 4 })),
      answer: answered ? answer : null,
    };
  });
  staged = { ...staged, reversals: { ...staged.reversals, running } };
  staged = startReversal(staged, world, {
    causeId: "shared-season",
    sportId: "soccer",
    countryId: "spain",
  });
  return endTurn(staged, world);
}

/**
 * Fans, family and lives (GDD v1.61): the late-game campaign with an old friend leaving the home
 * stands, a distant child of the family asked a second time, a fan who asks for something, and a
 * player who went against the family.
 */
function stagePeople(state: GameState, world: World): GameState {
  const now = state.quarter;
  const anchor = state.anchorCountryId;
  const { heads } = state.identity.family;
  const head = heads.length - 1;
  const { leaveAge } = world.config.fanVoices;
  const heir: LifeStory = {
    id: 1,
    kind: "heir",
    name: "Ama Adebayo",
    countryId: anchor,
    sportId: "soccer",
    subjectId: head,
    beganQuarter: now - 40,
    decidedQuarter: now - 12,
    choice: null,
    returnDue: now + 12,
    returnedQuarter: null,
    endDue: null,
    endedQuarter: null,
    effect: null,
    effectUntil: null,
    push: null,
    openingSeason: null,
    openingDays: 0,
    again: { quarter: now, asked: false },
    facts: {
      distant: true,
      job: null,
      known: null,
      hardcoreFrom: null,
      hardcoreTo: null,
      age: 14,
      seasons: null,
      scores: null,
      parent: "Daniel Adebayo",
      place: null,
      child: { given: "Ama", daughter: true },
    },
  };
  const old = { turn: state.turn - 8, quarter: now - 8 };
  const last = { turn: state.turn - 4, quarter: now - 4 };
  return endTurn(
    {
      ...state,
      identity: {
        ...state.identity,
        family: {
          ...state.identity.family,
          heads: heads.map((h, i) => (i === head ? { ...h, tookOver: now - 40 } : h)),
        },
      },
      landmarks: [
        ...state.landmarks,
        { kind: "ruleAmended", ...old, axis: "contact", from: "none", to: "full", demoted: 10 },
        {
          kind: "ticketsSet",
          ...old,
          countryId: anchor,
          from: "standard",
          to: "premium",
          demoted: 10,
        },
        {
          kind: "championshipCalledOff",
          ...last,
          countryId: state.flagship.countryId,
          season: state.flagship.season,
        },
        {
          kind: "clubMoved",
          ...last,
          countryId: anchor,
          clubId: state.flagship.clubs[0]?.id ?? 1,
          from: "Jos",
          to: "Kano",
        },
      ],
      directors: {
        ...state.directors,
        // None let go for a focus, so no director's story takes the fan's place.
        past: state.directors.past.map((term) =>
          term.reason === "focus" ? { ...term, reason: "replaced" as const } : term,
        ),
      },
      lifeStories: { ...state.lifeStories, nextId: 2, running: [heir], finished: [] },
      fanVoices: {
        ...state.fanVoices,
        regulars: state.fanVoices.regulars.map((regular, i) =>
          regular.countryId === anchor
            ? { ...regular, ageWhenMet: leaveAge - 40, metQuarter: now - 160 }
            : // The ones known longest, still young enough to ask.
              i < 20
              ? { ...regular, ageWhenMet: 30, metQuarter: now - 100 }
              : regular,
        ),
      },
    },
    world,
  );
}

/**
 * Personal stories (GDD v1.49): the late-game campaign with no reversal running, a star passed over
 * who comes back this turn, a director let go this turn, and the heir's child's life finished.
 */
function stageStories(state: GameState, world: World): GameState {
  const now = state.quarter;
  const anchor = state.anchorCountryId;
  const { heads } = state.identity.family;
  const base: LifeStory = {
    id: 1,
    kind: "heir",
    name: "Ama Adebayo",
    countryId: anchor,
    sportId: "soccer",
    subjectId: heads.length - 1,
    beganQuarter: now - 100,
    decidedQuarter: now - 70,
    choice: "passed",
    returnDue: now - 50,
    returnedQuarter: now - 50,
    endDue: now - 24,
    endedQuarter: now - 24,
    effect: "starts",
    effectUntil: null,
    push: null,
    openingSeason: null,
    openingDays: 0,
    again: null,
    facts: {
      distant: false,
      job: null,
      known: null,
      hardcoreFrom: null,
      hardcoreTo: null,
      age: 14,
      seasons: null,
      scores: null,
      parent: "Daniel Adebayo",
      place: null,
      child: { given: "Ama", daughter: true },
    },
  };
  const star = state.flagship.players.find((p) => p.retiredSeason !== null && p.career.length > 9);
  const director = [...state.directors.serving, ...state.directors.past].find(
    (d) => d.countryId !== anchor && d.countryId !== state.flagship.countryId,
  );
  if (!star || !director) throw new Error("No star or director to stage a story");
  const { countryId } = director;
  const fans = state.countries.find((c) => c.countryId === countryId)?.fans[PLAYER_INDEX];
  const hardcore = Math.max(world.config.lifeStories.director.minHardcore, fans?.hardcore ?? 0);
  const bloomer: LifeStory = {
    ...base,
    id: 2,
    kind: "late-bloomer",
    name: star.name,
    subjectId: star.id,
    decidedQuarter: now - 30,
    returnDue: now,
    returnedQuarter: null,
    endDue: null,
    endedQuarter: null,
    effect: null,
    facts: { ...base.facts, age: 29, parent: null, place: star.birthplace, child: null },
  };
  return endTurn(
    {
      ...state,
      focus: state.focus.map((id) => (id === countryId ? null : id)),
      reversals: { ...state.reversals, running: [] },
      lifeStories: { ...state.lifeStories, nextId: 3, running: [bloomer], finished: [base] },
      directors: {
        ...state.directors,
        nextId: state.directors.nextId + 1,
        serving: state.directors.serving.filter((d) => d.countryId !== countryId),
        past: [
          ...state.directors.past,
          {
            id: state.directors.nextId,
            name: director.name,
            countryId,
            trait: director.trait,
            fromQuarter: now - 20,
            tierOnArrival: "amateur",
            declines: 0,
            hardcoreOnArrival: Math.round(hardcore / 2),
            toQuarter: now,
            tierOnLeaving: "amateur",
            promotions: 0,
            reason: "focus",
            hardcoreOnLeaving: hardcore,
            healthOnLeaving: "healthy",
          },
        ],
      },
    },
    world,
  );
}

/**
 * "How much?" cards (GDD v1.44): the late-game campaign with a community-drive ask waiting from
 * its first serving director, and the federation fund holding one and a half standard drives, so
 * the lavish level is out of reach. Directors choose their own asks, so the smoke stages the one
 * it checks.
 */
function stageDrive(state: GameState, world: World): GameState {
  const director = state.directors.serving[0];
  const card = world.events.cards.find((c) => c.id === "director-community");
  if (!director || !card) throw new Error("No director to ask for a community drive");
  const country = state.countries.find((c) => c.countryId === director.countryId);
  const fans = country?.fans[PLAYER_INDEX];
  const record: EventRecord = {
    id: state.events.nextId,
    templateId: card.id,
    countryId: director.countryId,
    turn: state.turn,
    quarter: state.quarter,
    facts: {
      casual: fans?.casual ?? 0,
      hardcore: fans?.hardcore ?? 0,
      leagueTier: country?.league?.tier ?? null,
      health: country?.league?.health ?? null,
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
      director: { name: director.name, directorId: director.id, ask: "community-drive" },
    },
    resolution: null,
  };
  const standard = eventChoiceCost(state, world, card, record, "grant");
  return {
    ...state,
    federation: { ...state.federation, cash: standard * 1.5 },
    events: {
      ...state.events,
      pending: [...state.events.pending, record],
      nextId: state.events.nextId + 1,
    },
  };
}

/**
 * One turn with a tab of each kind (GDD v1.51 topic 3): three new stars and two free backing slots, a
 * director's community drive the fund cannot pay lavishly, and reversals to answer.
 */
function stageDecisions(late: GameState, world: World): GameState {
  // Stars can be backed only in the offseason.
  let state = late;
  while (!offseasonOpen(state)) state = endTurn(state, world);
  const drive = stageDrive(state, world);
  const reversed = stageReversals(state, world);
  const ask = drive.events.pending.at(-1);
  const slots = world.config.ppTiers.find((tier) => tier.tier === state.ppTier)?.backingSlots ?? 0;
  const stars = seatStars(state.flagship).filter((star) => !star.finalSeason);
  const fresh = stars.slice(0, 3);
  const kept = new Set(stars.slice(3, 3 + slots - 2).map((star) => star.id));
  if (!ask || fresh.length < 3 || kept.size !== slots - 2)
    throw new Error("Not enough stars to stage a turn's decisions");
  const blocked = stars.find((star) => kept.has(star.id));
  if (!blocked) throw new Error("No backed star to stage");
  // The fourth is already backed, so it has nothing to choose: a line on the page a retirement leads.
  const told = [...fresh, blocked, blocked];
  const records: EventRecord[] = told.map((star, i) => {
    const line = star.career.at(-1);
    return {
      ...ask,
      templateId: i < 4 ? "star-backable" : "star-retired",
      countryId: state.flagship.countryId,
      facts: {
        ...ask.facts,
        director: undefined,
        star: {
          playerId: star.id,
          clubId: star.clubId,
          otherClubId: null,
          candidateId: null,
          season: line?.season ?? 1,
          scores: line?.scores ?? 0,
          matches: line?.matches ?? 1,
          clubScores: Math.round((line?.scores ?? 0) / 0.4),
          seasons: star.career.length,
        },
      },
    };
  });
  const reversals = reversed.events.pending.filter(
    (event, i, all) =>
      event.facts.reversal && all.findLastIndex((e) => e.templateId === event.templateId) === i,
  );
  const pending = [...records, ask, ...reversals].map((event, i) => ({
    ...event,
    id: state.events.nextId + i,
    turn: state.turn,
    quarter: state.quarter,
  }));
  return {
    ...state,
    federation: drive.federation,
    // The staged reversals were played a turn on: bring their dates back to this one.
    reversals: {
      ...reversed.reversals,
      championships: state.reversals.championships,
      running: reversed.reversals.running.map((reversal) => ({
        ...reversal,
        startQuarter: Math.min(reversal.startQuarter, state.quarter),
        reached: reversal.reached.map((place) => ({
          ...place,
          quarter: Math.min(place.quarter, state.quarter),
        })),
      })),
    },
    flagship: {
      ...state.flagship,
      players: state.flagship.players.map((player) => ({
        ...player,
        backing: kept.has(player.id) ? newBacking(state.flagship.season - 1, 0, 1, 0.5) : null,
      })),
    },
    events: { ...state.events, pending, nextId: state.events.nextId + pending.length },
  };
}
const electronPath = createRequire(import.meta.url)("electron") as string;
const env: NodeJS.ProcessEnv = { ...process.env, SF_SMOKE_OUT: outDir };
delete env.ELECTRON_RUN_AS_NODE;

const result = spawnSync(electronPath, ["."], {
  stdio: "inherit",
  windowsHide: true,
  env,
});
if (result.error) {
  console.error(result.error.message);
  process.exit(1);
}
console.log(result.status === 0 ? `Smoke test passed. Output: ${outDir}` : "Smoke test FAILED.");
process.exit(result.status ?? 1);
