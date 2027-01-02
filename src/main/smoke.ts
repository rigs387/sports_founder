import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { app, type BrowserWindow } from "electron";
import { verifyActions } from "./action-smoke";
import { verifyAgreement } from "./agreement-smoke";
import { verifyAlmanac } from "./almanac-smoke";
import { verifyBudget } from "./budget-smoke";
import { verifyChampionshipCard } from "./contest-smoke";
import { verifyTraditions } from "./culture-smoke";
import { verifyDeals } from "./deals-smoke";
import { verifyDecisions } from "./decision-smoke";
import { verifyDirectors } from "./directors-smoke";
import { verifyElite } from "./elite-smoke";
import { verifyEvents } from "./event-smoke";
import { verifyFans } from "./fan-smoke";
import { verifyFirstYears } from "./first-years-smoke";
import { verifyFlagship } from "./flagship-smoke";
import { verifyGrouped } from "./grouped-smoke";
import { verifyRulebook } from "./identity-smoke";
import { verifyLateRewards } from "./late-rewards-smoke";
import { verifyLeagues } from "./league-smoke";
import { verifyLenses } from "./lens-smoke";
import { verifyMap } from "./map-smoke";
import { setMotion } from "./motion-smoke";
import { verifyNews } from "./news-smoke";
import { verifyPeople } from "./people-smoke";
import { verifyPopups } from "./popup-smoke";
import { verifyRecap } from "./recap-smoke";
import { verifyRetirement } from "./retire-smoke";
import { verifyReversals } from "./reversal-smoke";
import { verifyRivalLeagues } from "./rival-leagues-smoke";
import { verifyRivalNews } from "./rival-news-smoke";
import { verifyAmendment } from "./rules-smoke";
import type { FilePrompts } from "./save-files";
import { verifySaves } from "./save-smoke";
import { verifySeasonCards } from "./season-smoke";
import { verifySetup } from "./setup-smoke";
import { CLEAR_TURN } from "./smoke-news";
import { verifySpendLevels } from "./spend-smoke";
import { verifySport } from "./sport-smoke";
import { verifyStandings } from "./standings-smoke";
import { verifyStarCards } from "./star-smoke";
import { verifyStarStories } from "./star-stories-smoke";
import { verifyStarsPanel } from "./stars-smoke";
import { verifyStoppage } from "./stoppage-smoke";
import { verifyStories } from "./story-smoke";
import { verifySwings } from "./swing-smoke";
import { verifyTournament } from "./tournament-smoke";
import { verifyTraditionStories } from "./tradition-stories-smoke";
import { verifyVenue } from "./venue-smoke";
import { verifyYouth } from "./youth-smoke";

// Development-only self-check, enabled by the SF_SMOKE_OUT environment variable (see
// `npm run smoke`). It drives the real window: waits for the first campaign snapshot from the
// simulation worker, clicks End Turn a few times, confirms the screen advanced, saves
// screenshots, and exits with code 0 (pass) or 1 (fail).

const TURNS_TO_PLAY = 3;
const TIMEOUT_MS = 20_000;

interface UiState {
  status: string;
  turn: number;
  quarter: number;
  playerFandomScore: number;
  endTurnEnabled: boolean;
}

const READ_UI_STATE = `(() => {
  const game = document.querySelector('[data-testid="game"]');
  const button = document.querySelector('[data-testid="end-turn"]');
  if (!game) return null;
  return {
    status: game.dataset.status ?? "",
    turn: Number(game.dataset.turn),
    quarter: Number(game.dataset.quarter),
    playerFandomScore: Number(game.dataset.playerFandomScore),
    endTurnEnabled: !!button && !button.disabled,
  };
})()`;

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function attachSmokeTest(
  win: BrowserWindow,
  outDir: string,
  filePrompts: FilePrompts,
): void {
  const errors: string[] = [];
  const remoteRequests: string[] = [];
  win.webContents.on("console-message", (event) => {
    if (event.level === "error") errors.push(event.message);
    console.log(`[renderer:${event.level}] ${event.message}`);
  });
  win.webContents.session.webRequest.onBeforeRequest((details, callback) => {
    const remote = /^https?:/.test(details.url);
    if (remote) remoteRequests.push(details.url);
    callback({ cancel: remote });
  });
  win.webContents.once("did-finish-load", () => {
    run(win, outDir, errors, remoteRequests, filePrompts)
      .then(() => verifyCloseKeepsAutosave(win, outDir, filePrompts))
      .then(
        () => app.exit(0),
        async (error: unknown) => {
          console.error("[smoke] FAILED:", error instanceof Error ? error.message : error);
          mkdirSync(outDir, { recursive: true });
          writeFileSync(join(outDir, "failure.png"), (await win.webContents.capturePage()).toPNG());
          app.exit(1);
        },
      );
  });
}

