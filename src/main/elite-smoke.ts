import { join } from "node:path";
import type { BrowserWindow } from "electron";
import type { FilePrompts } from "./save-files";
import { CLEAR_TURN, DO_NOTHING, showMatter } from "./smoke-news";

/**
 * The flagship's Elite place (GDD v1.56) on a staged late save (`elite.sfsave`, scripts/smoke.ts): on
 * notice, then lost at the year's end, with the front page that says so. Then the offseason screen and
 * both league tables. `SF_SMOKE_ONLY=elite` runs only this step.
 */
export async function verifyElite(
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
    throw new Error(`Elite smoke timed out: ${condition}`);
  };
  const textOf = async (selector: string) => {
    const text = await evaluate<string>(
      `document.querySelector(${JSON.stringify(selector)})?.innerText ?? ""`,
    );
    if (!text || /\{\{|\belite\.|\bevents\.|undefined|NaN|0\.\d{4}/.test(text))
      throw new Error(`${selector} reads: ${text}`);
    return text;
  };
  // Something on an offseason page turns to that page first (GDD v1.64).
  const show = async (selector: string, block: "start" | "center" = "start") => {
    await evaluate(showMatter(selector));
    await evaluate(
      `document.querySelector(${JSON.stringify(selector)}).scrollIntoView({ block: "${block}" })`,
    );
  };
  const screen = '[data-testid="offseason-screen"]';

  try {
    prompts.open = async () => join(outDir, "elite.sfsave");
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
    await evaluate(CLEAR_TURN);
    await click(".game-nav [data-view=flagship]");
    const card = '[data-testid="flagship-screen"] [data-testid="elite-card"]';
    await wait(`document.querySelector('${card}')?.dataset.elite === "notice"`);
    const notice = await textOf(card);
    if (!/%/.test(notice)) throw new Error(`The card must give its distance in percent: ${notice}`);
    await show('[data-testid="flagship-screen"] .flagship-heading');
    await screenshot("110-elite-notice.png");
    win.setContentSize(390, 844);
    await delay(300);
    const fits = await evaluate<boolean>("document.documentElement.scrollWidth <= innerWidth");
    await show(card);
    await screenshot("110b-elite-narrow.png");
    win.setContentSize(1280, 800);
    await delay(300);
    if (!fits) throw new Error("The Elite card overflows on a narrow viewport.");

    // The year ends: the place is lost, the front page says so and the best player is gone.
    await click(".game-nav [data-view=world]");
    const turn = await evaluate<string>(
      `document.querySelector('[data-testid="game"]').dataset.turn`,
    );
    await click('[data-testid="end-turn"]');
    await wait(
      `document.querySelector('[data-testid="game"]').dataset.turn !== "${turn}" && document.querySelector('[data-testid="game"]').dataset.status === "ready"`,
    );
    const page = '[data-testid="news-page"]';
    await wait(`!!document.querySelector('${page}')`);
    await delay(300);
    const news = await textOf(page);
    if (!/no longer Elite/.test(news)) throw new Error(`The loss must be news: ${news}`);
    await screenshot("111-elite-lost.png");
    await evaluate(CLEAR_TURN);
    await evaluate(DO_NOTHING);
    await click(".game-nav [data-view=offseason]");
    const offseason = `${screen} [data-testid="elite-card"]`;
    await wait(`document.querySelector('${offseason}')?.dataset.elite === "out"`);
    const out = await textOf(offseason);
    await show(offseason);
    await screenshot("112-elite-out.png");

    // The leagues: the player's Elite ones and the flagship's status, then the rivals'.
    await click(".game-nav [data-view=leagues]");
    await wait(
      `document.querySelectorAll('[data-testid="leagues-table"] .elite-status').length > 1`,
    );
    await click('[data-testid="leagues-table"] th:nth-child(2) button');
    await show('[data-testid="leagues-table"]');
    await screenshot("113-elite-leagues.png");
    await click('[data-testid="leagues-rivals"]');
    await wait(`!!document.querySelector('[data-testid="rival-leagues"] .elite-status')`);
    await show('[data-testid="rival-leagues"]');
    await screenshot("114-elite-rivals.png");
    await click(".game-nav [data-view=world]");
    return { notice: notice.split("\n")[0], out: out.split("\n")[0] };
  } finally {
    Object.assign(prompts, original);
  }
}
