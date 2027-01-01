import { join } from "node:path";
import type { BrowserWindow } from "electron";
import type { FilePrompts } from "./save-files";
import { CLEAR_TURN } from "./smoke-news";

/**
 * A World Championship played on its own screen (GDD v1.58), from a staged late save
 * (`championship.sfsave`, scripts/smoke.ts): groups, prime time, a knockout round, the final in three
 * parts, its news and the record page. `SF_SMOKE_ONLY=championship` runs only this step.
 */
export async function verifyTournament(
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
    throw new Error(`Championship smoke timed out: ${condition}`);
  };
  const textOf = async (selector: string) => {
    const text = await evaluate<string>(
      `document.querySelector(${JSON.stringify(selector)})?.innerText ?? ""`,
    );
    if (
      !text ||
      /\{\{|\btournament\.|\bchampionship\.|\bevents\.|undefined|NaN|0\.\d{4}/.test(text)
    )
      throw new Error(`${selector} reads: ${text}`);
    return text;
  };

  try {
    prompts.open = async () => join(outDir, "championship.sfsave");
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
    await evaluate(CLEAR_TURN);

    // The turn that opens the offseason opens the tournament, and Next Turn waits for it.
    await click('[data-testid="end-turn"]');
    const screen = '[data-testid="tournament-screen"]';
    for (let tries = 0; tries < 200 && !(await exists(screen)); tries += 1) {
      const read = '[data-testid="news-continue"]';
      if (await exists(read)) await click(read);
      await win.webContents.capturePage();
      await delay(100);
    }
    if (!(await exists(screen))) throw new Error("The tournament did not open by itself");
    if (!(await evaluate<boolean>(`document.querySelector('[data-testid="end-turn"]').disabled`)))
      throw new Error("Next Turn must wait for the tournament");
    await textOf(screen);
    await screenshot("120-tournament-opening.png");
    await click('[data-testid="tournament-follow"]');

    // The groups, with one opening match in prime time.
    await wait(`document.querySelectorAll('[data-testid="tournament-match"]').length === 8`);
    await click('[data-testid="tournament-match"]');
    await wait(`!!document.querySelector('[data-testid="tournament-match"][aria-pressed="true"]')`);
    await textOf(screen);
    await screenshot("121-tournament-groups-pick.png");
    await click('[data-testid="tournament-play"]');
    await wait(`document.querySelectorAll('${screen} .tournament-group').length === 8`);
    await textOf(`${screen} [data-testid="tournament-prime"]`);
    const sponsor = await textOf(`${screen} [data-testid="tournament-sponsor"]`);
    if (!/[01] of 3/.test(sponsor)) throw new Error(`The sponsor must be counted: ${sponsor}`);
    await textOf(screen);
    await screenshot("122-tournament-groups.png");

    // A knockout round without a pick, then a campaign loaded in mid-tournament would resume here.
    await click('[data-testid="tournament-next"]');
    await wait(`document.querySelector('${screen}').dataset.stage === "sixteen"`);
    await click('[data-testid="tournament-match"]:nth-child(4)');
    await delay();
    await screenshot("123-tournament-round-pick.png");
    await click('[data-testid="tournament-play"]');
    await wait(`!!document.querySelector('[data-testid="tournament-next"]')`);
    const headline = await textOf('[data-testid="tournament-headline"]');
    await textOf(screen);
    await screenshot("124-tournament-round.png");
    win.setContentSize(390, 844);
    await delay(300);
    const fits = await evaluate<boolean>("document.documentElement.scrollWidth <= innerWidth");
    await screenshot("124b-tournament-narrow.png");
    win.setContentSize(1280, 800);
    await delay(300);
    if (!fits) throw new Error("The tournament overflows on a narrow viewport.");

    // Leaving for another screen: the map, or Next Turn, leads back to the same round.
    await click(".game-nav [data-view=almanac]");
    await wait(`!document.querySelector('${screen}')`);
    await click('[data-testid="end-turn"]');
    await wait(`document.querySelector('${screen}')?.dataset.stage === "quarter"`);

    // To the final, told in three parts.
    await click('[data-testid="tournament-final"]');
    await wait(
      `document.querySelector('${screen}').dataset.stage === "final" && !!document.querySelector('[data-testid="tournament-play"]')`,
    );
    await textOf(screen);
    await screenshot("125-tournament-before-final.png");
    await click('[data-testid="tournament-play"]');
    await wait(`!!document.querySelector('[data-testid="tournament-part"]')`);
    await textOf(screen);
    await screenshot("126-tournament-final-1.png");
    await click('[data-testid="tournament-part"]');
    await delay();
    await screenshot("127-tournament-final-2.png");
    await click('[data-testid="tournament-part"]');
    await wait(`document.querySelector('${screen}').dataset.over === "true"`);
    const final = await textOf(screen);
    if (!/world champions/.test(final)) throw new Error(`The final must name a champion: ${final}`);
    await screenshot("128-tournament-final-3.png");

    // The champion is the front page, with the final's score; then the offseason opens.
    await click('[data-testid="tournament-done"]');
    const page = '[data-testid="news-page"]';
    await wait(`!!document.querySelector('${page}')`);
    await delay(300);
    const news = await textOf(page);
    if (!/world champions/.test(news)) throw new Error(`The champion must be news: ${news}`);
    if (!(await exists(`${page} .news-score b`))) throw new Error("The front page has no score");
    await screenshot("129-tournament-news.png");
    await click('[data-testid="news-continue"]');
    await wait(`!document.querySelector('[data-testid="offseason-screen"]')?.hidden`);
    await click(".game-nav [data-view=championship]");
    await wait(`!!document.querySelector('[data-testid="championship-groups"]')`);
    await textOf('[data-testid="championship-screen"]');
    await screenshot("130-championship-record.png");
    await evaluate(
      `document.querySelector('[data-testid="championship-bracket"]').scrollIntoView()`,
    );
    await screenshot("131-championship-bracket.png");
    await click(".game-nav [data-view=world]");
    return { headline };
  } finally {
    Object.assign(prompts, original);
  }
}