/**
 * Ends a turn and closes the window at once: the turn's autosave must still be written. Resolves
 * once the window is gone; checks inside the event, as the app quits right after it.
 */
async function verifyCloseKeepsAutosave(win: BrowserWindow, outDir: string, prompts: FilePrompts) {
  const evaluate = <T>(code: string) => win.webContents.executeJavaScript(code, true) as Promise<T>;
  const turn = () =>
    evaluate<number>(`Number(document.querySelector('[data-testid="game"]').dataset.turn)`);
  await setMotion(win, "reduce");
  await evaluate(CLEAR_TURN);
  const before = await turn();
  const newest = join(outDir, "saves", "autosave-1.sfsave");
  rmSync(newest, { force: true });
  const started = Date.now();
  await evaluate(`document.querySelector('[data-testid="end-turn"]').click()`);
  while ((await turn()) === before) {
    if (Date.now() - started > 30_000) throw new Error("The last turn did not end");
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  prompts.confirmClose = async () => true;
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("The window did not close")), 15_000);
    win.once("closed", () => {
      clearTimeout(timer);
      let kept: unknown = "no readable autosave";
      try {
        const file = readFileSync(newest);
        kept = JSON.parse(gunzipSync(file).toString("utf8")).header.turn;
      } catch {
        // Reported below: an error thrown here would only open a dialog nobody sees.
      }
      if (kept === before + 1) {
        console.log(`[smoke] closing at once kept turn ${kept}'s autosave`);
        resolve();
        return;
      }
      console.error(`[smoke] FAILED: closing lost turn ${before + 1}'s autosave (${kept})`);
      app.exit(1);
    });
    win.close();
  });
}

