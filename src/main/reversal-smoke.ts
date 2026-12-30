import { join } from "node:path";
import type { BrowserWindow } from "electron";
import type { FilePrompts } from "./save-files";
import { showDecision } from "./smoke-news";

/**
 * Reversal cards (GDD v1.49, tech plan 2.40 step 3) on the late-game campaign staged with one
 * reversal just started and two at their turning point, one of them answered (`reversal.sfsave`, scripts/smoke.ts). Each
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
      if (await exists('[data-testid="news-continue"]'))
        await click('[data-testid="news-continue"]');
      else if (await evaluate<boolean>(showDecision(id))) await delay(50);
      else if (await exists('[data-testid="event-popup-later"]'))
        await click('[data-testid="event-popup-later"]');
      await delay(150);
    }
    if (!(await exists(popup(id)))) throw new Error(`The staged card did not pop up: ${id}`);
    const text = await evaluate<string>(`document.querySelector('${popup(id)}').textContent`);
    if (text.includes("{{") || /\bevents\.|undefined/.test(text))
      throw new Error(`A reversal card has a missing string: ${text}`);
    if (!/Could (still )?cost .+ to .+ fans/.test(text))
      throw new Error(`A reversal card gives no range of fans at risk: ${text}`);
    const choices = await evaluate<string[]>(
      `[...document.querySelectorAll('${popup(id)} [data-testid="event-popup-choice"]')]
        .map((b) => b.dataset.choice + (b.disabled ? " (off)" : ""))`,
    );
    if (choices.length !== (id === "reversal-holding" ? 2 : 4))
      throw new Error(`Expected four answers: ${choices.join()}`);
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

    const ids = ["reversal-shared-season", "reversal-parents-sport", "reversal-holding"];
    const seen: Record<string, { text: string; choices: string[] }> = {};
    for (const id of ids) {
      seen[id] = await reach(id);
      await delay(500);
      await screenshot(`${64 + ids.indexOf(id)}-${id}.png`);
      // The star goes to Spain, so India's turning point greys attention out and takes money.
      const { answer, busy } = await evaluate<{ answer: string; busy: string[] }>(
        `(() => { const all = [...document.querySelectorAll('${popup(id)} [data-testid="event-popup-choice"]')];
          return { answer: all.find((b) => !b.disabled && b.dataset.choice !== "let-run").dataset.choice,
            busy: all.filter((b) => b.disabled).map((b) => b.dataset.choice) }; })()`,
      );
      if (id === "reversal-parents-sport" && busy.join() !== "rule,players")
        throw new Error(`Attention is not greyed out: ${busy.join()}`);
      await click(`${popup(id)} [data-choice="${answer}"]`);
      await delay(200);
      if (await exists('[data-testid="event-popup-confirm-choice"]'))
        await click('[data-testid="event-popup-confirm-choice"]');
      await wait(`!document.querySelector('${popup(id)}')`);
    }
    // The strip and the marks (step 4), with every decision set aside.
    while (await exists('[data-testid="event-popup-later"]')) {
      await click('[data-testid="event-popup-later"]');
      await delay(150);
    }
    // Three fold into one bar, which opens to the lines.
    if (await exists('[data-testid="reversal-line"]')) throw new Error("The strip starts open");
    await delay(300);
    await screenshot("67-reversal-bar.png");
    await click('[data-testid="reversal-bar"]');
    await wait(`!!document.querySelector('[data-testid="reversal-line"]')`);
    const lines = await evaluate<{ text: string; country: string; answer: string }[]>(
      `[...document.querySelectorAll('[data-testid="reversal-line"]')].map((b) => ({
        text: b.textContent, country: b.dataset.country, answer: b.dataset.answer }))`,
    );
    if (lines.length !== 3) throw new Error(`Expected three lines in the strip: ${lines.length}`);
    for (const line of lines)
      if (line.answer === "none" || /\{\{|reversals\./.test(line.text))
        throw new Error(`A strip line is wrong: ${JSON.stringify(line)}`);
    await wait(`Number(document.querySelector("[data-reversals]")?.dataset.reversals) >= 4`);
    await delay(400);
    await screenshot("67-reversal-strip.png");
    // Every other map view keeps the strip clear of its key, and the marks.
    const boxes = `["reversal-strip", "lens-key", "top-sport-legend"].map((id) =>
      document.querySelector('[data-testid="' + id + '"]')?.getBoundingClientRect())`;
    for (const lens of ["topSport", "health", "finances", "spread", "affinity", "fandom"]) {
      await evaluate(
        `(() => { const menu = document.querySelector('[data-testid="map-lens"]'); menu.value = "${lens}"; menu.dispatchEvent(new Event('change', { bubbles: true })); })()`,
      );
      await wait(`document.querySelector("[data-reversals]")?.dataset.lens === "${lens}"`);
      await delay(300);
      const problem = await evaluate<boolean>(
        `(() => { const [strip, ...keys] = ${boxes}; return !strip ||
          !(Number(document.querySelector("[data-reversals]").dataset.reversals) >= 4) ||
          keys.some((key) => key && key.left < strip.right && key.right > strip.left &&
            key.top < strip.bottom && key.bottom > strip.top); })()`,
      );
      if (lens !== "fandom") await screenshot(`67-reversal-${lens}.png`);
      if (problem) throw new Error(`The ${lens} view hides reversals or its key meets the strip`);
    }
    await click('[data-testid="reversal-line"][data-country="india"]');
    await wait(`!!document.querySelector('[data-testid="country-reversals"]')`);
    await delay(400);
    await screenshot("68-reversal-country.png");
    return { cards: seen, lines };
  } finally {
    Object.assign(prompts, original);
  }
}
