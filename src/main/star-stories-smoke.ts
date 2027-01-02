import { join } from "node:path";
import type { BrowserWindow } from "electron";
import type { FilePrompts } from "./save-files";
import { CLEAR_TURN, showDecision, showMatter } from "./smoke-news";

/**
 * The flagship's stars (GDD v1.59) on two staged late saves (scripts/smoke.ts): each story's question
 * with the stars' seasons, then the endings on the news page, then the Stars panel with what each star
 * is worth. `SF_SMOKE_ONLY=star-stories` runs only this step.
 */
export async function verifyStarStories(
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
    throw new Error(`Star stories smoke timed out: ${condition}`);
  };
  const textOf = async (selector: string) => {
    const text = await evaluate<string>(
      `document.querySelector(${JSON.stringify(selector)})?.innerText ?? ""`,
    );
    if (
      !text ||
      /\{\{|\bstarStories\.|\bflagship\.stars|\bevents\.|undefined|NaN|0\.\d{4}/.test(text)
    )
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
  const load = async (name: string) => {
    prompts.open = async () => join(outDir, name);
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
  };

  try {
    await load("star-stories-asked.sfsave");
    const popup = '[data-testid="event-popup"]';
    const asked: string[] = [];
    for (const [index, kind] of ["contract", "rivalry", "decline", "record-chase"].entries()) {
      await wait(`!!document.querySelector('${popup}')`);
      if (!(await evaluate<boolean>(showDecision(`star-${kind}`))))
        throw new Error(`No tab for star-${kind}`);
      await delay(300);
      const text = await textOf(popup);
      if (!(await exists(`${popup} [data-testid="season-bars"]`)))
        throw new Error(`star-${kind} must show the star's seasons: ${text}`);
      asked.push(text.split("\n").find((line) => line.length > 12) ?? "");
      await screenshot(`${115 + index}-star-${kind}.png`);
    }
    win.setContentSize(390, 844);
    await evaluate(showDecision("star-rivalry"));
    await delay(300);
    const fits = await evaluate<boolean>("document.documentElement.scrollWidth <= innerWidth");
    await screenshot("119-star-rivalry-narrow.png");
    win.setContentSize(1280, 800);
    await delay(300);
    if (!fits) throw new Error("A star's story overflows on a narrow viewport.");

    await load("star-stories-told.sfsave");
    const page = '[data-testid="news-page"]';
    await wait(`!!document.querySelector('${page}')`);
    await delay(300);
    const news = await textOf(page);
    await screenshot("120-star-endings.png");
    await evaluate(`document.querySelector('${page}').scrollTo?.(0, 9999)`);
    await show('[data-testid="news-continue"]', "center");
    await screenshot("120b-star-endings.png");
    await evaluate(CLEAR_TURN);
    await click(".game-nav [data-view=offseason]");
    const panel = '[data-testid="offseason-screen"] [data-testid="flagship-stars"]';
    await wait(`!!document.querySelector('${panel} [data-testid="flagship-star-fans"]')`);
    const worth = await textOf(panel);
    if (/influence|skill|strength|rating/i.test(worth))
      throw new Error(`The panel names a hidden number: ${worth}`);
    await show(panel);
    await screenshot("121-star-worth.png");
    await click(".game-nav [data-view=world]");
    return { asked, news: news.length };
  } finally {
    Object.assign(prompts, original);
  }
}
