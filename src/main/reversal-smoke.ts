import { join } from "node:path";
import type { BrowserWindow } from "electron";
import type { FilePrompts } from "./save-files";

/**
 * Reversal cards (GDD v1.49, tech plan 2.40 step 3) on the late-game campaign staged with one
 * reversal just started and one at its turning point (`reversal.sfsave`, scripts/smoke.ts). Each
 * pops up with four answers in full sentences and a range of fans at risk; the first is answered
 * by its one-click attention answer. `SF_SMOKE_ONLY=reversals` runs only this step.
 */
export async function verifyReversals(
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
    throw new Error(`Reversals smoke timed out: ${condition}`);
  };
  const popup = (id: string) => `[data-testid="event-popup"][data-event-template="${id}"]`;

  /** Collects news and sets other decisions aside until this card is up. */
  const reach = async (id: string) => {
    for (let step = 0; step < 40 && !(await exists(popup(id))); step += 1) {
      if (
        await evaluate<boolean>(
          `document.querySelector('[data-testid="offseason-screen"]')?.hidden === false`,
        )
      )
        await click(".game-nav [data-view=world]");
      if (await exists('[data-testid="moment-window-collect"]'))
        await click('[data-testid="moment-window-collect"]');
      else if (await exists('[data-testid="event-popup-later"]'))
        await click('[data-testid="event-popup-later"]');
      await delay(150);
    }
    if (!(await exists(popup(id)))) throw new Error(`The staged card did not pop up: ${id}`);
    const text = await evaluate<string>(`document.querySelector('${popup(id)}').textContent`);
    if (text.includes("{{") || /\bevents\.|undefined/.test(text))
      throw new Error(`A reversal card has a missing string: ${text}`);
    if (!/Could cost .+ to .+ fans/.test(text))
      throw new Error(`A reversal card gives no range of fans at risk: ${text}`);
    const choices = await evaluate<string[]>(
      `[...document.querySelectorAll('${popup(id)} [data-testid="event-popup-choice"]')]
        .map((b) => b.dataset.choice + (b.disabled ? " (off)" : ""))`,
    );
    if (choices.length !== 4) throw new Error(`Expected four answers: ${choices.join()}`);
    return { text, choices };
  };

  try {
    prompts.open = async () => join(outDir, "reversal.sfsave");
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

    const ids = ["reversal-generational-star", "reversal-parents-sport"];
    const seen: Record<string, { text: string; choices: string[] }> = {};
    for (const id of ids) {
      seen[id] = await reach(id);
      await delay(500);
      await screenshot(id === ids[0] ? "64-reversal-start.png" : "65-reversal-late.png");
      const answer = await evaluate<string>(
        `[...document.querySelectorAll('${popup(id)} [data-testid="event-popup-choice"]')]
          .find((b) => !b.disabled && b.dataset.cost === "0" && b.dataset.choice !== "let-run")
          .dataset.choice`,
      );
      await click(`${popup(id)} [data-choice="${answer}"]`);
      await wait(`!document.querySelector('${popup(id)}')`);
    }
    return seen;
  } finally {
    Object.assign(prompts, original);
  }
}
