import type { BrowserWindow } from "electron";
import { CLEAR_TURN, COLLECT_NEWS, showMatter } from "./smoke-news";

/**
 * Event windows and the offseason screen (GDD v1.24, v1.25; tech plan 2.13 step 6). Plays on the
 * world map to a pending decision: its window names the card's country, the map outlines that
 * country without moving the player's selection, a choice's full effects show on hover, a paid
 * choice asks to confirm, a free one answers at once, and Decide later sets the next card aside.
 * The news page holds several stories and the small news in brief, and one Continue banks them all
 * (GDD v1.51). Then plays to the next offseason from the world map and
 * checks its screen opens on the season in review. Screenshots in both layouts.
 */
export async function verifyPopups(
  win: BrowserWindow,
  screenshot: (name: string) => Promise<void>,
) {
  const evaluate = <T>(code: string) => win.webContents.executeJavaScript(code, true) as Promise<T>;
  const delay = (ms = 150) => new Promise((resolve) => setTimeout(resolve, ms));
  const click = (selector: string) =>
    evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const exists = (selector: string) =>
    evaluate<boolean>(`!!document.querySelector(${JSON.stringify(selector)})`);
  const wait = async (condition: string) => {
    const deadline = Date.now() + 20_000;
    while (Date.now() < deadline) {
      if (await evaluate<boolean>(condition)) return;
      await delay(60);
    }
    throw new Error(`Pop-up smoke timed out: ${condition}`);
  };
  const decisions = () =>
    evaluate<number>(
      `Number(document.querySelector('[data-testid="events-open"]').dataset.decisions)`,
    );
  const moments = () =>
    evaluate<number>(
      `Number(document.querySelector('[data-testid="events-open"]').dataset.pending) - Number(document.querySelector('[data-testid="events-open"]').dataset.decisions)`,
    );
  const ready = () =>
    evaluate<boolean>(`document.querySelector('[data-testid="game"]').dataset.status === 'ready'`);
  let turnsPlayed = 0;
  const endTurn = async () => {
    const next =
      Number(
        await evaluate<string>(`document.querySelector('[data-testid="game"]').dataset.turn`),
      ) + 1;
    await win.webContents.executeJavaScript(CLEAR_TURN, true);
    await click('[data-testid="end-turn"]');
    await wait(
      `(() => { const g=document.querySelector('[data-testid="game"]'); return g.dataset.status === 'ready' && Number(g.dataset.turn) === ${next}; })()`,
    );
    turnsPlayed += 1;
  };
  const toWorld = async () => {
    await evaluate(`document.querySelector(".overview-dialog > header .icon-button")?.click()`);
    await click(".game-nav [data-view=world]");
    await delay();
  };

  // Big news comes before decisions (GDD v1.26): collect it, then look for a decision.
  const collectNews = () => win.webContents.executeJavaScript(COLLECT_NEWS, true);
  await toWorld();

  // A headline (the first star is always one) is a front page; Next Turn waits for it.
  const windowWeight = () =>
    evaluate<string | null>(
      `document.querySelector('[data-testid="news-page"]')?.dataset.weight ?? null`,
    );
  let headline = false;
  let bigSeen = false;
  // Since GDD v1.35 the first star comes in the first season, before this step: wait for the next
  // headline (an era, a Hall class, a rare champion story).
  for (let more = 0; !headline && more < 60; more += 1) {
    for (let k = 0; k < 10; k += 1) {
      const weight = await windowWeight();
      if (!weight) break;
      bigSeen = true;
      if (weight === "headline") {
        headline = true;
        if (
          !(await evaluate<boolean>(`document.querySelector('[data-testid="end-turn"]').disabled`))
        )
          throw new Error("Next Turn must wait while a headline is unread.");
        await delay(400);
        await screenshot("27f-headline.png");
        win.setContentSize(390, 844);
        await delay(300);
        const overflow = await evaluate<boolean>(
          "document.documentElement.scrollWidth > innerWidth",
        );
        await screenshot("27g-headline-narrow.png");
        win.setContentSize(1280, 800);
        await delay(300);
        if (overflow) throw new Error("The headline overflows on a narrow viewport.");
      }
      const country = await evaluate<string>(
        `document.querySelector('[data-testid="news-page"]').dataset.country`,
      );
      // The outline can trail the window by a frame: give it a moment.
      const outline = `document.querySelector('[data-testid="world-map"]').dataset.highlighted`;
      for (let tries = 0; tries < 20 && (await evaluate<string>(outline)) !== country; tries += 1)
        await delay(50);
      const outlined = await evaluate<string>(outline);
      if (outlined !== country) {
        const template = await evaluate<string>(
          `document.querySelector('[data-testid="news-story"]').dataset.eventTemplate ?? ""`,
        );
        throw new Error(
          `A big moment must outline its country on the map (${template} in ${country}, outlined ${outlined}).`,
        );
      }
      await click('[data-testid="news-continue"]');
      await wait(`document.querySelector('[data-testid="game"]').dataset.status === 'ready'`);
      await delay();
    }
    if (headline) break;
    while (await exists('[data-testid="event-popup-later"]'))
      await click('[data-testid="event-popup-later"]');
    await endTurn();
  }
  if (!headline) throw new Error("No headline moment came up in 60 turns.");

  const decisionStart = turnsPlayed;
  for (;;) {
    await collectNews();
    if ((await exists('[data-testid="event-popup"]')) || turnsPlayed >= decisionStart + 30) break;
    await endTurn();
  }
  if (!(await exists('[data-testid="event-popup"]')))
    throw new Error("No decision popped up over the map in 30 turns.");
  const map = '[data-testid="world-map"]';
  const card = await evaluate<{ country: string; template: string; text: string }>(`(() => {
    const p = document.querySelector('[data-testid="event-popup"]');
    return { country: p.dataset.country, template: p.dataset.eventTemplate, text: p.textContent };
  })()`);
  if (card.text.includes("{{")) throw new Error(`The pop-up shows a raw template: ${card.text}`);
  await wait(`document.querySelector('${map}').dataset.highlighted === '${card.country}'`);
  const selected = await evaluate<string>(`document.querySelector('${map}').dataset.selected`);

  // Every effect is on the choice itself (GDD v1.51).
  await screenshot("27b-popup.png");

  // A paid choice asks first; cancelling changes nothing.
  const before = await decisions();
  const paid = '[data-testid="event-popup-choice"]:not([data-cost="0"]):not(:disabled)';
  let confirmChecked = false;
  if (await exists(paid)) {
    await click(paid);
    await wait(`!!document.querySelector('[data-testid="event-popup-confirm"]')`);
    await evaluate(
      `document.querySelector('[data-testid="event-popup-confirm"] button:not([data-testid])').click()`,
    );
    await wait(`!document.querySelector('[data-testid="event-popup-confirm"]')`);
    if ((await decisions()) !== before) throw new Error("Cancelling a paid choice spent it.");
    confirmChecked = true;
  }

  // Narrow layout: the window becomes a sheet at the bottom, with no sideways overflow.
  win.setContentSize(390, 844);
  await delay(300);
  const narrowOverflow = await evaluate<boolean>(
    "document.documentElement.scrollWidth > innerWidth",
  );
  await screenshot("27c-popup-narrow.png");
  win.setContentSize(1280, 800);
  await delay(300);
  if (narrowOverflow) throw new Error("The pop-up overflows on a narrow viewport.");

  // A free choice answers at once.
  const free = '[data-testid="event-popup-choice"][data-cost="0"]:not(:disabled)';
  if (!(await exists(free))) throw new Error("The pop-up has no free choice to answer.");
  await click(free);
  await wait(
    `document.querySelector('[data-testid="game"]').dataset.status === 'ready' && Number(document.querySelector('[data-testid="events-open"]').dataset.decisions) === ${before - 1}`,
  );
  if ((await evaluate<string>(`document.querySelector('${map}').dataset.selected`)) !== selected)
    throw new Error("A pop-up card must not change the player's selection.");

  // Decide later sets a card aside for the turn; it stays on the board. Play on until one comes up.
  let setAside = 0;
  for (let more = 0; setAside === 0 && more < 10; more += 1) {
    await collectNews();
    while (await exists('[data-testid="event-popup-later"]')) {
      const waiting = await decisions();
      await click('[data-testid="event-popup-later"]');
      await delay();
      if ((await decisions()) !== waiting) throw new Error("Decide later must not answer a card.");
      setAside += 1;
    }
    if (setAside === 0) await endTurn();
  }
  if (setAside === 0) throw new Error("No second card came up to set aside in 10 turns.");
  if ((await evaluate<string>(`document.querySelector('${map}').dataset.highlighted`)) !== "")
    throw new Error("The map must drop its outline once no card is up.");

  // One page for a turn's news (GDD v1.51): several stories and the small news in brief, all banked
  // by one Continue. Small news alone opens nothing.
  const PAGE = '[data-testid="news-page"]';
  const SLIP = '[data-testid="news-slip"]';
  const TOLD = `${PAGE}, ${SLIP}, [data-testid="event-popup"]`;
  let page: { stories: number; brief: number; text: string } | null = null;
  for (let more = 0; !page && more < 24; more += 1) {
    // A turn with big news settles on its page, its card, or the decisions the card waits behind.
    await wait(`document.querySelector('[data-testid="game"]').dataset.status === 'ready'`);
    for (let tries = 0; tries < 40 && (await moments()) !== 0 && !(await exists(TOLD)); tries += 1)
      await delay(50);
    if (await exists(PAGE)) {
      const seen = await evaluate<{ stories: number; brief: number; text: string }>(`(() => {
        const page = document.querySelector('${PAGE}');
        return {
          stories: Number(page.dataset.stories),
          brief: page.querySelectorAll('[data-testid="news-brief"] li').length,
          text: page.textContent,
        };
      })()`);
      if (/\{\{|\bnews\.|\bevents\.|undefined|NaN/.test(seen.text))
        throw new Error(`The news page has a missing string: ${seen.text}`);
      if (seen.stories > 1 && seen.brief > 0) {
        page = seen;
        // Next Turn cannot pass unread news: it waits on the map, and leads back there from elsewhere.
        const NEXT = `document.querySelector('[data-testid="end-turn"]')`;
        const TURN = `document.querySelector('[data-testid="game"]').dataset.turn`;
        const turn = await evaluate<string>(TURN);
        if (!(await evaluate<boolean>(`${NEXT}.disabled`)))
          throw new Error("Next Turn must wait for the news page.");
        await click(".game-nav [data-view=leagues]");
        await delay();
        await click('[data-testid="end-turn"]');
        await wait(`!!document.querySelector('${PAGE}')`);
        if ((await evaluate<string>(TURN)) !== turn)
          throw new Error("Next Turn passed unread news from another screen.");
        await delay(400);
        await screenshot("27h-news-page.png");
        win.setContentSize(390, 844);
        await delay(300);
        const fits = await evaluate<boolean>(`(() => {
          const button = document.querySelector('[data-testid="news-continue"]').getBoundingClientRect();
          return document.documentElement.scrollWidth <= innerWidth && button.bottom <= innerHeight &&
            document.querySelector('${PAGE}').getBoundingClientRect().top >= document.querySelector('.game-topbar').getBoundingClientRect().bottom;
        })()`);
        await screenshot("59-news-page-narrow.png");
        win.setContentSize(1280, 800);
        await delay(300);
        if (!fits) throw new Error("The news page does not fit a narrow window.");
      }
      await click('[data-testid="news-continue"]');
      await wait(`document.querySelector('[data-testid="game"]').dataset.status === 'ready'`);
      await delay();
      if ((await exists(PAGE)) || (await moments()) !== 0)
        throw new Error("One Continue must bank every story.");
    } else if ((await moments()) !== 0) {
      while (await exists('[data-testid="event-popup-later"]')) {
        await click('[data-testid="event-popup-later"]');
        await delay();
      }
      if (!(await exists(SLIP))) throw new Error("A story waits without a news page or a card.");
    }
    if (page) break;
    await toWorld();
    while (await exists('[data-testid="event-popup-later"]'))
      await click('[data-testid="event-popup-later"]');
    await endTurn();
  }
  if (!page) throw new Error("No news page held several stories in 24 turns.");

  // The next offseason opens its own screen from the world map, on the season in review.
  const offseason = '[data-testid="offseason-screen"]';
  let guard = 0;
  while (guard++ < 12) {
    if (!(await ready())) await delay();
    // The offseason screen opens once the season's big news is collected.
    await toWorld();
    await collectNews();
    await delay(300);
    if (await evaluate<boolean>(`!document.querySelector('${offseason}').hidden`)) break;
    await toWorld();
    while (await exists('[data-testid="event-popup-later"]'))
      await click('[data-testid="event-popup-later"]');
    await endTurn();
  }
  if (!(await evaluate<boolean>(`!document.querySelector('${offseason}').hidden`)))
    throw new Error("The offseason screen did not open from the world map.");
  const review = await evaluate<string>(
    `document.querySelector('${offseason} [data-testid="offseason-champion"]')?.textContent ?? ""`,
  );
  if (!review) throw new Error("The offseason screen must open on the season's champion.");
  // The season in review is a stats recap (GDD v1.34), with no missing strings.
  const recap = await evaluate<string>(
    `document.querySelector('${offseason} [data-testid="season-recap"]')?.textContent ?? ""`,
  );
  if (!recap || /\{\{|press\.|awards\./.test(recap))
    throw new Error(
      `The season recap is missing or shows a missing string: ${recap.slice(0, 300)}`,
    );
  await screenshot("27d-offseason.png");
  // Bulk promotion's review shows each league's flow at the new tier (GDD v1.35).
  const bulkButton = `${offseason} .bulk-actions button[data-testid^="bulk-"]`;
  let bulk: { lines: number; losing: number } | null = null;
  if (await exists(bulkButton)) {
    await evaluate(showMatter(bulkButton));
    await click(bulkButton);
    await delay(200);
    const lines = await evaluate<string[]>(
      `[...document.querySelectorAll('${offseason} [data-testid="bulk-review"] .bulk-list small')].map((n) => n.textContent)`,
    );
    if (
      lines.length === 0 ||
      lines.some((line) => /{{|league./.test(line) || !/quarter/.test(line))
    )
      throw new Error(`Bulk review lines are missing their flow: ${lines.slice(0, 3).join(" | ")}`);
    const losing = await evaluate<number>(
      `document.querySelectorAll('${offseason} [data-testid="bulk-review"] .bulk-list li.is-losing').length`,
    );
    bulk = { lines: lines.length, losing };
    await screenshot("27d2-bulk-review.png");
    await click(`${offseason} [data-testid="bulk-review"] .flagship-back`);
    await delay(200);
  }
  win.setContentSize(390, 844);
  await delay(300);
  const offseasonOverflow = await evaluate<boolean>(
    "document.documentElement.scrollWidth > innerWidth",
  );
  await click('[data-testid="offseason-page-season"]');
  await screenshot("27e-offseason-narrow.png");
  win.setContentSize(1280, 800);
  await delay(300);
  if (offseasonOverflow) throw new Error("The offseason screen overflows on a narrow viewport.");
  await toWorld();

  return {
    headline,
    bigSeen,
    template: card.template,
    country: card.country,
    confirmChecked,
    setAside,
    page,
    review,
    bulk,
    turnsPlayed,
  };
}
