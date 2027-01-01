import { join } from "node:path";
import type { BrowserWindow } from "electron";
import type { FilePrompts } from "./save-files";
import { CLEAR_TURN, DO_NOTHING } from "./smoke-news";

/**
 * The sport's news site (GDD v1.55, build plan 2.47). Plays two campaigns on until a front page, an
 * ordinary page and a one-story card have each come up, with every kind of picture met on the way
 * screenshot once. Next Turn waits for a page and never for a card.
 */
export async function verifyNews(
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
    throw new Error(`News smoke timed out: ${condition}`);
  };
  const READY = `document.querySelector('[data-testid="game"]').dataset.status === "ready"`;
  const turn = async () =>
    Number(await evaluate<string>(`document.querySelector('[data-testid="game"]').dataset.turn`));
  const load = async (save: string) => {
    prompts.open = async () => join(outDir, save);
    await click(".game-nav [data-view=world]");
    await wait(`!document.querySelector('[data-testid="campaign-files"]').disabled`);
    await click('[data-testid="campaign-files"]');
    await wait(`document.querySelector('[data-testid="save-dialog"]').open`);
    await click('[data-testid="load-campaign"]');
    await delay();
    if (await exists('[data-testid="confirm-load"]')) await click('[data-testid="confirm-load"]');
    await wait(READY);
    await wait(`!document.querySelector(".save-dialog header button").disabled`);
    await click(".save-dialog header button");
    await click(".game-nav [data-view=world]");
  };
  const endTurn = async () => {
    const before = await turn();
    await wait(`!document.querySelector('[data-testid="end-turn"]').disabled`);
    await click('[data-testid="end-turn"]');
    await wait(
      `${READY} && Number(document.querySelector('[data-testid="game"]').dataset.turn) === ${before + 1}`,
    );
    await click(".game-nav [data-view=world]");
    await delay(150);
  };
  const PAGE = '[data-testid="news-page"]';
  const SLIP = '[data-testid="news-slip"]';
  const checkWords = async (selector: string) => {
    const text = await evaluate<string>(`document.querySelector('${selector}').textContent`);
    if (/\{\{|\bnews\.|\bevents\.|\bpress\.|undefined|NaN/.test(text))
      throw new Error(`The news has a missing string: ${text}`);
    const site = await evaluate<string>(
      `document.querySelector('${selector} [data-testid="news-site"]').textContent`,
    );
    if (!site.endsWith(" Insider")) throw new Error(`The news site is called ${site}.`);
  };

  const sizes: Record<string, number> = { front: 0, page: 0, card: 0 };
  const arts = new Map<string, number>();
  let narrow = false;
  try {
    for (const save of ["campaign-start.sfsave", "late-game.sfsave"]) {
      await load(save);
      for (let played = 0; played < 24; played += 1) {
        if (await exists(PAGE)) {
          const shown = await evaluate<{ size: string; art: string }>(
            `(() => { const p = document.querySelector('${PAGE}'); return { size: p.dataset.size, art: p.querySelector('[data-testid="news-art"]').dataset.art }; })()`,
          );
          await checkWords(PAGE);
          sizes[shown.size] = (sizes[shown.size] ?? 0) + 1;
          if (
            !(await evaluate<boolean>(
              `document.querySelector('[data-testid="end-turn"]').disabled`,
            ))
          )
            throw new Error("Next Turn must wait for a page of news.");
          if (!arts.has(shown.art)) {
            await delay(300);
            await screenshot(`100-news-${shown.art}.png`);
          }
          arts.set(shown.art, (arts.get(shown.art) ?? 0) + 1);
          if (!narrow && shown.size === "front") {
            win.setContentSize(390, 844);
            await delay(300);
            const fits = await evaluate<boolean>(
              "document.documentElement.scrollWidth <= innerWidth",
            );
            await screenshot("101-news-narrow.png");
            win.setContentSize(1280, 800);
            await delay(300);
            if (!fits) throw new Error("A front page does not fit a narrow window.");
            narrow = true;
          }
          await click('[data-testid="news-continue"]');
          await wait(`${READY} && !document.querySelector('${PAGE}')`);
        }
        await evaluate(DO_NOTHING);
        await click(".game-nav [data-view=world]");
        await delay(100);
        if (await exists(SLIP)) {
          await checkWords(SLIP);
          sizes.card = (sizes.card ?? 0) + 1;
          if (sizes.card === 1) await screenshot("102-news-card.png");
          // Put away, it does not come back this turn and nothing waits for it.
          if (sizes.card === 2) {
            await click('[data-testid="news-slip-close"]');
            await delay(100);
            if (await exists(SLIP)) throw new Error("A card put away must go.");
          }
          // One ordinary story never holds Next Turn.
          await endTurn();
          continue;
        }
        await evaluate(CLEAR_TURN);
        await endTurn();
      }
    }
    // Losing first place says why, on its front page and when it happens again soon (build plan 2.54).
    for (const [save, shown, name] of [
      ["dethroned.sfsave", PAGE, "103-news-dethroned.png"],
      ["dethroned-again.sfsave", SLIP, "104-news-dethroned-again.png"],
    ] as const) {
      await load(save);
      await wait(`!!document.querySelector('${shown}')`);
      await checkWords(shown);
      const causes = await evaluate<number>(
        `document.querySelectorAll('${shown} [data-testid="loss-causes"] [data-cause]').length`,
      );
      if (causes < 2) throw new Error(`Losing first place names ${causes} causes.`);
      await delay(300);
      await screenshot(name);
      if (shown === PAGE) {
        await click('[data-testid="news-continue"]');
        await wait(`${READY} && !document.querySelector('${PAGE}')`);
      }
    }
    for (const [size, count] of Object.entries(sizes))
      if (count === 0) throw new Error(`No ${size} of news came up in 48 turns.`);
  } finally {
    Object.assign(prompts, original);
  }
  return { sizes, arts: Object.fromEntries(arts) };
}
