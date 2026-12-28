import { join } from "node:path";
import type { BrowserWindow } from "electron";
import type { FilePrompts } from "./save-files";
import { COLLECT_NEWS } from "./smoke-news";

const KEY_LENSES = ["health", "finances", "spread", "affinity"] as const;

/**
 * The map lenses (GDD v1.48) on the late-game campaign at turn 40 (`mid-game.sfsave`), when
 * leagues lose money, the giants are still catching on and some fits are undiscovered, and at its
 * end (`late-game.sfsave`). Each lens: the key counts every country once, hovering and the country
 * card give its facts, a listed country opens under the folded key and the arrows step on, and the
 * rival rings and pennants give way. The spread lens draws routes.
 */
export async function verifyLenses(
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
  const wait = async (condition: string, ms = 30_000) => {
    const deadline = Date.now() + ms;
    while (Date.now() < deadline) {
      if (await evaluate<boolean>(condition)) return;
      // A hidden window draws its next map frame when it is captured.
      await win.webContents.capturePage();
      await delay(60);
    }
    throw new Error(`Lens smoke timed out: ${condition}`);
  };
  const MAP = `document.querySelector('[data-testid="world-map"]').dataset`;
  const CARD = `document.querySelector('[data-testid="country-card"]')?.dataset.country`;
  const checkText = (where: string, value: string) => {
    if (value.includes("{{") || /\b(lens|map|league|format)\.[a-zA-Z]/.test(value))
      throw new Error(`${where} shows a missing string: ${value.slice(0, 300)}`);
    if (/NaN|Infinity|undefined/.test(value))
      throw new Error(`${where} shows a broken number: ${value.slice(0, 300)}`);
  };
  const load = async (file: string) => {
    prompts.open = async () => join(outDir, file);
    await wait(`!document.querySelector('[data-testid="campaign-files"]').disabled`);
    await click('[data-testid="campaign-files"]');
    await wait(`document.querySelector('[data-testid="save-dialog"]').open`);
    await click('[data-testid="load-campaign"]');
    await delay();
    await evaluate(`document.querySelector('[data-testid="confirm-load"]')?.click()`);
    await delay(400);
    await wait(`document.querySelector('[data-testid="game"]')?.dataset.status === "ready"`);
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
    await click('[data-testid="map-home"]');
    await delay(300);
  };
  const show = async (id: string) => {
    await evaluate(
      `(() => { const menu = document.querySelector('[data-testid="map-lens"]'); menu.value = "${id}"; menu.dispatchEvent(new Event('change', { bubbles: true })); })()`,
    );
    await wait(`${MAP}.lens === "${id}"`);
    await delay();
  };
  const readKey = async (id: string) => {
    const key = await evaluate<{ rows: Record<string, number>; listed: string[]; text: string }>(
      `(() => {
        const key = document.querySelector('[data-testid="lens-key"][data-lens="${id}"]');
        return {
          rows: Object.fromEntries([...key.querySelectorAll('li[data-class]')].map((li) => [li.dataset.class, Number(li.dataset.count)])),
          listed: [...key.querySelectorAll('[data-testid="lens-listed"]')].map((b) => b.dataset.country),
          text: key.innerText,
        };
      })()`,
    );
    checkText(`The ${id} key`, key.text);
    const total = Object.values(key.rows).reduce((sum, count) => sum + count, 0);
    if (total !== 213) throw new Error(`The ${id} key counts ${total} countries, not 213`);
    return key;
  };
  const pointAt = async (id: string) => {
    // Its place on the map comes from selecting it once.
    await evaluate(
      `(() => {const picker=document.querySelector('[data-testid="market-picker"]');picker.value=${JSON.stringify(id)};picker.dispatchEvent(new Event('change',{bubbles:true}));})()`,
    );
    await wait(`${CARD} === ${JSON.stringify(id)}`);
    await click('[data-testid="map-home"]');
    await wait(`Number(${MAP}.zoom) === 1`);
    await delay(300);
    await win.webContents.capturePage();
    const at = await evaluate<{ x: number; y: number }>(
      `(() => {const map=document.querySelector('[data-testid="world-map"]');const box=map.getBoundingClientRect();return {x:Math.round(box.x+Number(map.dataset.selectedX)),y:Math.round(box.y+Number(map.dataset.selectedY))};})()`,
    );
    await click(".card-close");
    await delay();
    win.webContents.sendInputEvent({ type: "mouseMove", x: at.x, y: at.y });
    await wait(
      `!!document.querySelector('[data-testid="map-tooltip"] [data-testid="lens-facts"]')`,
    );
    return evaluate<string>(`document.querySelector('[data-testid="map-tooltip"]').innerText`);
  };
  const leave = async () => {
    win.webContents.sendInputEvent({ type: "mouseMove", x: 5, y: 5 });
    await delay();
  };

  const report: Record<string, unknown> = {};
  try {
    await load("mid-game.sfsave");
    // Auto-collect clears the toasts off the map.
    await evaluate(
      `(() => { const b = document.querySelector('[data-testid="auto-collect"]'); if (!b.checked) b.click(); })()`,
    );
    await delay(800);
    for (const [i, id] of KEY_LENSES.entries()) {
      await show(id);
      const key = await readKey(id);
      // The key's marks replace the rival rings and the tradition pennants on the next frame.
      await wait(`${MAP}.escalationRings === "0" && ${MAP}.traditionMarkers === "0"`, 8_000);
      const shot = `8${i}-lens-${id}`;
      await screenshot(`${shot}.png`);

      const tip = await pointAt("united-states");
      checkText(`The ${id} hover`, tip);
      if (id === "spread") {
        await wait(`Number(${MAP}.routes) > 0 && ${MAP}.routesFrom === "united-states"`);
      }
      await screenshot(`${shot}-hover.png`);
      await leave();

      const first = key.listed[0];
      if (first) {
        await click(`[data-testid="lens-listed"][data-country="${first}"]`);
        await wait(`${CARD} === "${first}"`);
        const bar = await evaluate<{ position: number; total: number; text: string }>(
          `(() => { const bar = document.querySelector('[data-testid="lens-bar"]'); return { position: Number(bar.dataset.position), total: Number(bar.dataset.total), text: bar.innerText }; })()`,
        );
        checkText(`The ${id} bar`, bar.text);
        if (bar.position !== 1) throw new Error(`The ${id} bar opens at ${bar.position}`);
        const clear = await evaluate<boolean>(
          `document.querySelector('[data-testid="lens-bar"]').getBoundingClientRect().bottom <= document.querySelector('[data-testid="country-card"]').getBoundingClientRect().top`,
        );
        if (!clear) throw new Error(`The ${id} bar overlaps the country card`);
        const facts = await evaluate<string>(
          `document.querySelector('[data-testid="country-card"] [data-testid="lens-facts"]').innerText`,
        );
        checkText(`The ${id} card`, facts);
        await delay(300);
        await screenshot(`${shot}-card.png`);
        if (bar.total > 1) {
          await click('[data-testid="lens-next"]');
          await wait(
            `document.querySelector('[data-testid="lens-bar"]').dataset.position === "2" && ${CARD} !== "${first}"`,
          );
        }
        await click(".card-close");
        await wait(`!!document.querySelector('[data-testid="lens-key"]')`);
      }
      await click('[data-testid="map-home"]');
      report[id] = { rows: key.rows, listed: key.listed, hover: tip };
    }

    // Patterns carry the colors, and a narrow window holds the key.
    await show("health");
    await click(".map-options input[type=checkbox]");
    await wait(`${MAP}.patterns === "true"`);
    await delay(300);
    await screenshot("84-lens-patterns.png");
    await click(".map-options input[type=checkbox]");
    const size = win.getContentSize();
    win.setContentSize(720, 900);
    await delay(600);
    const overflow = await evaluate<boolean>(
      `document.documentElement.scrollWidth > window.innerWidth`,
    );
    await screenshot("84b-lens-narrow.png");
    win.setContentSize(size[0] ?? 1280, size[1] ?? 800);
    await delay(400);
    if (overflow) throw new Error("A lens's key overflows a narrow window");

    // Late in a campaign: health with many leagues, and everything discovered.
    await load("late-game.sfsave");
    const late: Record<string, unknown> = {};
    for (const [i, id] of KEY_LENSES.entries()) {
      await show(id);
      late[id] = (await readKey(id)).rows;
      await screenshot(`85${"abcd"[i]}-lens-late-${id}.png`);
    }
    report.late = late;
    await show("fandom");
    if (await evaluate<boolean>(`!!document.querySelector('[data-testid="lens-key"]')`))
      throw new Error("The fandom map shows a lens key");
    return report;
  } finally {
    Object.assign(prompts, original);
  }
}
