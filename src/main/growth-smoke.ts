import type { BrowserWindow } from "electron";
import { COLLECT_NEWS } from "./smoke-news";

/**
 * Exercise the Growth screen against the real worker (GDD v1.44): set the dials, play until a
 * track reaches a fork, take a side on its card, and check the other is closed. Never injects
 * campaign state.
 */
export async function verifyGrowth(
  win: BrowserWindow,
  screenshot: (name: string) => Promise<void>,
) {
  const evaluate = <T>(code: string) => win.webContents.executeJavaScript(code) as Promise<T>;
  const click = (selector: string) =>
    evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const delay = () => new Promise((resolve) => setTimeout(resolve, 80));
  const state = () =>
    evaluate<{ invested: number; turn: number; status: string }>(`(() => {
    const game = document.querySelector('[data-testid="game"]');
    return {invested:Number(game.dataset.invested),turn:Number(game.dataset.turn),status:game.dataset.status};
  })()`);
  const wait = async (turn?: number) => {
    const deadline = Date.now() + 15000;
    while (Date.now() < deadline) {
      const current = await state();
      if (current.status === "ready" && (turn === undefined || current.turn === turn))
        return current;
      await delay();
    }
    throw new Error("Growth worker action did not finish.");
  };
  const assert = async (condition: string, message: string) => {
    if (!(await evaluate<boolean>(condition))) throw new Error(message);
  };
  const track = (id: string) =>
    evaluate<{ dial: number; levels: number; waiting: string }>(`(() => {
    const row = document.querySelector('[data-testid="growth-track-${id}"]');
    return {dial:Number(row.dataset.dial),levels:Number(row.dataset.levels),waiting:row.dataset.waiting};
  })()`);
  await click(".game-nav [data-view=growth]");
  await delay();
  await assert(
    'document.querySelectorAll("[data-testid=growth-picker] option").length === 60',
    "Every growth level must be keyboard selectable.",
  );
  await click('[data-category="media"]');
  await assert(
    'document.querySelector("[data-testid=growth-reason]").textContent.includes("tier") && document.querySelector("[data-testid=growth-track-media]").classList.contains("closed")',
    "Media's tier lock must be explained.",
  );
  await screenshot("11-growth-media-locked.png");

  // The dials: they must add up to 100 before they can be set, and setting them takes no time.
  const start = await track("grassroots");
  await click('[data-testid="dial-media-down"]');
  await assert(
    'document.querySelector("[data-testid=apply-dials]").disabled && document.querySelector("[data-testid=dials-total]").classList.contains("off")',
    "Dials that do not add up to 100 must not be settable.",
  );
  await click('[data-testid="dial-grassroots-up"]');
  await assert(
    '!document.querySelector("[data-testid=apply-dials]").disabled',
    "Dials adding up to 100 must be settable.",
  );
  const before = await state();
  await evaluate(
    '(() => { const button = document.querySelector("[data-testid=apply-dials]"); button.click(); button.click(); })()',
  );
  const after = await wait();
  if ((await track("grassroots")).dial !== start.dial + 5 || after.turn !== before.turn)
    throw new Error("Setting the dials must apply once without advancing time.");
  await assert(
    'document.querySelector("[data-testid=growth-dials]").getBoundingClientRect().width <= innerWidth',
    "The dials must fit at 1280x800.",
  );
  await screenshot("12-growth-dials.png");

  // Play on until a track waits at a fork. End Turn answers an open fork card "later".
  const waitingTrack = () =>
    evaluate<string | null>(
      '[...document.querySelectorAll("[data-testid^=growth-track-]")].find((row) => row.dataset.waiting)?.dataset.testid.slice(13) ?? null',
    );
  let turns = 0;
  while ((await waitingTrack()) === null && turns++ < 80) {
    const current = await state();
    await win.webContents.executeJavaScript(COLLECT_NEWS, true);
    await assert(
      '!document.querySelector("[data-testid=end-turn]").disabled',
      "Campaign ended before the fork test.",
    );
    await click('[data-testid="end-turn"]');
    await wait(current.turn + 1);
  }
  const forkTrack = await waitingTrack();
  if (forkTrack === null) throw new Error("No growth track reached a fork.");
  const forkId = (await track(forkTrack)).waiting;
  await click(`[data-category="${forkTrack}"]`);
  await delay();
  const sides = await evaluate<{ id: string; name: string }[]>(
    `[...document.querySelectorAll('.growth-node[data-fork="${forkId}"]')].map((tile) => ({id: tile.dataset.node, name: tile.querySelector("strong").textContent}))`,
  );
  const [first, second] = sides;
  if (!first || !second) throw new Error(`The ${forkId} fork must show both sides.`);
  await click(`[data-node="${first.id}"]`);
  await assert(
    `document.querySelector('[data-node="${first.id}"]').classList.contains("waiting") && document.querySelector("[data-testid=growth-reason]").textContent.includes("card")`,
    "A waiting fork must send the player to its card.",
  );
  await assert(
    '!!document.querySelector("[data-testid=growth-preview] li")',
    "A level must preview its effect in the top markets.",
  );
  await screenshot("13-growth-fork-waiting.png");

  // The card waits on the world map among the turn's decisions; leave the others for later.
  await click(".game-nav [data-view=world]");
  await delay();
  // Big news shows before decisions.
  await win.webContents.executeJavaScript(COLLECT_NEWS, true);
  await delay();
  const popupTemplate = () =>
    evaluate<string | null>(
      'document.querySelector("[data-testid=event-popup]")?.dataset.eventTemplate ?? null',
    );
  let shown = 0;
  while (shown++ < 12 && (await popupTemplate()) !== "growth-fork") {
    if (!(await evaluate<boolean>('!!document.querySelector("[data-testid=event-popup-later]")')))
      break;
    await click('[data-testid="event-popup-later"]');
    await delay();
  }
  if ((await popupTemplate()) !== "growth-fork")
    throw new Error("The growth fork's card did not pop up.");
  await assert(
    `document.querySelector("[data-testid=event-popup-choice][data-choice=first]").textContent.includes(${JSON.stringify(first.name)}) && document.querySelector("[data-testid=event-popup-choice][data-choice=second]").textContent.includes(${JSON.stringify(second.name)})`,
    "The fork card must name both sides.",
  );
  await screenshot("14-growth-fork-card.png");
  const beforeSide = await state();
  const levelsBefore = (await track(forkTrack)).levels;
  await click('[data-testid="event-popup-choice"][data-choice="first"]');
  const afterSide = await wait();
  if (afterSide.turn !== beforeSide.turn) throw new Error("Taking a side must not advance time.");
  await click(".game-nav [data-view=growth]");
  await delay();
  const chosen = await track(forkTrack);
  if (chosen.waiting === forkId || chosen.levels <= levelsBefore)
    throw new Error(`Taking a side must open it and free the track: ${JSON.stringify(chosen)}`);
  await click(`[data-category="${forkTrack}"]`);
  await click(`[data-node="${second.id}"]`);
  await assert(
    `document.querySelector('[data-node="${second.id}"]').classList.contains("excluded") && document.querySelector("[data-testid=growth-reason]").textContent.includes(${JSON.stringify(first.name)})`,
    "The other side must stay inspectable and closed for good.",
  );
  await screenshot("15-growth-chosen.png");
  win.setContentSize(390, 844);
  await delay();
  await assert(
    "document.documentElement.scrollWidth <= innerWidth",
    "Growth must not overflow the narrow window.",
  );
  await screenshot("16-growth-narrow.png");
  win.setContentSize(1280, 800);
  await delay();
  await click(".game-nav [data-view=world]");
  await delay();
  return {
    nodes: 60,
    dialsSetOnce: true,
    fork: forkId,
    forkReachedAfterTurns: turns,
    forkTakenOnCard: true,
    otherSideClosed: true,
    narrowOverflow: false,
  };
}
