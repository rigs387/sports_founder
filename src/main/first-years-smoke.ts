import { join } from "node:path";
import type { BrowserWindow } from "electron";
import type { FilePrompts } from "./save-files";
import { CLEAR_TURN, COLLECT_NEWS } from "./smoke-news";

/**
 * The first years (GDD v1.54), played from a new campaign: all four growth tracks open, opening day
 * with its table, the title race's one decision, the champion before the offseason, and the founder's
 * move with three offers. `SF_SMOKE_ONLY=first-years` runs only this step.
 */
export async function verifyFirstYears(
  win: BrowserWindow,
  outDir: string,
  prompts: FilePrompts,
  screenshot: (name: string) => Promise<void>,
) {
  const original = { ...prompts };
  const evaluate = <T>(code: string) => win.webContents.executeJavaScript(code, true) as Promise<T>;
  const delay = (ms = 200) => new Promise((resolve) => setTimeout(resolve, ms));
  const click = (selector: string) =>
    evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const exists = (selector: string) =>
    evaluate<boolean>(`!!document.querySelector(${JSON.stringify(selector)})`);
  const wait = async (condition: string) => {
    const deadline = Date.now() + 30_000;
    while (Date.now() < deadline) {
      if (await evaluate<boolean>(condition)) return;
      await win.webContents.capturePage();
      await delay(60);
    }
    throw new Error(`First years smoke timed out: ${condition}`);
  };
  const check = (ok: boolean, problem: string) => {
    if (!ok) throw new Error(problem);
  };
  const textOf = async (selector: string) => {
    const text = await evaluate<string>(
      `document.querySelector(${JSON.stringify(selector)})?.innerText ?? ""`,
    );
    check(
      !!text && !/\{\{|\b(news|race|founder|events|growth)\.[a-z]|undefined|NaN/.test(text),
      `${selector} reads: ${text}`,
    );
    return text;
  };
  const GAME = `document.querySelector('[data-testid="game"]').dataset`;
  const POPUP = '[data-testid="event-popup"]';
  const NEWS = '[data-testid="news-page"]';
  const CARD = '[data-testid="news-slip"]';
  const PAGE = `document.querySelector('[data-testid="offseason-screen"]')?.hidden === false`;
  const turn = () => evaluate<number>(`Number(${GAME}.turn)`);
  const endTurn = async () => {
    await click(".game-nav [data-view=world]");
    await evaluate(CLEAR_TURN);
    const next = (await turn()) + 1;
    await click('[data-testid="end-turn"]');
    await wait(`${GAME}.status === "ready" && Number(${GAME}.turn) === ${next}`);
    await delay(300);
  };
  const narrow = async (name: string) => {
    win.setContentSize(390, 844);
    await delay(300);
    const overflow = await evaluate<boolean>("document.documentElement.scrollWidth > innerWidth");
    await screenshot(name);
    win.setContentSize(1280, 800);
    await delay(300);
    check(!overflow, `${name} overflows on a narrow viewport`);
  };
  const tabs = () =>
    evaluate<string[]>(
      `[...document.querySelectorAll('[data-testid="decision-tab"]')].map((tab) => tab.dataset.eventTemplate)`,
    );
  /** The decision window's cards this turn: its tabs, or its one card. */
  const asked = async () => {
    const all = await tabs();
    if (all.length > 0) return all;
    return [
      await evaluate<string>(`document.querySelector('${POPUP}')?.dataset.eventTemplate ?? ""`),
    ];
  };

  try {
    prompts.open = async () => join(outDir, "campaign-start.sfsave");
    await click(".game-nav [data-view=world]");
    await wait(`!document.querySelector('[data-testid="campaign-files"]').disabled`);
    await click('[data-testid="campaign-files"]');
    await wait(`document.querySelector('[data-testid="save-dialog"]').open`);
    await click('[data-testid="load-campaign"]');
    await delay();
    if (await exists('[data-testid="confirm-load"]')) await click('[data-testid="confirm-load"]');
    await delay(400);
    await wait(`${GAME}.status === "ready" && Number(${GAME}.turn) === 1`);
    await wait(`!document.querySelector(".save-dialog header button").disabled`);
    await click(".save-dialog header button");

    // Every track takes investment from the first turn; tiers unlock depth.
    await click(".game-nav [data-view=growth]");
    await wait(`!!document.querySelector('[data-testid="growth-screen"]')`);
    await delay(400);
    const tracks = await evaluate<string[]>(
      `["grassroots","media","institutions","culture"].filter((t) => !document.querySelector('[data-testid="growth-track-' + t + '"] [data-testid="dial-' + t + '-up"]')?.disabled)`,
    );
    check(tracks.length === 4, `All four dials should be open: ${tracks}`);
    await textOf('[data-testid="growth-screen"]');
    await click('[data-node="fan-meetups"]');
    await delay();
    const reason = await textOf('[data-testid="growth-reason"]');
    check(/tier 2/i.test(reason), `Level 5 should wait for tier 2: ${reason}`);
    await screenshot("first-90-growth-open.png");

    // Opening day, with the table after the first matches: one story, so a card (GDD v1.55), out once
    // the decisions are put away.
    await endTurn();
    if (await exists('[data-testid="event-popup-later"]'))
      await click('[data-testid="event-popup-later"]');
    await wait(`!!document.querySelector('${CARD}')`);
    const opening = await textOf(`${CARD} [data-event-template="opening-day"]`);
    check(await exists(`${CARD} [data-testid="race-table"]`), "Opening day should show the table");
    await screenshot("first-91-opening-day.png");
    await narrow("first-91b-opening-day-narrow.png");

    // The title race asks one thing, with the table beside it.
    await endTurn();
    await evaluate(COLLECT_NEWS);
    await wait(`!!document.querySelector('${POPUP}')`);
    const race = (await asked()).find((id) => id.startsWith("race-"));
    check(!!race, `The title race should ask something: ${await asked()}`);
    check(await exists(`${POPUP} [data-testid="race-table"]`), "The race should show the table");
    const question = await textOf(POPUP);
    await screenshot("first-92-title-race.png");
    await narrow("first-92b-title-race-narrow.png");

    // The champion comes a turn before the offseason.
    await endTurn();
    await wait(`!!document.querySelector('${NEWS} [data-event-template="season-champion"]')`);
    await textOf(NEWS);
    check(!(await evaluate<boolean>(PAGE)), "The offseason should wait for the next turn");
    await screenshot("first-93-champion.png");
    await endTurn();
    await evaluate(COLLECT_NEWS);
    await wait(PAGE);

    // The founder's move comes on a turn that asks nothing else.
    let offers: string[] = [];
    for (let played = 0; played < 16 && offers.length === 0; played += 1) {
      await endTurn();
      await evaluate(COLLECT_NEWS);
      await delay(300);
      if (!(await exists(POPUP)) || !(await asked()).includes("founders-move")) continue;
      offers = await evaluate<string[]>(
        `[...document.querySelectorAll('${POPUP} [data-testid="event-popup-choice"]')].map((n) => n.dataset.choice)`,
      );
    }
    check(offers.length === 4, `The founder should have three offers and a rest: ${offers}`);
    const founder = await textOf(POPUP);
    await screenshot("first-94-founders-move.png");
    await narrow("first-94b-founders-move-narrow.png");
    const spent = offers.find((id) => id !== "rest");
    await click(`${POPUP} [data-choice="${spent}"]`);
    await delay();
    for (const step of ["event-popup-confirm", "event-popup-confirm-choice"]) {
      if (await exists(`[data-testid="${step}"]`)) await click(`[data-testid="${step}"]`);
      await delay();
    }
    await wait(`!document.querySelector('${POPUP}[data-event-template="founders-move"]') ||
      !!document.querySelector('[data-testid="decision-answered"]')`);
    return { opening, question, founder, offers, turns: await turn() };
  } finally {
    Object.assign(prompts, original);
  }
}
