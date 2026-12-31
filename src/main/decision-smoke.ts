import { join } from "node:path";
import type { BrowserWindow } from "electron";
import type { FilePrompts } from "./save-files";
import { showDecision } from "./smoke-news";

/**
 * One decision window (GDD v1.51 topic 3, build plan 2.42 step 4) on the late-game campaign staged with
 * three new stars, a director's ask and reversals (`decisions.sfsave`, scripts/smoke.ts): every tab
 * opens and fits both window sizes, the map follows the tab, stars are priced and confirmed together,
 * and what is left stays left. `SF_SMOKE_ONLY=decisions` runs only this step.
 */
export async function verifyDecisions(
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
  const check = (ok: boolean, problem: string) => {
    if (!ok) throw new Error(problem);
  };
  const wait = async (condition: string) => {
    const deadline = Date.now() + 30_000;
    while (Date.now() < deadline) {
      if (await evaluate<boolean>(condition)) return;
      await delay(60);
    }
    throw new Error(`Decisions smoke timed out: ${condition}`);
  };
  const POPUP = '[data-testid="event-popup"]';
  const TAB = '[data-testid="decision-tab"]';
  const GAME = `document.querySelector('[data-testid="game"]').dataset`;
  const count = (selector: string) =>
    evaluate<number>(`document.querySelectorAll(${JSON.stringify(selector)}).length`);
  const totalText = () =>
    evaluate<string>(`document.querySelector('[data-testid="star-total"]').textContent`);
  /** The window is inside the view under the top bar, with nothing wider than itself. */
  const fits = () =>
    evaluate<string>(`(() => {
      const box = document.querySelector('${POPUP}');
      const r = box.getBoundingClientRect();
      const later = document.querySelector('[data-testid="event-popup-later"]').getBoundingClientRect();
      const body = box.querySelector(".decision-body");
      if (r.top < document.querySelector(".game-topbar").getBoundingClientRect().bottom) return "under the top bar";
      if (r.bottom > innerHeight || later.bottom > innerHeight) return "below the window";
      if (document.documentElement.scrollWidth > innerWidth) return "wider than the window";
      if (body.scrollWidth > body.clientWidth) return "wider than its box";
      if (body.clientHeight < 120) return "too short to read";
      return "";
    })()`);
  try {
    prompts.open = async () => join(outDir, "decisions.sfsave");
    await click(".game-nav [data-view=world]");
    await wait(`!document.querySelector('[data-testid="campaign-files"]').disabled`);
    await click('[data-testid="campaign-files"]');
    await wait(`document.querySelector('[data-testid="save-dialog"]').open`);
    await click('[data-testid="load-campaign"]');
    await delay();
    if (await exists('[data-testid="confirm-load"]')) await click('[data-testid="confirm-load"]');
    await wait(`${GAME}.status === "ready"`);
    await wait(`!document.querySelector(".save-dialog header button").disabled`);
    await click(".save-dialog header button");
    await click(".game-nav [data-view=world]");
    // A decision with nothing to choose is a line of news, not a question.
    await wait(`!!document.querySelector('[data-testid="news-continue"]')`);
    const news = await evaluate<string[]>(
      `[...document.querySelectorAll('[data-testid="news-no-choice"]')].map((li) => li.textContent)`,
    );
    check(
      news.some((line) => /^New star: \S/.test(line)) &&
        news.length > 1 &&
        !/\{\{|\bevents\.|\bnews\.|undefined/.test(news.join()),
      `Decisions with nothing to choose must be told in brief: ${news.join(" | ")}`,
    );
    await screenshot("87d-news-no-choice.png");
    await click('[data-testid="news-continue"]');
    // The loaded offseason's page follows the news: the decisions wait on the map.
    await wait(`document.querySelector('[data-testid="offseason-screen"]')?.hidden === false`);
    await click(".game-nav [data-view=world]");
    await wait(`!!document.querySelector('${POPUP}')`);
    const tabs = await count(TAB);
    check(tabs >= 3, `Expected stars, an ask and reversals on tabs: ${tabs}`);

    // Every tab at both sizes, with its country outlined.
    const seen: string[] = [];
    for (const [size, width, height] of [
      ["wide", 1280, 800],
      ["narrow", 390, 844],
    ] as const) {
      win.setContentSize(width, height);
      await delay(400);
      for (let i = 0; i < tabs; i += 1) {
        await evaluate(`document.querySelectorAll('${TAB}')[${i}].click()`);
        await delay(120);
        const card = await evaluate<{ id: string; country: string; text: string; tab: string }>(
          `(() => { const p = document.querySelector('${POPUP}'); return { id: p.dataset.eventTemplate,
            country: p.dataset.country, text: p.textContent, tab: document.querySelectorAll('${TAB}')[${i}].textContent }; })()`,
        );
        check(
          !/\{\{|\bevents\.|\bdecisions\.|undefined|NaN/.test(card.text),
          `A decision has a missing string: ${card.text}`,
        );
        const problem = await fits();
        await screenshot(`88-decisions-${size}-${i + 1}.png`);
        check(problem === "", `The ${card.id} tab is ${problem} (${size})`);
        await wait(
          `document.querySelector('[data-testid="world-map"]').dataset.highlighted === '${card.country}'`,
        );
        if (size === "wide") seen.push(`${card.tab}: ${card.id}`);
      }
    }
    win.setContentSize(1280, 800);
    await delay(300);

    // Three stars, two slots: one total, refused at three.
    check(await evaluate<boolean>(showDecision("star-backable")), "The stars have no tab");
    await delay(100);
    check((await count('[data-testid="star-row"]')) === 3, "Three stars must share the tab");
    const pick = (row: number, spend: string) =>
      evaluate(
        `document.querySelectorAll('[data-testid="star-row"]')[${row}].querySelector('[data-spend="${spend}"]').click()`,
      );
    const none = await totalText();
    await pick(0, "standard");
    await pick(1, "cheap");
    await delay(80);
    const total = await totalText();
    check(none !== total && /\$/.test(total), `The stars have no total: ${total}`);
    await screenshot("89-stars-picked.png");
    await pick(2, "cheap");
    await delay(80);
    check(
      await evaluate<boolean>(`document.querySelector('[data-testid="stars-confirm"]').disabled`),
      "Three stars cannot take two slots",
    );
    await screenshot("89b-stars-too-many.png");
    await pick(2, "cheap");
    await delay(80);
    const turn = await evaluate<string>(`${GAME}.turn`);
    await click('[data-testid="stars-confirm"]');
    await wait(`${GAME}.status === "ready" &&
      document.querySelector('${TAB}[data-event-template="star-backable"]')?.dataset.answered === "true"`);
    await delay(200);
    check((await count(TAB)) === tabs, "An answered tab must stay");
    await evaluate(`document.querySelector('${TAB}[data-event-template="star-backable"]').click()`);
    await wait(`!!document.querySelector('[data-testid="decision-answered"]')`);
    const answered = await evaluate<string>(
      `document.querySelector('[data-testid="decision-answered"]').textContent`,
    );
    check(
      answered.split("You chose").length === 4 && /Not now/.test(answered),
      `Each star's answer must be told: ${answered}`,
    );
    await screenshot("90-decisions-answered.png");

    // Next Turn waits for every answer (GDD v1.52). Looking at the map puts the window away, and it
    // stays away after looking elsewhere, until Next Turn brings it back.
    const NEXT = `document.querySelector('[data-testid="end-turn"]')`;
    check(await evaluate<boolean>(`${NEXT}.disabled`), "Next Turn must wait for the open window");
    await click('[data-testid="event-popup-later"]');
    await wait(`!document.querySelector('${POPUP}')`);
    await click(".game-nav [data-view=leagues]");
    await delay(200);
    await click(".game-nav [data-view=world]");
    await delay(300);
    check(!(await exists(POPUP)), "Decisions put away must stay away");
    const waits = await evaluate<string>(`${NEXT}.textContent`);
    check(/^\d+ decisions? left/.test(waits), `Next Turn must count what is left: ${waits}`);
    await screenshot("90b-decisions-put-away.png");
    await evaluate(`${NEXT}.click()`);
    await wait(`!!document.querySelector('${POPUP}')`);
    check((await evaluate<string>(`${GAME}.turn`)) === turn, "Answering must not advance time");
    return { news, tabs: seen, total, answered };
  } finally {
    win.setContentSize(1280, 800);
    Object.assign(prompts, original);
  }
}
