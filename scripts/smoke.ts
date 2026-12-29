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
  type GameState,
  PLAYER_INDEX,
  type ReversalAnswer,
  serializeSave,
  startReversal,
  type World,
} from "../src/sim";

// Launches the built app with the smoke hook enabled (src/main/smoke.ts).
// Usage: npm run smoke [-- <output dir>]   (default: runs/smoke)

const outDir = resolve(process.argv[2] ?? "runs/smoke");

// The smoke campaign is young: it never wins, and never promotes a league abroad. The late game
// (retiring and the retrospective, GDD v1.38) is checked on a campaign a bot has played for
// LATE_GAME.turns turns, saved here and loaded through the real Load path (a few seconds a seed).
// It needs a win and a Builders plaque (GDD v1.40), which only some campaigns earn, so the seeds
// are tried in order and the first campaign with both is used: a balance change that reshuffles
// one campaign does not fail the smoke.
const LATE_GAME = { seeds: [4, 6, 7, 5, 8, 9, 10, 11], anchorCountryId: "nigeria", turns: 350 };
// The map lenses (GDD v1.48) are checked at this turn of the same campaign too.
const MID_GAME_TURN = 40;
{
  const world = loadWorldFromDisk();
  const genome = world.genome.presets[0]?.genome;
  if (!genome) throw new Error("Content has no genome preset");
  let chosen: GameState | null = null;
  let chosenMid: GameState | null = null;
  for (const seed of LATE_GAME.seeds) {
    let mid: GameState | null = null;
    let state = createCampaign(world, { seed, anchorCountryId: LATE_GAME.anchorCountryId, genome });
    for (let turn = 0; turn < LATE_GAME.turns && state.outcome === null; turn += 1) {
      state = endTurn(runBot("builder", state, world).state, world);
      if (state.turn === MID_GAME_TURN) mid = state;
    }
    if (state.win.won !== null && state.hallOfFame.builders.length > 0) {
      console.log(`[smoke] late-game campaign: seed ${seed}`);
      chosen = state;
      chosenMid = mid;
      break;
    }
    console.log(`[smoke] late-game seed ${seed} has no win or no Builders plaque; trying the next`);
  }
  if (!chosen || !chosenMid)
    throw new Error("No late-game smoke campaign won with a Builders plaque");
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, "mid-game.sfsave"), serializeSave(chosenMid));
  writeFileSync(join(outDir, "late-game.sfsave"), serializeSave(chosen));
  writeFileSync(join(outDir, "spend-drive.sfsave"), serializeSave(stageDrive(chosen, world)));
  writeFileSync(join(outDir, "reversal.sfsave"), serializeSave(stageReversals(chosen, world)));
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
    causeId: "generational-star",
    sportId: "basketball",
    countryId: "spain",
  });
  return endTurn(staged, world);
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
