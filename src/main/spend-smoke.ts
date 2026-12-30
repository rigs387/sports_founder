import { join } from "node:path";
import type { BrowserWindow } from "electron";
import type { FilePrompts } from "./save-files";
import { showDecision } from "./smoke-news";

/**
 * "How much?" cards (GDD v1.44, tech plan 2.35 step 4). After the late rewards step this loads
 * the late-game campaign staged with a community-drive ask (`spend-drive.sfsave`, written by
 * scripts/smoke.ts) and a federation fund too small for the lavish drive. Opens the ask's pop-up,
 * checks the three spend levels side by side in dollars, the cheap one's catch and the lavish one
 * greyed out naming the fund, then funds the cheap drive through the confirmation.
 */
export async function verifySpendLevels(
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
    throw new Error(`Spend levels smoke timed out: ${condition}`);
  };
  const POPUP = '[data-testid="event-popup"]';
  const DRIVE = `${POPUP}[data-event-template="director-community"]`;

  try {
    prompts.open = async () => join(outDir, "spend-drive.sfsave");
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

    // Big news first, then the ask's tab in the decision window.
    for (let step = 0; step < 30 && !(await exists(DRIVE)); step += 1) {
      // The loaded offseason opens its own screen over the map: go back to the map.
      if (
        await evaluate<boolean>(
          `document.querySelector('[data-testid="offseason-screen"]')?.hidden === false`,
        )
      )
        await click(".game-nav [data-view=world]");
      if (await exists('[data-testid="news-continue"]'))
        await click('[data-testid="news-continue"]');
      else if (await evaluate<boolean>(showDecision("director-community"))) await delay(50);
      else if (await exists('[data-testid="event-popup-later"]'))
        await click('[data-testid="event-popup-later"]');
      await delay(150);
    }
    if (!(await exists(DRIVE))) throw new Error("The staged community drive did not pop up.");
    const levels = await evaluate<
      { spend: string; text: string; disabled: boolean; cost: number; catch: boolean }[]
    >(`[...document.querySelectorAll('${DRIVE} [data-testid="spend-level"]')].map((b) => ({
      spend: b.dataset.spend,
      text: b.textContent,
      disabled: b.disabled,
      cost: Number(b.dataset.cost),
      catch: !!b.querySelector('[data-testid="spend-catch"]'),
    }))`);
    const order = levels.map((level) => level.spend).join();
    if (order !== "cheap,standard,lavish")
      throw new Error(`The spend levels are not cheap, standard, lavish side by side: ${order}`);
    for (const level of levels) {
      if (!level.text.includes("$") || level.text.includes("{{") || /\bevents\./.test(level.text))
        throw new Error(`A spend level shows no dollar amount or a missing string: ${level.text}`);
    }
    const [cheap, standard, lavish] = levels;
    if (!cheap || !standard || !lavish) throw new Error("Missing spend levels");
    if (!(cheap.cost < standard.cost && standard.cost < lavish.cost))
      throw new Error(`Spend levels are not priced cheap to lavish: ${JSON.stringify(levels)}`);
    if (!cheap.catch || standard.catch || lavish.catch)
      throw new Error("Only the cheap level names its catch.");
    if (cheap.disabled || standard.disabled || !lavish.disabled)
      throw new Error(
        "The staged fund should afford cheap and standard drives, not the lavish one.",
      );
    if (!/federation fund/.test(lavish.text))
      throw new Error(`The unaffordable level does not name the purse: ${lavish.text}`);
    await delay(500);
    await screenshot("63-spend-levels.png");

    await click(`${DRIVE} [data-testid="spend-level"][data-spend="cheap"]`);
    await wait(`!!document.querySelector('${DRIVE} [data-testid="event-popup-confirm"]')`);
    const confirm = await evaluate<string>(
      `document.querySelector('${DRIVE} [data-testid="event-popup-confirm"]').textContent`,
    );
    if (!confirm.includes("$") || !/federation fund/.test(confirm))
      throw new Error(`The confirmation does not state the amount and payer: ${confirm}`);
    await click(`${DRIVE} [data-testid="event-popup-confirm-choice"]`);
    await wait(`!document.querySelector('${DRIVE}')`);
    return {
      levels: levels.map(({ spend, cost, disabled }) => ({ spend, cost, disabled })),
      confirm,
      chosen: "cheap",
    };
  } finally {
    Object.assign(prompts, original);
  }
}
