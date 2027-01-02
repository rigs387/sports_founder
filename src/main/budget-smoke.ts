import { join } from "node:path";
import type { BrowserWindow } from "electron";
import type { FilePrompts } from "./save-files";
import { showMatter } from "./smoke-news";

/**
 * The fund's budget and the World Championship's bill (GDD v1.53), on a late offseason staged with
 * bids open, leagues waiting for money and one without support (`budget.sfsave`,
 * scripts/smoke.ts). `SF_SMOKE_ONLY=budget` runs only this step.
 */
export async function verifyBudget(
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
    throw new Error(`Budget smoke timed out: ${condition}`);
  };
  const textOf = async (selector: string) => {
    const text = await evaluate<string>(
      `document.querySelector(${JSON.stringify(selector)})?.innerText ?? ""`,
    );
    if (!text || /\{\{|\bbudget\.|\bchampionship\.|undefined|NaN/.test(text))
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
  const screen = '[data-testid="offseason-screen"]';
  const card = `${screen} [data-testid="budget-card"]`;

  try {
    prompts.open = async () => join(outDir, "budget.sfsave");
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
    await click(".game-nav [data-view=offseason]");
    await wait(`!!document.querySelector('${card}')`);

    // The budget: the program, the order, a pin, and a league founded from cash.
    const budget = await textOf(card);
    if (!(await exists(`${card} [data-testid="budget-unpaid"]`)))
      throw new Error("A league without support must be named on the budget card.");
    await show(card);
    await screenshot("75-budget.png");
    await click(`${card} [data-testid="program-generous"]`);
    await wait(
      `document.querySelector('${card} [data-testid="program-generous"]').getAttribute("aria-pressed") === "true"`,
    );
    await click(`${card} [data-testid="order-cheapest"]`);
    await wait(
      `document.querySelector('${card} [data-testid="order-cheapest"]').getAttribute("aria-pressed") === "true"`,
    );
    const rows = `${card} [data-testid="budget-waiting"] li`;
    if (await exists(`${card} [data-testid="budget-waiting-all"]`))
      await click(`${card} [data-testid="budget-waiting-all"]`);
    const last = await evaluate<string>(
      `[...document.querySelectorAll('${rows}')].at(-1).dataset.country`,
    );
    await click(`${rows}[data-country="${last}"] [data-testid="budget-pin"]`);
    await wait(`document.querySelector('${rows}').dataset.country === "${last}"`);
    await show(`${card} [data-testid="budget-waiting"]`, "center");
    await screenshot("75b-budget-order.png");
    const count = await evaluate<number>(`document.querySelectorAll('${rows}').length`);
    await click(`${rows}[data-country="${last}"] [data-testid="budget-found"]`);
    await wait(`!document.querySelector('${rows}[data-country="${last}"]')`);

    // The bids: a smaller tournament costs less; calling it off asks first; then a host is picked.
    const cup = `${screen} [data-testid="championship"]`;
    const bids = await textOf(cup);
    await show(cup);
    await screenshot("75c-championship-bids.png");
    await click(`${cup} [data-testid="championship-size-16"]`);
    await wait(
      `document.querySelector('${cup} [data-testid="championship-size-16"]').checked === true`,
    );
    await click(`${cup} [data-testid="championship-call-off"]`);
    await textOf(`${cup} [data-testid="championship-call-off-review"]`);
    await show(`${cup} [data-testid="championship-call-off-review"]`, "center");
    await screenshot("75d-championship-call-off.png");
    await click(`${cup} [data-testid="championship-call-off-review"] .flagship-back`);
    await wait(`!!document.querySelector('${cup} [data-testid="championship-pick"]')`);
    // The deals come before the host (GDD v1.58).
    if (await exists(`${cup} [data-testid="championship-pick"]:not([disabled])`))
      throw new Error("A host must wait for a broadcaster");
    await click(`${cup} [data-testid="championship-broadcasters"] .championship-deal`);
    await wait(`!!document.querySelector('${cup} [data-testid="championship-ask-broadcaster"]')`);
    await click(`${cup} [data-testid="championship-deal-screen"]`);
    await show(`${cup} [data-testid="championship-broadcasters"]`);
    await textOf(cup);
    await screenshot("75g-championship-deals.png");
    await click(`${cup} [data-testid="championship-ask-broadcaster"]`);
    await wait(`!document.querySelector('${cup} [data-testid="championship-ask-broadcaster"]')`);
    await screenshot("75h-championship-asked.png");
    await click(`${cup} [data-testid="championship-deal-public"]`);
    await wait(
      `!!document.querySelector('${cup} [data-testid="championship-pick"]:not([disabled])')`,
    );
    await click(`${cup} [data-testid="championship-pick"]:not([disabled])`);
    await wait(`!!document.querySelector('${cup} [data-testid="championship-pick-confirm"]')`);
    await textOf(`${cup} [data-testid="championship-bill"]`);
    await show(`${cup} [data-testid="championship-bill"]`, "center");
    await screenshot("75i-championship-bill.png");
    await click(`${cup} [data-testid="championship-pick-confirm"]`);
    await wait(`!!document.querySelector('${cup} [data-testid="championship-host"]')`);
    const host = await textOf(`${cup} [data-testid="championship-host"]`);
    await textOf(`${cup} [data-testid="championship-signed"]`);
    if (!/16 teams/.test(host)) throw new Error(`The host line must name the size: ${host}`);

    win.setContentSize(390, 844);
    await delay(300);
    await show(card);
    const overflow = await evaluate<boolean>("document.documentElement.scrollWidth > innerWidth");
    await screenshot("75e-budget-narrow.png");
    win.setContentSize(1280, 800);
    await delay(300);
    if (overflow) throw new Error("The budget card overflows on a narrow viewport.");
    await click(".game-nav [data-view=leagues]");
    await wait(`!!document.querySelector('.league-overview [data-testid="budget-card"]')`);
    await screenshot("75f-budget-leagues-tab.png");
    await click(".game-nav [data-view=world]");
    return { budget: budget.split("\n").slice(0, 3), bids: bids.length, waiting: count, host };
  } finally {
    Object.assign(prompts, original);
  }
}
