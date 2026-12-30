import { join } from "node:path";
import type { BrowserWindow } from "electron";
import type { FilePrompts } from "./save-files";
import { showDecision } from "./smoke-news";

/**
 * Personal stories (GDD v1.49, tech plan 2.40 step 6) on the late-game campaign staged with a star
 * passed over coming back, a director just let go and one finished life (`stories.sfsave`,
 * scripts/smoke.ts): the return's story so far and effect, the choice kept, and the Almanac's
 * Lives. `SF_SMOKE_ONLY=stories` runs only this step.
 */
export async function verifyStories(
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
      await delay(60);
    }
    throw new Error(`Stories smoke timed out: ${condition}`);
  };
  /** The text of what is on screen there, refusing a missing string. */
  const textOf = async (selector: string) => {
    const text = await evaluate<string>(
      `document.querySelector(${JSON.stringify(selector)}).textContent`,
    );
    if (/\{\{|\bevents\.|\bstories\.|undefined|NaN/.test(text))
      throw new Error(`A story has a missing string: ${text}`);
    return text;
  };
  const back = '[data-testid="news-story"][data-event-template="story-return"]';
  const ask = '[data-testid="event-popup"][data-event-template="story-director"]';

  /** Collects other news and sets other decisions aside until this card is up. */
  const reach = async (card: string) => {
    for (let step = 0; step < 40 && !(await exists(card)); step += 1) {
      if (
        await evaluate<boolean>(
          `document.querySelector('[data-testid="offseason-screen"]')?.hidden === false`,
        )
      )
        await click(".game-nav [data-view=world]");
      if (await exists('[data-testid="news-continue"]'))
        await click('[data-testid="news-continue"]');
      else if (await evaluate<boolean>(showDecision("story-director"))) await delay(50);
      else if (await exists('[data-testid="event-popup-later"]'))
        await click('[data-testid="event-popup-later"]');
      await delay(150);
    }
    if (!(await exists(card))) throw new Error(`The staged story did not show: ${card}`);
    await delay(500);
    return textOf(card);
  };

  try {
    prompts.open = async () => join(outDir, "stories.sfsave");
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

    const returned = await reach(back);
    if (!/The story so far/.test(returned) || !(await exists('[data-testid="story-effect"]')))
      throw new Error(`The return does not tell the story so far and its effect: ${returned}`);
    await evaluate(
      `document.querySelector(${JSON.stringify(back)}).scrollIntoView({ block: "center" })`,
    );
    await delay();
    await screenshot("69-story-return.png");

    const asked = await reach(ask);
    await screenshot("70-story-choice.png");
    await click(`${ask} [data-choice="keep"]`);
    await wait(`!document.querySelector(${JSON.stringify(ask)})`);

    await click(".game-nav [data-view=almanac]");
    await wait(`!!document.querySelector('[data-testid="almanac-lives"]')`);
    const lives = await textOf('[data-testid="almanac-lives"]');
    await evaluate(
      `document.querySelector('[data-testid="almanac-lives"]').scrollIntoView({ block: "center" })`,
    );
    await delay(300);
    await screenshot("71-story-lives.png");
    await click(".game-nav [data-view=world]");
    return { returned, asked, lives };
  } finally {
    Object.assign(prompts, original);
  }
}
