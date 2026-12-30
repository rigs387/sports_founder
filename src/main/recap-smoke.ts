import { join } from "node:path";
import type { BrowserWindow } from "electron";
import { setMotion } from "./motion-smoke";
import type { FilePrompts } from "./save-files";
import { COLLECT_NEWS } from "./smoke-news";

/**
 * The turn recap (GDD v1.51, build plan 2.42 step 2) on campaigns saved one turn before a busy, a
 * quiet and a late turn (scripts/smoke.ts), with motion on. Windows and the offseason screen wait for
 * the busy turn's marks; it ends by itself, at a key, at a click, and at Next Turn without ending
 * another turn; the quiet turn waits for nobody; reduced motion shows the end at once; marks survive a
 * load, answer the pointer and show on every lens. `SF_SMOKE_ONLY=recap` runs only this step, and
 * shows the window to measure the frame rate.
 */
export async function verifyRecap(
  win: BrowserWindow,
  outDir: string,
  prompts: FilePrompts,
  screenshot: (name: string) => Promise<void>,
  measure = false,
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
      await delay(40);
    }
    throw new Error(`Recap smoke timed out: ${condition}`);
  };
  const check = (ok: boolean, problem: string) => {
    if (!ok) throw new Error(problem);
  };
  const GAME = `document.querySelector('[data-testid="game"]').dataset`;
  const MAP = `document.querySelector('[data-testid="world-map"]').dataset`;
  const WINDOW = `document.querySelector('[data-testid="news-page"], [data-testid="event-popup"]')`;
  const PAGE = `document.querySelector('[data-testid="offseason-screen"]')?.hidden === false`;
  const turn = () => evaluate<number>(`Number(${GAME}.turn)`);
  const load = async (file: string) => {
    prompts.open = async () => join(outDir, file);
    await click(".game-nav [data-view=world]");
    await wait(`!document.querySelector('[data-testid="campaign-files"]').disabled`);
    await click('[data-testid="campaign-files"]');
    await wait(`document.querySelector('[data-testid="save-dialog"]').open`);
    await click('[data-testid="load-campaign"]');
    await delay();
    if (await exists('[data-testid="confirm-load"]')) await click('[data-testid="confirm-load"]');
    await delay(400);
    await wait(`${GAME}.status === "ready"`);
    await wait(`!document.querySelector(".save-dialog header button").disabled`);
    await click(".save-dialog header button");
    await click(".game-nav [data-view=world]");
    await evaluate(`document.querySelector('.card-close')?.click()`);
    await click('[data-testid="map-home"]');
  };
  /** Everything waiting is read or set aside, so nothing covers the map. */
  const clear = async () => {
    for (let step = 0; step < 60; step += 1) {
      await wait(`${GAME}.status === "ready"`);
      if (await evaluate<boolean>(PAGE)) await click(".game-nav [data-view=world]");
      else if (await exists('[data-testid="news-continue"]'))
        await click('[data-testid="news-continue"]');
      else if (await exists('[data-testid="event-popup-later"]'))
        await click('[data-testid="event-popup-later"]');
      else break;
      await delay(80);
    }
    await delay(150);
  };
  /** Ends the turn as the player does, once nothing is unread. */
  const next = async (state: "playing" | "done") => {
    await evaluate(COLLECT_NEWS);
    await clear();
    const from = await turn();
    await click('[data-testid="end-turn"]');
    const deadline = Date.now() + 20_000;
    while ((await turn()) === from) check(Date.now() < deadline, "Next Turn did not end the turn");
    check(
      (await evaluate<string>(`${GAME}.recap`)) === state,
      `The recap should be ${state} as the turn ends`,
    );
  };
  const line = async () => {
    const text = await evaluate<string>(
      `document.querySelector('[data-testid="recap-line"]').textContent`,
    );
    check(!/\{\{|recap\.|undefined|NaN/.test(text), `The recap line has a missing string: ${text}`);
    return text;
  };
  const allLanded = `Number(${MAP}.recapLanded) === Number(${MAP}.recapMarks)`;
  const lens = async (id: string) => {
    await evaluate(
      `(() => { const menu = document.querySelector('[data-testid="map-lens"]'); menu.value = "${id}"; menu.dispatchEvent(new Event('change', { bubbles: true })); })()`,
    );
    await wait(`${MAP}.lens === "${id}"`);
    await delay(300);
  };

  try {
    await setMotion(win, "no-preference");

    // A busy turn: nothing opens while it plays, and it ends by itself.
    await load("recap-busy.sfsave");
    await next("playing");
    const began = Date.now();
    check(!(await evaluate<boolean>(`!!${WINDOW} || ${PAGE}`)), "A window opened over the recap");
    await win.webContents.capturePage();
    const fading = await evaluate<number>(`Number(${MAP}.recapFading)`);
    check(fading > 0, "The land should fade to its new colors");
    await delay(800);
    await win.webContents.capturePage();
    const midway = await evaluate<{ landed: number; marks: number }>(
      `({ landed: Number(${MAP}.recapLanded), marks: Number(${MAP}.recapMarks) })`,
    );
    await screenshot("80-recap-playing.png");
    check(
      midway.landed > 0 && midway.landed < midway.marks,
      `Marks should land one by one: ${JSON.stringify(midway)}`,
    );
    while ((await evaluate<string>(`${GAME}.recap`)) === "playing") await delay(10);
    const seconds = (Date.now() - began) / 1000;
    check(seconds > 1.6 && seconds < 2.6, `The recap took ${seconds} seconds`);
    await delay(100);
    check(await evaluate<boolean>(`!!${WINDOW}`), "The news should open once the recap is over");
    check(!(await evaluate<boolean>(PAGE)), "The offseason screen opened before the news");
    await delay(400);
    await screenshot("80b-news-after-recap.png");
    await evaluate(COLLECT_NEWS);
    await wait(PAGE);
    await clear();
    await wait(allLanded);
    await screenshot("81-recap-busy.png");
    check(await evaluate<boolean>(`${MAP}.recapFading === "0"`), "The land is still fading");
    const busy = await line();
    const said = await evaluate<string[]>(
      `[...document.querySelectorAll('[data-testid="recap-marks"] li')].map((li) => li.textContent)`,
    );
    for (const text of said)
      check(!/\{\{|recap\.|undefined/.test(text), `A mark has a missing string: ${text}`);
    check(said.length === midway.marks, "The line must tell every mark on the map");
    // The bar holds its line and its controls without spilling.
    const fits = `(() => { const bar = document.querySelector('.game-bottom'); const box = bar.getBoundingClientRect();
      return document.documentElement.scrollWidth <= innerWidth && [...bar.querySelectorAll('*')].every((n) => { if (n.closest('.sr-only')) return true; const b = n.getBoundingClientRect(); return b.width === 0 || (b.right <= box.right + 1 && b.left >= box.left - 1 && b.bottom <= box.bottom + 5); }); })()`;
    check(await evaluate<boolean>(fits), "The bottom bar spills at 1280 × 800");
    const barHeight = await evaluate<number>(
      `document.querySelector('.game-bottom').getBoundingClientRect().height`,
    );

    // The narrow window.
    win.setContentSize(390, 844);
    await delay(400);
    await screenshot("82-recap-narrow.png");
    const narrowFits = await evaluate<boolean>(fits);
    await evaluate(`document.querySelector('.game-bottom').scrollIntoView({ block: "end" })`);
    await delay(200);
    await screenshot("82-recap-narrow-line.png");
    win.setContentSize(1280, 800);
    await delay(400);
    check(narrowFits, "The bottom bar spills in the narrow window");

    // Finishing early: Next Turn (without ending another turn), a key, and a click.
    const lags: Record<string, number> = {};
    for (const way of ["next", "key", "click"] as const) {
      await load("recap-busy.sfsave");
      await next("playing");
      const at = await turn();
      if (way === "next") await click('[data-testid="end-turn"]');
      if (way === "key") {
        win.webContents.sendInputEvent({ type: "keyDown", keyCode: "A" });
        win.webContents.sendInputEvent({ type: "keyUp", keyCode: "A" });
      }
      if (way === "click") {
        const where = { x: 60, y: 420, button: "left", clickCount: 1 } as const;
        win.webContents.sendInputEvent({ type: "mouseDown", ...where });
        win.webContents.sendInputEvent({ type: "mouseUp", ...where });
      }
      await delay(150);
      check((await evaluate<string>(`${GAME}.recap`)) === "done", `The ${way} did not finish it`);
      check((await turn()) === at, `The ${way} ended another turn`);
      // The map draws in its own React root, a moment after the page.
      const lag = await evaluate<number>(`new Promise((resolve) => { const from = performance.now();
        const look = () => ${allLanded} || performance.now() - from > 3000 ? resolve(performance.now() - from) : setTimeout(look, 5); look(); })`);
      check(lag < 1000, `The ${way} left marks in the air`);
      lags[way] = Math.round(lag);
      check(await evaluate<boolean>(`!!${WINDOW}`), `No window opened after the ${way}`);
    }
    // A second press goes on, once the news is read.
    await next("playing");
    await click('[data-testid="end-turn"]');

    // Enter on the button itself: one press finishes, and does not end the turn too.
    await load("recap-busy.sfsave");
    await next("playing");
    const held = await turn();
    await evaluate(`document.querySelector('[data-testid="end-turn"]').focus()`);
    for (const type of ["keyDown", "char", "keyUp"] as const)
      win.webContents.sendInputEvent({ type, keyCode: "Enter" });
    await delay(200);
    check(
      (await evaluate<string>(`${GAME}.recap`)) === "done" && (await turn()) === held,
      "Enter on Next Turn must only finish the recap",
    );

    // A quiet turn: its windows open at once.
    await load("recap-quiet.sfsave");
    await next("done");
    await wait(`!!document.querySelector('[data-testid="event-popup"]')`);
    const quiet = await line();
    check(quiet.includes("No turning points"), `A quiet turn says so: ${quiet}`);
    await screenshot("83-recap-quiet-window.png");
    await clear();
    await screenshot("84-recap-quiet.png");

    // From another screen the end state is simply there on the way back.
    await load("recap-late.sfsave");
    await evaluate(COLLECT_NEWS);
    await clear();
    await click(".game-nav [data-view=growth]");
    await delay();
    const away = await turn();
    await click('[data-testid="end-turn"]');
    await wait(`Number(${GAME}.turn) === ${away + 1}`);
    check(
      (await evaluate<string>(`${GAME}.recap`)) === "done",
      "A turn ended on another screen must not play the recap",
    );
    await screenshot("85-recap-growth.png");

    // Late in the game: marks over rings, pennants, reversals and a regular's bubble, after a load.
    await load("recap-bubble.sfsave");
    check((await evaluate<string>(`${GAME}.recap`)) === "done", "Loading must not play the recap");
    await clear();
    await wait(`${allLanded} && Number(${MAP}.recapMarks) > 0`);
    await delay(300);
    await screenshot("86-recap-late.png");
    const late = await line();
    // Pointing at a mark says what happened.
    const spot = await evaluate<{ x: number; y: number }>(
      `(() => { const map = document.querySelector('[data-testid="world-map"]'); const box = map.getBoundingClientRect();
        const [x, y] = map.dataset.recapSpot.split(","); return { x: Math.round(box.x + Number(x)), y: Math.round(box.y + Number(y)) }; })()`,
    );
    win.webContents.sendInputEvent({ type: "mouseMove", ...spot });
    await wait(`!!document.querySelector('[data-testid="recap-tip"]')`);
    const tip = await evaluate<string>(
      `document.querySelector('[data-testid="recap-tip"]').firstChild.textContent`,
    );
    const lateSaid = await evaluate<string[]>(
      `[...document.querySelectorAll('[data-testid="recap-marks"] li')].map((li) => li.textContent)`,
    );
    check(lateSaid.includes(tip), `The mark says something else: ${tip}`);
    await screenshot("87-recap-tip.png");
    win.webContents.sendInputEvent({ type: "mouseMove", x: 5, y: 5 });
    // A gold mark opens its story, and leaves the selection alone (GDD v1.51 topic 3).
    await load("recap-busy.sfsave");
    await next("playing");
    await wait(`${GAME}.recap === "done"`);
    await evaluate(COLLECT_NEWS);
    await clear();
    await wait(`${allLanded} && ${MAP}.recapGold !== ""`);
    const chosen = await evaluate<string>(`${MAP}.selected`);
    const gold = await evaluate<{ x: number; y: number }>(
      `(() => { const map = document.querySelector('[data-testid="world-map"]'); const box = map.getBoundingClientRect();
        const [x, y] = map.dataset.recapGold.split(","); return { x: Math.round(box.x + Number(x)), y: Math.round(box.y + Number(y)) }; })()`,
    );
    const STORY = '[data-testid="mark-story"]';
    win.webContents.sendInputEvent({ type: "mouseMove", ...gold });
    win.webContents.sendInputEvent({ type: "mouseDown", ...gold, button: "left", clickCount: 1 });
    win.webContents.sendInputEvent({ type: "mouseUp", ...gold, button: "left", clickCount: 1 });
    await wait(`!!document.querySelector('${STORY}')`);
    const story = await evaluate<string>(`document.querySelector('${STORY}').textContent`);
    check(
      !/\{\{|news\.|events\.|undefined|NaN/.test(story),
      `A story has a missing string: ${story}`,
    );
    check((await evaluate<string>(`${MAP}.selected`)) === chosen, "A story moved the selection");
    await screenshot("87b-mark-story.png");
    win.setContentSize(390, 844);
    await delay(400);
    await screenshot("87c-mark-story-narrow.png");
    win.setContentSize(1280, 800);
    await delay(400);
    win.webContents.sendInputEvent({ type: "keyDown", keyCode: "Escape" });
    win.webContents.sendInputEvent({ type: "keyUp", keyCode: "Escape" });
    await wait(`!document.querySelector('${STORY}')`);
    await load("recap-bubble.sfsave");
    await clear();
    for (const id of ["topSport", "health", "spread"]) {
      await lens(id);
      check(await evaluate<boolean>(allLanded), `The ${id} view hides the marks`);
      await screenshot(`88-recap-${id}.png`);
    }
    await lens("fandom");
    await evaluate(`document.querySelector('[data-testid="zoom-in"]').click()`);
    await evaluate(`document.querySelector('[data-testid="zoom-in"]').click()`);
    await delay(300);
    await screenshot("89-recap-zoomed.png");

    // Reduced motion: the end state at once, and the windows with it.
    await setMotion(win, "reduce");
    await load("recap-busy.sfsave");
    await next("done");
    check(await evaluate<boolean>(allLanded), "Reduced motion must land every mark at once");

    const frames = measure ? await measureFrames() : null;
    return {
      busy,
      said,
      fading,
      midway,
      lags,
      seconds,
      barHeight,
      quiet,
      late,
      tip,
      story,
      frames,
    };
  } finally {
    await setMotion(win, "reduce");
    Object.assign(prompts, original);
  }

  /** Frames a second while the busiest saved turns play, in a shown window at both sizes. */
  async function measureFrames() {
    await setMotion(win, "no-preference");
    win.show();
    const result: Record<string, { fps: number; slowestMs: number; drawn: number }> = {};
    for (const [width, height] of [
      [1280, 800],
      [390, 844],
    ] as const)
      for (const save of ["busy", "late"]) {
        win.setContentSize(width, height);
        await load(`recap-${save}.sfsave`);
        await evaluate(COLLECT_NEWS);
        await clear();
        await delay(500);
        result[`${save} ${width}x${height}`] = await evaluate(`new Promise((resolve) => {
          const game = document.querySelector('[data-testid="game"]'), map = document.querySelector('[data-testid="world-map"]');
          const times = []; let first = 0;
          const step = (now) => {
            if (game.dataset.recap === "playing") { if (!times.length) first = Number(map.dataset.frames); times.push(now); }
            else if (times.length) {
              const gaps = times.slice(1).map((time, i) => time - times[i]);
              return resolve({ fps: Math.round(gaps.length * 1000 / (times.at(-1) - times[0])), slowestMs: Math.round(Math.max(...gaps)), drawn: Number(map.dataset.frames) - first });
            }
            requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
          document.querySelector('[data-testid="end-turn"]').click();
        })`);
      }
    win.hide();
    win.setContentSize(1280, 800);
    await setMotion(win, "reduce");
    return result;
  }
}
