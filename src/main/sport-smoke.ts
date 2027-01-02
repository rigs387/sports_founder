import { join } from "node:path";
import type { BrowserWindow } from "electron";
import type { FilePrompts } from "./save-files";

/**
 * Your Sport (GDD v1.63, build plan 2.55) on a campaign's first turn and on the late-game one: every
 * chapter of the book, the three tabs, a link into the Almanac, and both layouts.
 * `SF_SMOKE_ONLY=sport` runs only this step.
 */
export async function verifySport(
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
  const wait = async (condition: string) => {
    const deadline = Date.now() + 30_000;
    while (Date.now() < deadline) {
      if (await evaluate<boolean>(condition)) return;
      await delay(60);
    }
    throw new Error(`Your Sport smoke timed out: ${condition}`);
  };
  const SCREEN = '[data-testid="sport-screen"]';
  const BOOK = '[data-testid="story-book"]';
  const check = async (where: string) => {
    const text = await evaluate<string>(`document.querySelector('${SCREEN}').innerText`);
    if (/\{\{|\b(sport|stories|culture|rules|identity)\.[a-z]+[.[]|undefined|NaN/.test(text))
      throw new Error(`${where} shows a missing string: ${text}`);
    if (await evaluate<boolean>("document.documentElement.scrollWidth > innerWidth"))
      throw new Error(`${where} overflows.`);
    return text;
  };
  const load = async (name: string) => {
    prompts.open = async () => join(outDir, name);
    await click(".game-nav [data-view=world]");
    await wait(`!document.querySelector('[data-testid="campaign-files"]').disabled`);
    await click('[data-testid="campaign-files"]');
    await wait(`document.querySelector('[data-testid="save-dialog"]').open`);
    await click('[data-testid="load-campaign"]');
    await delay();
    if (await evaluate<boolean>(`!!document.querySelector('[data-testid="confirm-load"]')`))
      await click('[data-testid="confirm-load"]');
    await wait(`document.querySelector('[data-testid="game"]').dataset.status === "ready"`);
    await wait(`!document.querySelector(".save-dialog header button").disabled`);
    await click(".save-dialog header button");
    await click(".game-nav [data-view=sport]");
    await wait(`!!document.querySelector('${BOOK}')`);
    await evaluate("document.fonts.ready.then(() => true)");
    await delay(300);
  };

  try {
    await load("campaign-start.sfsave");
    await check("The first chapter");
    const first = await evaluate<number>(
      `Number(document.querySelector('${BOOK}').dataset.chapters)`,
    );
    if (first !== 1) throw new Error(`A new campaign's book has ${first} chapters.`);
    await screenshot("150-book-first.png");

    await load("late-game.sfsave");
    const chapters = await evaluate<number>(
      `document.querySelectorAll('[data-testid="book-chapter"]').length`,
    );
    const opened = await evaluate<number>(`Number(document.querySelector('${BOOK}').dataset.open)`);
    if (chapters < 4 || opened !== chapters - 1)
      throw new Error(`The late book has ${chapters} chapters and opens at ${opened}.`);
    const hand = await evaluate<boolean>(
      `[...document.fonts].some((font) => font.family.includes("Patrick Hand") && font.status === "loaded")`,
    );
    if (!hand) throw new Error("The book's handwriting did not load.");
    let losses = 0;
    for (let at = 0; at < chapters; at += 1) {
      await evaluate(`document.querySelectorAll('[data-testid="book-chapter"]')[${at}].click()`);
      await delay(150);
      await check(`Chapter ${at + 1}`);
      losses += await evaluate<number>(`document.querySelectorAll('${BOOK} .is-loss').length`);
      await screenshot(`151-book-${String(at + 1).padStart(2, "0")}.png`);
    }
    win.setContentSize(390, 844);
    await delay(300);
    await check("The book on a narrow viewport");
    await screenshot("152-book-narrow.png");
    win.setContentSize(1280, 800);
    await delay();
    for (const tab of ["rules", "traditions"]) {
      await click(`[data-testid="sport-tab-${tab}"]`);
      await delay();
      await check(`The ${tab} tab`);
      await screenshot(`153-sport-${tab}.png`);
    }

    // A champion's ticket leads to the Almanac's roll.
    await click('[data-testid="sport-tab-story"]');
    await delay();
    await click('[data-testid="book-chapter"]');
    await delay();
    await click(`${BOOK} [data-kind="firstChampion"] .book-more`);
    await wait(`!document.querySelector('[data-testid="almanac-screen"]').hidden`);
    await delay(400);
    const top = await evaluate<number>(
      `document.getElementById("almanac-roll-heading").getBoundingClientRect().top`,
    );
    if (top < 0 || top > 800) throw new Error(`The Almanac did not scroll to the roll: ${top}`);
    await screenshot("154-book-to-almanac.png");
    await click(".game-nav [data-view=world]");
    return { chapters, losses };
  } finally {
    Object.assign(prompts, original);
    win.setContentSize(1280, 800);
  }
}
