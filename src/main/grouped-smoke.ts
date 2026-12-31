import { join } from "node:path";
import type { BrowserWindow } from "electron";
import type { FilePrompts } from "./save-files";

/**
 * Cards of one kind as one story, and a youth level lost and at risk (GDD v1.52), on the late-game
 * campaign staged with that news (`grouped.sfsave`, scripts/smoke.ts): the news page, its small news,
 * the board and the Flagship tab's youth card. `SF_SMOKE_ONLY=grouped` runs only this step.
 */
export async function verifyGrouped(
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
    throw new Error(`Grouped news smoke timed out: ${condition}`);
  };
  const textOf = async (selector: string) => {
    const text = await evaluate<string>(
      `document.querySelector(${JSON.stringify(selector)})?.innerText ?? ""`,
    );
    if (!text || /\{\{|\bnews\.|undefined|NaN/.test(text))
      throw new Error(`${selector} reads: ${text}`);
    return text;
  };

  try {
    prompts.open = async () => join(outDir, "grouped.sfsave");
    await click(".game-nav [data-view=world]");
    await wait(`!document.querySelector('[data-testid="campaign-files"]').disabled`);
    await click('[data-testid="campaign-files"]');
    await wait(`document.querySelector('[data-testid="save-dialog"]').open`);
    await click('[data-testid="load-campaign"]');
    await delay();
    if (await exists('[data-testid="confirm-load"]')) await click('[data-testid="confirm-load"]');
    await wait(`document.querySelector('[data-testid="game"]').dataset.status === "ready"`);
    await wait(`!document.querySelector(".save-dialog header button").disabled`);
    await click(".save-dialog header button");
    await click(".game-nav [data-view=world]");
    await wait(`!!document.querySelector('[data-testid="news-page"]')`);
    const page = await textOf('[data-testid="news-page"]');
    if (!/2 stars retire: /.test(page) || !/loses level/.test(page))
      throw new Error(`The page must tell two retirements as one story: ${page}`);
    const brief = await textOf('[data-testid="news-brief"]');
    if (!/wins a following in 6 new countries: .+, .+, .+, and 3 more/.test(brief))
      throw new Error(`Six followings must be one line: ${brief}`);
    await screenshot("74-grouped-news.png");
    await evaluate(
      `document.querySelector('[data-testid="news-brief"]').scrollIntoView({ block: "end" })`,
    );
    await screenshot("74b-grouped-brief.png");
    win.setContentSize(390, 844);
    await delay(300);
    const overflow = await evaluate<boolean>("document.documentElement.scrollWidth > innerWidth");
    await screenshot("74c-grouped-narrow.png");
    win.setContentSize(1280, 800);
    await delay(300);
    if (overflow) throw new Error("Grouped news overflows on a narrow viewport.");
    await click('[data-testid="news-continue"]');
    await wait(`!document.querySelector('[data-testid="news-page"]')`);

    // On the board they are one ticket that opens into its cards.
    await click('[data-testid="events-open"]');
    await click('[data-testid="events-history"]');
    const ticket =
      '[data-testid="event-together"] .event-ticket[data-event-template="first-following"]';
    await wait(`!!document.querySelector(${JSON.stringify(ticket)})`);
    await click(ticket);
    await wait(`document.querySelectorAll(".event-member").length === 6`);
    await screenshot("74d-grouped-board.png");
    await click('[data-testid="events-close"]');

    await click(".game-nav [data-view=flagship]");
    await wait(`!!document.querySelector('[data-testid="youth-risk"]')`);
    const risk = await textOf('[data-testid="youth-risk"]');
    const pips = await evaluate<number>(
      `document.querySelectorAll('[data-testid="flagship-screen"] [data-testid="level-pips"]').length`,
    );
    if (pips < 2) throw new Error("The venue and youth cards must show their levels as pips.");
    await evaluate(
      `document.querySelector('[data-testid="youth-risk"]').scrollIntoView({ block: "center" })`,
    );
    await screenshot("74e-youth-risk.png");
    await click(".game-nav [data-view=world]");
    return { brief, risk, pips };
  } finally {
    Object.assign(prompts, original);
  }
}
