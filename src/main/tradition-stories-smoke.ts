import { join } from "node:path";
import type { BrowserWindow } from "electron";
import type { FilePrompts } from "./save-files";
import { CLEAR_TURN, showDecision } from "./smoke-news";

/**
 * The traditions' stories (GDD v1.60) on two staged late saves (scripts/smoke.ts): each question with its
 * answers, the endings on the news page, the Rulebook's places and the Almanac's facts.
 * `SF_SMOKE_ONLY=tradition-stories` runs only this step.
 */
export async function verifyTraditionStories(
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
    throw new Error(`Tradition stories smoke timed out: ${condition}`);
  };
  const textOf = async (selector: string) => {
    const text = await evaluate<string>(
      `document.querySelector(${JSON.stringify(selector)})?.innerText ?? ""`,
    );
    if (
      !text ||
      /\{\{|\btraditionStories\.|\bculture\.|\bevents\.|undefined|NaN|0\.\d{4}/.test(text)
    )
      throw new Error(`${selector} reads: ${text}`);
    return text;
  };
  const show = (selector: string, block: "start" | "center" = "start") =>
    evaluate(
      `document.querySelector(${JSON.stringify(selector)}).scrollIntoView({ block: "${block}" })`,
    );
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
    await load("tradition-stories-asked.sfsave");
    const popup = '[data-testid="event-popup"]';
    const asked: string[] = [];
    for (const [index, ask] of ["derby", "falling", "curse", "ground", "chant"].entries()) {
      await wait(`!!document.querySelector('${popup}')`);
      if (!(await evaluate<boolean>(showDecision(`tradition-${ask}`))))
        throw new Error(`No tab for tradition-${ask}`);
      await delay(300);
      const text = await textOf(popup);
      asked.push(text.split("\n").find((line) => line.length > 12) ?? "");
      await screenshot(`${125 + index}-tradition-${ask}.png`);
    }
    win.setContentSize(390, 844);
    await evaluate(showDecision("tradition-curse"));
    await delay(300);
    const fits = await evaluate<boolean>("document.documentElement.scrollWidth <= innerWidth");
    await screenshot("130-tradition-curse-narrow.png");
    win.setContentSize(1280, 800);
    await delay(300);
    if (!fits) throw new Error("A tradition's story overflows on a narrow viewport.");

    await load("tradition-stories-told.sfsave");
    const page = '[data-testid="news-page"]';
    await wait(`!!document.querySelector('${page}')`);
    await delay(300);
    const news = await textOf(page);
    await screenshot("131-tradition-endings.png");
    await show('[data-testid="news-continue"]', "center");
    await screenshot("131b-tradition-endings.png");
    await evaluate(CLEAR_TURN);
    await delay(300);
    await click(".game-nav [data-view=sport]");
    await wait(`!!document.querySelector('[data-testid="sport-tab-traditions"]')`);
    await click('[data-testid="sport-tab-traditions"]');
    const section = '[data-testid="rulebook-traditions"]';
    await wait(`!!document.querySelector('${section} [data-testid="tradition-card"]')`);
    await show(section);
    await delay(200);
    const panel = await textOf(section);
    await screenshot("132-tradition-places.png");
    await show(`${section} [data-testid="tradition-sleeping"]`, "center");
    await screenshot("132b-tradition-sleeping.png");
    await click(".game-nav [data-view=almanac]");
    await wait(`!!document.querySelector('[data-testid="almanac-facts"]')`);
    await show('[aria-labelledby="almanac-facts-heading"]');
    await delay(200);
    await textOf('[data-testid="almanac-facts"]');
    await screenshot("133-tradition-facts.png");
    await click(".game-nav [data-view=world]");
    return { asked, news: news.length, panel: panel.length };
  } finally {
    Object.assign(prompts, original);
  }
}
