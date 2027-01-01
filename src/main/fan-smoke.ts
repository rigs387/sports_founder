import { join } from "node:path";
import type { BrowserWindow } from "electron";
import type { FilePrompts } from "./save-files";

/**
 * Fan stories (GDD v1.49, tech plan 2.40 step 7) on the late-game campaign staged with a regular
 * speaking this turn (`fans.sfsave`, scripts/smoke.ts): the bubble points at its market inside the
 * map, opens the country card with the same words, and a small country's card has nobody.
 * `SF_SMOKE_ONLY=fans` runs only this step.
 */
export async function verifyFans(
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
      // A hidden window draws its next map frame when it is captured.
      await win.webContents.capturePage();
      await delay(60);
    }
    throw new Error(`Fans smoke timed out: ${condition}`);
  };
  const textOf = async (selector: string) => {
    const text = await evaluate<string>(
      `document.querySelector(${JSON.stringify(selector)}).textContent`,
    );
    if (/\{\{|\bstands\.|undefined|NaN/.test(text))
      throw new Error(`A regular has a missing string: ${text}`);
    return text;
  };
  const bubble = '[data-testid="fan-bubble"]';
  const card = '[data-testid="country-fan"]';
  const pick = (id: string) =>
    evaluate(
      `(() => { const menu = document.querySelector('[data-testid="market-picker"]'); menu.value = "${id}"; menu.dispatchEvent(new Event('change', { bubbles: true })); })()`,
    );

  try {
    prompts.open = async () => join(outDir, "fans.sfsave");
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
    for (let step = 0; step < 40; step += 1) {
      if (await exists('[data-testid="news-continue"]'))
        await click('[data-testid="news-continue"]');
      else if (await exists('[data-testid="event-popup-later"]'))
        await click('[data-testid="event-popup-later"]');
      else break;
      await delay(150);
    }
    await wait(`!!document.querySelector('${bubble}')`);
    await wait(`document.querySelector('[data-testid="world-map"]').dataset.pin !== "off"`);
    await delay(400);
    const spoken = await textOf(bubble);
    await screenshot("73-fan-bubble.png");
    const inside = await evaluate<boolean>(
      `(() => { const b = document.querySelector('${bubble}').getBoundingClientRect(), m = document.querySelector('[data-testid="world-map"]').getBoundingClientRect();
        return b.left >= m.left && b.right <= m.right && b.top >= m.top && b.bottom <= m.bottom; })()`,
    );
    if (!inside) throw new Error("The bubble leaves the map");
    await click('[data-testid="fan-open"]');
    await wait(`!!document.querySelector('${card}') && !document.querySelector('${bubble}')`);
    const said = await textOf(card);
    const line = await evaluate<string>(`document.querySelector('${card} p').textContent`);
    if (!spoken.includes(line)) throw new Error(`The card says something else: ${said}`);
    await delay(300);
    await screenshot("74-fan-card.png");
    await pick("tuvalu");
    await wait(`!document.querySelector('${card}')`);
    // Every regular's words are whole.
    const moods: Record<string, string> = {};
    const says: Record<string, number> = {};
    const ids = await evaluate<string[]>(
      `[...document.querySelectorAll('[data-testid="market-picker"] option')].map((o) => o.value).filter(Boolean)`,
    );
    let voices = 0;
    for (const id of ids) {
      await pick(id);
      await delay(15);
      if (!(await exists(card))) continue;
      voices += 1;
      const text = await textOf(card);
      moods[await evaluate<string>(`document.querySelector('${card}').dataset.mood`)] ??= text;
      const told = await evaluate<string>(`document.querySelector('${card}').dataset.says`);
      says[told] = (says[told] ?? 0) + 1;
    }
    if (voices < 40 || voices > 65) throw new Error(`Expected about 55 regulars: ${voices}`);
    return { spoken, voices, says, moods };
  } finally {
    Object.assign(prompts, original);
  }
}
