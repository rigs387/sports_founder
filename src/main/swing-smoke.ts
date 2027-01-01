import { join } from "node:path";
import type { BrowserWindow } from "electron";
import type { FilePrompts } from "./save-files";
import { COLLECT_NEWS, showDecision } from "./smoke-news";

/**
 * A rival sport's slump and another's boom (GDD v1.57) on a staged late save (`swings.sfsave`,
 * scripts/smoke.ts): the page that starts one, the standings, the page that ends the other, the decision
 * to go after the slump, and a country defended harder. `SF_SMOKE_ONLY=swings` runs only this step.
 */
export async function verifySwings(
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
    throw new Error(`Swings smoke timed out: ${condition}`);
  };
  const textOf = async (selector: string) => {
    const text = await evaluate<string>(
      `document.querySelector(${JSON.stringify(selector)})?.innerText ?? ""`,
    );
    if (!text || /\{\{|\bswings\.|\bevents\.|undefined|NaN|0\.\d{4}/.test(text))
      throw new Error(`${selector} reads: ${text}`);
    return text;
  };
  try {
    prompts.open = async () => join(outDir, "swings.sfsave");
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
    const page = '[data-testid="news-page"]';
    await wait(`!!document.querySelector('${page}')`);
    await delay(300);
    const start = await textOf(page);
    if (!/Matches were fixed/.test(start)) throw new Error(`The slump must be news: ${start}`);
    await screenshot("115-swing-start.png");
    await evaluate(COLLECT_NEWS);
    await click('[data-testid="open-standings"]');
    await wait(
      `document.querySelectorAll('[data-testid="standings"] .standings-swing').length === 2`,
    );
    await delay(300);
    await textOf('[data-testid="standings"] .standings-table');
    await evaluate(
      `document.querySelector('[data-testid="standings"] .standings-table').scrollIntoView({ block: "center" })`,
    );
    await screenshot("116-swing-standings.png");
    await click('[data-testid="standings"] header button');

    // The next turn: one is over, the other at its lowest, with its one decision.
    const turn = await evaluate<string>(
      `document.querySelector('[data-testid="game"]').dataset.turn`,
    );
    await click('[data-testid="end-turn"]');
    await wait(
      `document.querySelector('[data-testid="game"]').dataset.turn !== "${turn}" && document.querySelector('[data-testid="game"]').dataset.status === "ready"`,
    );
    await wait(`!!document.querySelector('${page}')`);
    await delay(300);
    const over = await textOf(page);
    if (!/party is over/.test(over)) throw new Error(`The end must be news: ${over}`);
    await evaluate(
      `document.querySelector('${page} [data-event-template="swing-over"]').scrollIntoView({ block: "center" })`,
    );
    await screenshot("117-swing-over.png");
    await evaluate(COLLECT_NEWS);
    // A World Championship or an offseason may have opened its own page.
    await click(".game-nav [data-view=world]");
    await wait(`!!document.querySelector('[data-testid="event-popup"]')`);
    if (!(await evaluate<boolean>(showDecision("swing-chance"))))
      throw new Error("A slump at its lowest must offer a decision");
    await delay(300);
    const popup = '[data-testid="event-popup"]';
    const chance = await textOf(popup);
    if (!/defend/.test(chance)) throw new Error(`The price of it must be said: ${chance}`);
    await screenshot("118-swing-chance.png");

    await click('[data-testid="event-popup-later"]');
    await evaluate(`(() => {
      const picker = document.querySelector('[data-testid="market-picker"]');
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(picker, "india");
      picker.dispatchEvent(new Event("change", { bubbles: true }));
    })()`);
    await wait(`!!document.querySelector('[data-testid="rival-grudge"]')`);
    await evaluate(
      `document.querySelector('[data-testid="rival-grudge"]').scrollIntoView({ block: "center" })`,
    );
    await textOf('[data-testid="rival-grudge"]');
    await screenshot("119-swing-grudge.png");
    return {
      start: start.split("\n").length,
      over: over.split("\n").length,
      chance: chance.split("\n")[0],
    };
  } finally {
    Object.assign(prompts, original);
  }
}