async function run(
  win: BrowserWindow,
  outDir: string,
  errors: string[],
  remoteRequests: string[],
  filePrompts: FilePrompts,
): Promise<void> {
  mkdirSync(outDir, { recursive: true });
  const read = async (): Promise<UiState | null> =>
    (await win.webContents.executeJavaScript(READ_UI_STATE)) as UiState | null;

  const waitFor = async (done: (state: UiState) => boolean, label: string): Promise<UiState> => {
    const deadline = Date.now() + TIMEOUT_MS;
    while (Date.now() < deadline) {
      const state = await read();
      if (state && done(state)) return state;
      await delay(100);
    }
    throw new Error(
      `Timed out waiting for ${label}; last UI state: ${JSON.stringify(await read())}`,
    );
  };

  const screenshot = async (name: string) => {
    // A hidden window runs no CSS animations, so a window fading in would stay invisible: finish
    // them. Hidden Chromium windows can also return the last composited frame on the first capture.
    await win.webContents.executeJavaScript(
      "document.getAnimations().forEach((a) => { try { a.finish(); } catch {} })",
      true,
    );
    await win.webContents.capturePage();
    await delay(300);
    const image = await win.webContents.capturePage();
    writeFileSync(join(outDir, name), image.toPNG());
  };

  // Reduced motion, so no step waits for the turn recap (GDD v1.51); its own step turns motion on.
  await setMotion(win, "reduce");
  const setup = await verifySetup(win, screenshot);
  if (process.env.SF_SMOKE_ONLY === "recap") {
    const only = await verifyRecap(win, outDir, filePrompts, screenshot, true);
    console.log(`[smoke] ${JSON.stringify(only)}`);
    if (errors.length) throw new Error(JSON.stringify(errors));
    return;
  }
  if (process.env.SF_SMOKE_ONLY === "reversals") {
    const only = await verifyReversals(win, outDir, filePrompts, screenshot);
    console.log(`[smoke] ${JSON.stringify(only)}`);
    if (errors.length) throw new Error(JSON.stringify(errors));
    return;
  }
  if (process.env.SF_SMOKE_ONLY === "decisions") {
    const only = await verifyDecisions(win, outDir, filePrompts, screenshot);
    console.log(`[smoke] ${JSON.stringify(only)}`);
    if (errors.length) throw new Error(JSON.stringify(errors));
    return;
  }
  if (process.env.SF_SMOKE_ONLY === "people") {
    const only = await verifyPeople(win, outDir, filePrompts, screenshot);
    console.log(`[smoke] ${JSON.stringify(only)}`);
    if (errors.length) throw new Error(JSON.stringify(errors));
    return;
  }
  if (process.env.SF_SMOKE_ONLY === "stories") {
    const only = await verifyStories(win, outDir, filePrompts, screenshot);
    console.log(`[smoke] ${JSON.stringify(only)}`);
    if (errors.length) throw new Error(JSON.stringify(errors));
    return;
  }
  if (process.env.SF_SMOKE_ONLY === "budget") {
    const only = await verifyBudget(win, outDir, filePrompts, screenshot);
    console.log(`[smoke] ${JSON.stringify(only)}`);
    if (errors.length) throw new Error(JSON.stringify(errors));
    return;
  }
  if (process.env.SF_SMOKE_ONLY === "swings") {
    const only = await verifySwings(win, outDir, filePrompts, screenshot);
    console.log(`[smoke] ${JSON.stringify(only)}`);
    if (errors.length) throw new Error(JSON.stringify(errors));
    return;
  }
  if (process.env.SF_SMOKE_ONLY === "championship") {
    const only = await verifyTournament(win, outDir, filePrompts, screenshot);
    console.log(`[smoke] ${JSON.stringify(only)}`);
    if (errors.length) throw new Error(JSON.stringify(errors));
    return;
  }
  if (process.env.SF_SMOKE_ONLY === "elite") {
    const only = await verifyElite(win, outDir, filePrompts, screenshot);
    console.log(`[smoke] ${JSON.stringify(only)}`);
    if (errors.length) throw new Error(JSON.stringify(errors));
    return;
  }
  if (process.env.SF_SMOKE_ONLY === "star-stories") {
    const only = await verifyStarStories(win, outDir, filePrompts, screenshot);
    console.log(`[smoke] ${JSON.stringify(only)}`);
    if (errors.length) throw new Error(JSON.stringify(errors));
    return;
  }
  if (process.env.SF_SMOKE_ONLY === "tradition-stories") {
    const only = await verifyTraditionStories(win, outDir, filePrompts, screenshot);
    console.log(`[smoke] ${JSON.stringify(only)}`);
    if (errors.length) throw new Error(JSON.stringify(errors));
    return;
  }
  if (process.env.SF_SMOKE_ONLY === "first-years") {
    const only = await verifyFirstYears(win, outDir, filePrompts, screenshot);
    console.log(`[smoke] ${JSON.stringify(only)}`);
    if (errors.length) throw new Error(JSON.stringify(errors));
    return;
  }
  if (process.env.SF_SMOKE_ONLY === "offseason") {
    const only = await verifyAgreement(win, outDir, filePrompts, screenshot);
    console.log(`[smoke] ${JSON.stringify(only)}`);
    if (errors.length) throw new Error(JSON.stringify(errors));
    return;
  }
  if (process.env.SF_SMOKE_ONLY === "retire") {
    const only = await verifyRetirement(win, outDir, filePrompts, screenshot);
    console.log(`[smoke] ${JSON.stringify(only)}`);
    if (errors.length) throw new Error(JSON.stringify(errors));
    return;
  }
  if (process.env.SF_SMOKE_ONLY === "sport") {
    const only = await verifySport(win, outDir, filePrompts, screenshot);
    console.log(`[smoke] ${JSON.stringify(only)}`);
    if (errors.length) throw new Error(JSON.stringify(errors));
    return;
  }
  if (process.env.SF_SMOKE_ONLY === "news") {
    const only = await verifyNews(win, outDir, filePrompts, screenshot);
    console.log(`[smoke] ${JSON.stringify(only)}`);
    if (errors.length) throw new Error(JSON.stringify(errors));
    return;
  }
  if (process.env.SF_SMOKE_ONLY === "grouped") {
    const only = await verifyGrouped(win, outDir, filePrompts, screenshot);
    console.log(`[smoke] ${JSON.stringify(only)}`);
    if (errors.length) throw new Error(JSON.stringify(errors));
    return;
  }
  if (process.env.SF_SMOKE_ONLY === "leagues") {
    await waitFor((s) => s.status === "ready" && s.endTurnEnabled, "first snapshot");
    await verifyActions(win, screenshot);
    const only = await verifyLeagues(win, outDir, filePrompts, screenshot);
    console.log(`[smoke] ${JSON.stringify(only.receipts)}`);
    if (errors.length) throw new Error(JSON.stringify(errors));
    return;
  }
  if (process.env.SF_SMOKE_ONLY === "fans") {
    const only = await verifyFans(win, outDir, filePrompts, screenshot);
    console.log(`[smoke] ${JSON.stringify(only)}`);
    if (errors.length) throw new Error(JSON.stringify(errors));
    return;
  }
  if (process.env.SF_SMOKE_ONLY === "rival-news") {
    const only = await verifyRivalNews(win, outDir, filePrompts, screenshot);
    console.log(`[smoke] ${JSON.stringify(only)}`);
    if (errors.length) throw new Error(JSON.stringify(errors));
    return;
  }
  if (process.env.SF_SMOKE_ONLY === "rival-leagues") {
    const only = await verifyRivalLeagues(win, outDir, filePrompts, screenshot);
    console.log(`[smoke] ${JSON.stringify(only)}`);
    if (errors.length) throw new Error(JSON.stringify(errors));
    return;
  }
  // `SF_SMOKE_ONLY=lenses` checks one step quickly while working on it; `npm run smoke` runs all.
  if (process.env.SF_SMOKE_ONLY === "lenses") {
    const only = await verifyLenses(win, outDir, filePrompts, screenshot);
    console.log(`[smoke] ${JSON.stringify(only)}`);
    if (errors.length) throw new Error(JSON.stringify(errors));
    return;
  }
  const events = await verifyEvents(win, outDir, filePrompts, screenshot);
  // Opening day is news on the second turn (GDD v1.54).
  await win.webContents.executeJavaScript(CLEAR_TURN, true);
  const before = await waitFor((s) => s.status === "ready" && s.endTurnEnabled, "first snapshot");
  await screenshot("01-start.png");

  let current = before;
  for (let i = 0; i < TURNS_TO_PLAY; i += 1) {
    const expectedTurn = current.turn + 1;
    await win.webContents.executeJavaScript(CLEAR_TURN, true);
    await win.webContents.executeJavaScript(
      `document.querySelector('[data-testid="end-turn"]').click()`,
    );
    current = await waitFor(
      (s) => s.status === "ready" && s.turn === expectedTurn,
      `turn ${expectedTurn}`,
    );
  }
  await screenshot("02-after-turns.png");
  const championship = await verifyChampionshipCard(win, screenshot);
  const rulebook = await verifyRulebook(win, screenshot);

  const passed =
    current.turn === before.turn + TURNS_TO_PLAY &&
    current.quarter > before.quarter &&
    current.playerFandomScore !== before.playerFandomScore;
  const map = await verifyMap(win, screenshot);
  const popups = await verifyPopups(win, screenshot);
  const actions = await verifyActions(win, screenshot);
  const leagues = await verifyLeagues(win, outDir, filePrompts, screenshot);
  const flagship = await verifyFlagship(win, screenshot);
  const seasonCards = await verifySeasonCards(win, screenshot);
  const starCards = await verifyStarCards(win, screenshot);
  const starsPanel = await verifyStarsPanel(win, screenshot);
  const deals = await verifyDeals(win, screenshot);
  const venue = await verifyVenue(win, screenshot);
  const amendment = await verifyAmendment(win, screenshot);
  const traditions = await verifyTraditions(win, screenshot);
  const almanac = await verifyAlmanac(win, screenshot);
  const standings = await verifyStandings(win, screenshot);
  const saves = await verifySaves(win, outDir, filePrompts, screenshot);
  const retirement = await verifyRetirement(win, outDir, filePrompts, screenshot);
  const agreement = await verifyAgreement(win, outDir, filePrompts, screenshot);
  // Still in the late-game offseason: replace a league director (GDD v1.40).
  const directors = await verifyDirectors(win, screenshot);
  // Same offseason: fund a youth program level (GDD v1.40).
  const youth = await verifyYouth(win, screenshot);
  const stoppage = await verifyStoppage(win, outDir, filePrompts, screenshot);
  const lateRewards = await verifyLateRewards(win, outDir, filePrompts, screenshot);
  // "How much?" cards (GDD v1.44) on a staged late-game save.
  const spendLevels = await verifySpendLevels(win, outDir, filePrompts, screenshot);
  // One decision window (GDD v1.51) with a tab of each kind, on a staged late-game save.
  const decisions = await verifyDecisions(win, outDir, filePrompts, screenshot);
  // Reversal cards (GDD v1.49) on a staged late-game save.
  const reversals = await verifyReversals(win, outDir, filePrompts, screenshot);
  // Personal stories (GDD v1.49) on a staged late-game save.
  const stories = await verifyStories(win, outDir, filePrompts, screenshot);
  // Fan stories (GDD v1.49): a regular speaks on the map and on the country card.
  const fans = await verifyFans(win, outDir, filePrompts, screenshot);
  // Goodbyes, the family's opinions, a fan's request and the Almanac's People (GDD v1.61).
  const people = await verifyPeople(win, outDir, filePrompts, screenshot);
  const sport = await verifySport(win, outDir, filePrompts, screenshot);
  // Cards of one kind as one story, and a youth level lost and at risk (GDD v1.52).
  const grouped = await verifyGrouped(win, outDir, filePrompts, screenshot);
  // The fund's budget and the World Championship's bill (GDD v1.53).
  const budget = await verifyBudget(win, outDir, filePrompts, screenshot);
  // A World Championship played round by round (GDD v1.58).
  const tournament = await verifyTournament(win, outDir, filePrompts, screenshot);
  // The flagship's Elite place (GDD v1.56): on notice, then lost.
  const elite = await verifyElite(win, outDir, filePrompts, screenshot);
  // The stars' stories and what each star is worth (GDD v1.59).
  const starStories = await verifyStarStories(win, outDir, filePrompts, screenshot);
  const traditionStories = await verifyTraditionStories(win, outDir, filePrompts, screenshot);
  // A rival sport's boom and another's slump (GDD v1.57).
  const swings = await verifySwings(win, outDir, filePrompts, screenshot);
  // The first years (GDD v1.54), from a new campaign.
  const firstYears = await verifyFirstYears(win, outDir, filePrompts, screenshot);
  const news = await verifyNews(win, outDir, filePrompts, screenshot);
  // Rival news, direction and fights between rivals (GDD v1.47 topic 5) on the late-game save.
  const rivalNews = await verifyRivalNews(win, outDir, filePrompts, screenshot);
  const rivalLeagues = await verifyRivalLeagues(win, outDir, filePrompts, screenshot);
  // The map lenses (GDD v1.48), at turn 40 and late in the same campaign.
  const lenses = await verifyLenses(win, outDir, filePrompts, screenshot);
  // The turn recap (GDD v1.51), with motion on.
  const recap = await verifyRecap(win, outDir, filePrompts, screenshot);
  if (errors.length || remoteRequests.length)
    throw new Error(JSON.stringify({ errors, remoteRequests }));
  const report = {
    passed,
    stories,
    fans,
    people,
    sport,
    grouped,
    budget,
    tournament,
    elite,
    starStories,
    traditionStories,
    swings,
    firstYears,
    news,
    turnsPlayed: TURNS_TO_PLAY,
    before,
    after: current,
    map,
    popups,
    standings,
    setup,
    events,
    championship,
    rulebook,
    actions,
    leagues,
    flagship,
    seasonCards,
    starCards,
    starsPanel,
    deals,
    venue,
    amendment,
    traditions,
    almanac,
    saves,
    agreement,
    directors,
    youth,
    stoppage,
    lateRewards,
    spendLevels,
    decisions,
    reversals,
    rivalNews,
    rivalLeagues,
    lenses,
    recap,
    retirement,
    errors,
    remoteRequests,
  };
  writeFileSync(join(outDir, "smoke.json"), `${JSON.stringify(report, null, 2)}\n`);
  console.log(`[smoke] ${JSON.stringify(report)}`);
  if (!passed) throw new Error("The screen did not advance as expected after End Turn");
}
