import { join } from "node:path";
import type { BrowserWindow } from "electron";
import type { FilePrompts } from "./save-files";
import { CLEAR_TURN, COLLECT_NEWS } from "./smoke-news";

/**
 * Rival news on screen (GDD v1.47 topic 5, build plan 2.38 step 5). The young smoke campaign has
 * too few years for a five-year direction and no rival fights yet, so this loads the late-game
 * campaign (`late-game.sfsave`): the standings show each sport's five-year change with an arrow
 * and the chart's dated pass marks; a country card shows each rival's direction there and a
 * rival fighting another ("Contesting ..."); a rival news toast reads in full from the journal,
 * playing on a few years if the saved history has none.
 */
export async function verifyRivalNews(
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
  const wait = async (condition: string, ms = 30_000) => {
    const deadline = Date.now() + ms;
    while (Date.now() < deadline) {
      if (await evaluate<boolean>(condition)) return;
      await delay(60);
    }
    throw new Error(`Rival news smoke timed out: ${condition}`);
  };
  const checkText = (where: string, value: string) => {
    if (value.includes("{{") || /\b(map|standings|events)\.[a-z]/.test(value))
      throw new Error(`${where} shows a missing string: ${value.slice(0, 300)}`);
  };
  const NEWS = ["sport-passed", "rival-new-leader", "rival-breaks-in"]
    .map((id) => `.event-ticket[data-event-template="${id}"]`)
    .join(", ");

  try {
    prompts.open = async () => join(outDir, "late-game.sfsave");
    await wait(`!document.querySelector('[data-testid="campaign-files"]').disabled`);
    await click('[data-testid="campaign-files"]');
    await wait(`document.querySelector('[data-testid="save-dialog"]').open`);
    await click('[data-testid="load-campaign"]');
    await delay();
    if (await exists('[data-testid="confirm-load"]')) await click('[data-testid="confirm-load"]');
    await wait(
      `(() => { const g = document.querySelector('[data-testid="game"]'); return g.dataset.status === "ready" && document.querySelector('[data-testid="retrospective-screen"]')?.hidden !== false; })()`,
    );
    await wait(`!document.querySelector(".save-dialog header button").disabled`);
    await click(".save-dialog header button");
    await click(".game-nav [data-view=world]");
    await evaluate(COLLECT_NEWS);
    await click(".game-nav [data-view=world]");
    for (let i = 0; i < 12; i++) {
      const later = await evaluate<boolean>(
        `(() => { const b=document.querySelector('[data-testid="event-popup-later"]'); b?.click(); return !!b; })()`,
      );
      if (!later) break;
      await delay();
    }
    await evaluate(`document.querySelector('.card-close')?.click()`);

    // The standings: a five-year change with an arrow on every sport, and pass marks.
    await click('[data-testid="open-standings"]');
    await wait(`document.querySelector('[data-testid="standings"]').open`);
    await wait(`!!document.querySelector('[data-testid="standings-chart"] polyline')`);
    const standings = await evaluate<{
      header: string;
      directions: string[];
      cells: string[];
      passes: number;
      text: string;
    }>(`(() => {
      const panel = document.querySelector('[data-testid="standings"]');
      const rows = [...panel.querySelectorAll('tbody tr')];
      return {
        header: panel.querySelector('thead th:last-child').textContent,
        directions: rows.map((row) => row.dataset.direction),
        cells: rows.map((row) => row.querySelector('td:last-child').textContent),
        passes: panel.querySelectorAll('[data-testid="standings-pass"]').length,
        text: panel.textContent,
      };
    })()`);
    checkText("The standings", standings.text);
    if (!/5 years/.test(standings.header))
      throw new Error(`The standings' change column reads "${standings.header}"`);
    if (standings.directions.some((d) => d === "none"))
      throw new Error(`A late-game sport has no direction: ${standings.directions.join(", ")}`);
    if (standings.cells.some((cell) => !/^[▲▼→] [+\-−]?\d/.test(cell)))
      throw new Error(`A change cell lacks its arrow: ${standings.cells.join(" | ")}`);
    if (standings.passes < 1) throw new Error("The late-game chart marks no pass");
    await screenshot("70-standings-direction.png");
    await evaluate(
      `document.querySelector('[data-testid="standings-chart"]').scrollIntoView({ block: "center" })`,
    );
    await delay();
    await screenshot("70b-standings-passes.png");
    await evaluate(`document.querySelector('[data-testid="standings"] header button').click()`);
    await wait(`!document.querySelector('[data-testid="standings"]').open`);

    // A country card with a rival fighting another: the picker walks the markets until one shows.
    const markets = await evaluate<string[]>(
      `[...document.querySelectorAll('[data-testid="market-picker"] option')].map((o) => o.value).filter(Boolean)`,
    );
    let contested: { country: string; line: string; directions: number } | null = null;
    for (const id of markets) {
      await evaluate(
        `(() => {const picker=document.querySelector('[data-testid="market-picker"]');picker.value=${JSON.stringify(id)};picker.dispatchEvent(new Event('change',{bubbles:true}));})()`,
      );
      await wait(
        `document.querySelector('[data-testid="country-card"]')?.dataset.country === ${JSON.stringify(id)}`,
        5_000,
      );
      // Rivals beyond the first three wait behind "+N more".
      await evaluate(
        `(() => { const more = document.querySelector('[data-testid="more-rivals"]'); if (more && more.getAttribute('aria-expanded') !== 'true') more.click(); })()`,
      );
      await delay(80);
      const found = await evaluate<{ line: string; directions: number } | null>(`(() => {
        const line = document.querySelector('[data-testid="rival-contesting"]');
        if (!line) return null;
        line.closest('li').scrollIntoView({ block: "center" });
        return {
          line: line.textContent,
          directions: document.querySelectorAll('[data-testid="rival-direction"]').length,
        };
      })()`);
      if (found) {
        contested = { country: id, ...found };
        break;
      }
    }
    if (!contested) throw new Error("No country card shows a rival contesting another");
    if (!/^Contesting /.test(contested.line) || contested.directions < 1)
      throw new Error(`The contested card reads wrong: ${JSON.stringify(contested)}`);
    checkText(
      "The country card's rivals",
      await evaluate<string>(
        `document.querySelector('[data-testid="country-rivals"]').textContent`,
      ),
    );
    await delay();
    await screenshot("71-country-contesting.png");
    await evaluate(`document.querySelector('.card-close')?.click()`);

    // A rival news toast from the journal; play on up to three years if the history has none.
    const openHistory = async () => {
      await click('[data-testid="events-open"]');
      await wait(`document.querySelector('[data-testid="event-board"]').open`);
      await click('[data-testid="events-history"]');
      await delay();
    };
    const closeBoard = () => click('[data-testid="events-close"]');
    await openHistory();
    let turnsPlayed = 0;
    while (!(await exists(NEWS)) && turnsPlayed < 12) {
      await closeBoard();
      const next =
        Number(
          await evaluate<string>(`document.querySelector('[data-testid="game"]').dataset.turn`),
        ) + 1;
      await click(".game-nav [data-view=world]");
      await evaluate(CLEAR_TURN);
      await click('[data-testid="end-turn"]');
      await wait(
        `(() => { const g=document.querySelector('[data-testid="game"]'); return g.dataset.status === 'ready' && Number(g.dataset.turn) === ${next}; })()`,
      );
      await click(".game-nav [data-view=world]");
      await evaluate(COLLECT_NEWS);
      turnsPlayed += 1;
      await openHistory();
    }
    if (!(await exists(NEWS))) throw new Error("No rival news in the journal after three years");
    const template = await evaluate<string>(
      `document.querySelector(${JSON.stringify(NEWS)}).dataset.eventTemplate`,
    );
    await click(NEWS);
    await wait(`!!document.querySelector('[data-testid="event-story"] h3')`);
    const card = await evaluate<{ title: string; body: string }>(`(() => {
      const story = document.querySelector('[data-testid="event-story"]');
      return {
        title: story.querySelector('h3').textContent,
        body: story.querySelector('.event-story-card p').textContent,
      };
    })()`);
    checkText("The rival news card", `${card.title} ${card.body}`);
    if (!card.title.trim() || !card.body.trim())
      throw new Error(`The rival news card is empty: ${JSON.stringify(card)}`);
    await screenshot("72-rival-news.png");
    await closeBoard();
    return {
      standings: { header: standings.header, cells: standings.cells, passes: standings.passes },
      contested,
      news: { template, turnsPlayed, ...card },
    };
  } finally {
    Object.assign(prompts, original);
  }
}
