import { join } from "node:path";
import type { BrowserWindow } from "electron";
import type { FilePrompts } from "./save-files";
import { showDecision, showMatter } from "./smoke-news";

/**
 * Fans, family and lives (GDD v1.61, build plan 2.53) on the late-game campaign staged for them
 * (`people.sfsave`, scripts/smoke.ts): an old friend's goodbye, the family's child asked again, a
 * fan's request, the family on Your Sport and the Almanac's People. `SF_SMOKE_ONLY=people` runs
 * only this step.
 */
export async function verifyPeople(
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
    await screenshot("149-people-stuck.png");
    throw new Error(`People smoke timed out: ${condition}`);
  };
  /** The text of what is on screen there, refusing a missing string. */
  const textOf = async (selector: string) => {
    const text = await evaluate<string>(
      `document.querySelector(${JSON.stringify(selector)}).textContent`,
    );
    if (/\{\{|\b(events|stories|people|stands)\.\w|undefined|NaN/.test(text))
      throw new Error(`A story has a missing string: ${text}`);
    return text;
  };
  const farewell = '[data-testid="news-story"][data-event-template="fan-farewell"]';
  const popup = (id: string) => `[data-testid="event-popup"][data-event-template="${id}"]`;
  const show = async (selector: string, name: string) => {
    await evaluate(
      `document.querySelector(${JSON.stringify(selector)}).scrollIntoView({ block: "center" })`,
    );
    await delay(300);
    await screenshot(name);
  };
  /** Collects other news and sets other decisions aside until this card is up. */
  const reach = async (card: string, decision: string) => {
    for (let step = 0; step < 40 && !(await exists(card)); step += 1) {
      if (
        await evaluate<boolean>(
          `document.querySelector('[data-testid="offseason-screen"]')?.hidden === false`,
        )
      )
        await click(".game-nav [data-view=world]");
      if (await exists('[data-testid="news-continue"]'))
        await click('[data-testid="news-continue"]');
      else if (await evaluate<boolean>(showDecision(decision))) await delay(50);
      else if (await exists('[data-testid="event-popup-later"]'))
        await click('[data-testid="event-popup-later"]');
      await delay(150);
    }
    if (!(await exists(card))) throw new Error(`The staged card did not show: ${card}`);
    await delay(400);
    return textOf(card);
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
  const OFFSEASON = '[data-testid="offseason-screen"]';
  /** Reviews a change of rules on the offseason screen and reads what the family says first. */
  const familySays = async () => {
    await load("family-says.sfsave");
    for (let step = 0; step < 40; step += 1) {
      if (await exists('[data-testid="news-continue"]'))
        await click('[data-testid="news-continue"]');
      else if (await exists('[data-testid="event-popup-later"]'))
        await click('[data-testid="event-popup-later"]');
      else break;
      await delay(150);
    }
    await click(".game-nav [data-view=offseason]");
    await wait(`!!document.querySelector('${OFFSEASON} .amend-pick:not(:disabled)')`);
    await evaluate(showMatter(`${OFFSEASON} .amend-pick`));
    await click(`${OFFSEASON} .amend-pick:not(:disabled)`);
    await wait(`!!document.querySelector('[data-testid="amend-options"]')`);
    await evaluate(
      `[...document.querySelectorAll('[data-testid="amend-options"] input')].find((input) => !input.checked && !input.disabled).click()`,
    );
    await delay();
    await click('[data-testid="amend-review"]');
    const says = '[data-testid="amend-review-panel"] [data-testid="family-says"]';
    await wait(`!!document.querySelector('${says}')`);
    await show(says, "148-family-says.png");
    return textOf(says);
  };

  try {
    await load("people.sfsave");

    await wait(`!!document.querySelector('[data-testid="news-page"]')`);
    const goodbye = await reach(farewell, "none");
    await show(farewell, "140-farewell.png");
    const again = await reach(popup("story-heir"), "story-heir");
    await screenshot("141-heir-again.png");
    const asked = await reach(popup("story-fan"), "story-fan");
    await screenshot("142-fan-asks.png");
    for (
      let step = 0;
      step < 20 && (await exists('[data-testid="event-popup-later"]'));
      step += 1
    ) {
      await click('[data-testid="event-popup-later"]');
      await delay(150);
    }

    await click(".game-nav [data-view=almanac]");
    await wait(`!!document.querySelector('[data-testid="family-card"]')`);
    const family = await textOf('[data-testid="family-card"]');
    await show('[data-testid="family-card"]', "143-family-card.png");

    await click(".game-nav [data-view=almanac]");
    await wait(`!!document.querySelector('[data-testid="people-stands"]')`);
    await click('[data-testid="almanac-to-people"]');
    await delay(300);
    await screenshot("144-people.png");
    await show('[data-testid="people-stands"]', "145-people-stands.png");
    const few = await evaluate<number>(
      `document.querySelectorAll('[data-testid="people-stands"] > li').length`,
    );
    await click('[data-testid="people-more"]');
    await delay();
    const stands = await textOf('[data-testid="people-stands"]');
    const all = await evaluate<number>(
      `document.querySelectorAll('[data-testid="people-stands"] > li').length`,
    );
    if (few !== 6 || all < 20) throw new Error(`Regulars folded ${few}, open ${all}`);
    const lives = await textOf('[data-testid="almanac-lives"]');
    await show('[data-testid="almanac-lives"]', "146-people-lives.png");
    await click(".stands-country");
    await wait(`!!document.querySelector('[data-testid="country-fan"]')`);
    await delay(300);
    await screenshot("147-regular-country.png");
    const says = await familySays();
    return { says, goodbye, again, asked, family, stands: stands.slice(0, 600), lives };
  } finally {
    Object.assign(prompts, original);
  }
}
