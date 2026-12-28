import type { BrowserWindow } from "electron";

/**
 * Standings (GDD v1.35) and the eight rivals' UI (GDD v1.45 topic 9): the panel lists every
 * sport with its glyph, the chart colors the player and three rivals with end labels apart and a
 * legend that hides and shows a sport, in both layouts; the map's "#1 sport" view with its key
 * (leading sports only, most countries first) with patterns off and on, the hover naming the
 * leader; a country card with several rivals, the dominant one labeled, and "+N more".
 */
export async function verifyStandings(
  win: BrowserWindow,
  screenshot: (name: string) => Promise<void>,
) {
  const evaluate = <T>(code: string) => win.webContents.executeJavaScript(code, true) as Promise<T>;
  const delay = (ms = 200) => new Promise((resolve) => setTimeout(resolve, ms));
  const wait = async (condition: string) => {
    const deadline = Date.now() + 15_000;
    while (Date.now() < deadline) {
      if (await evaluate<boolean>(condition)) return;
      await delay(60);
    }
    throw new Error(`Standings smoke timed out: ${condition}`);
  };
  const narrow = async <T>(check: () => Promise<T>) => {
    win.setContentSize(390, 844);
    await delay(400);
    try {
      return await check();
    } finally {
      win.setContentSize(1280, 800);
      await delay(400);
    }
  };
  const overflowing = () => evaluate<boolean>("document.documentElement.scrollWidth > innerWidth");
  const pick = (id: string) =>
    evaluate(
      `(() => {const picker=document.querySelector('[data-testid="market-picker"]');picker.value=${JSON.stringify(id)};picker.dispatchEvent(new Event('change',{bubbles:true}));})()`,
    );
  await evaluate(`document.querySelector('.game-nav [data-view=world]')?.click()`);
  // Pop-up decisions wait for later, so nothing covers the map.
  for (let i = 0; i < 12; i++) {
    const later = await evaluate<boolean>(
      `(() => { const b=document.querySelector('[data-testid="event-popup-later"]'); b?.click(); return !!b; })()`,
    );
    if (!later) break;
    await delay();
  }
  await evaluate(`document.querySelector('.card-close')?.click()`);

  // The panel: every sport with its glyph, four colored lines, labels that never overlap.
  await evaluate(`document.querySelector('[data-testid="open-standings"]').click()`);
  await wait(`document.querySelector('[data-testid="standings"]').open`);
  const rows = await evaluate<number>(
    `document.querySelectorAll('[data-testid="standings"] tbody tr').length`,
  );
  // The player's sport and the eight rivals (GDD v1.45).
  if (rows !== 9) throw new Error(`Standings should list nine sports, not ${rows}`);
  const chips = await evaluate<number>(
    `document.querySelectorAll('[data-testid="standings"] tbody .sport-chip').length`,
  );
  if (chips !== 9) throw new Error(`Every standings row needs its glyph, ${chips} of 9 have one`);
  const text = await evaluate<string>(
    `document.querySelector('[data-testid="standings"]').textContent`,
  );
  if (text.includes("{{")) throw new Error("Standings show a raw template");
  await wait(`!!document.querySelector('[data-testid="standings-chart"] polyline')`);
  const chart = await evaluate<{ colored: number; lines: number; overlaps: string[] }>(`(() => {
    const svg = document.querySelector('[data-testid="standings-chart"]');
    const boxes = [...svg.querySelectorAll('.standings-label')].map((label) => ({ name: label.textContent, box: label.getBBox() }));
    const overlaps = [];
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i].box, b = boxes[j].box;
        if (a.x < b.x + b.width && b.x < a.x + a.width && a.y + 0.5 < b.y + b.height && b.y + 0.5 < a.y + a.height)
          overlaps.push(boxes[i].name + " / " + boxes[j].name);
      }
    return { colored: svg.querySelectorAll('g[data-colored="true"]').length, lines: Number(svg.dataset.lines), overlaps };
  })()`);
  if (chart.colored !== 4)
    throw new Error(`The chart should color four sports, not ${chart.colored}`);
  if (chart.overlaps.length > 0)
    throw new Error(`Standings end labels overlap: ${chart.overlaps.join(", ")}`);
  await screenshot("59-standings.png");
  // A legend click hides a grey sport and a second shows it again.
  const toggled = await evaluate<string>(`(() => {
    const grey = document.querySelector('[data-testid="standings-chart"] g[data-colored="false"]');
    document.querySelector('[data-testid="standings-chart-toggle"][data-sport="' + grey.dataset.sport + '"]').click();
    return grey.dataset.sport;
  })()`);
  await wait(
    `Number(document.querySelector('[data-testid="standings-chart"]').dataset.lines) === ${chart.lines - 1}`,
  );
  await screenshot("59b-standings-toggled.png");
  await evaluate(
    `document.querySelector('[data-testid="standings-chart-toggle"][data-sport="${toggled}"]').click()`,
  );
  await wait(
    `Number(document.querySelector('[data-testid="standings-chart"]').dataset.lines) === ${chart.lines}`,
  );
  const standingsOverflow = await narrow(async () => {
    const overflow = await overflowing();
    await screenshot("59c-standings-narrow.png");
    await evaluate(
      `document.querySelector('[data-testid="standings-chart"]').scrollIntoView({ block: "center" })`,
    );
    await delay();
    await screenshot("59d-standings-narrow-chart.png");
    return overflow;
  });
  if (standingsOverflow) throw new Error("Standings overflow a narrow window");
  await evaluate(`document.querySelector('[data-testid="standings"] header button').click()`);
  await wait(`!document.querySelector('[data-testid="standings"]').open`);

  // The "#1 sport" view: its key lists the leading sports, most countries first, every one with
  // a color of its own.
  const showLens = async (id: string) => {
    await evaluate(
      `(() => { const menu = document.querySelector('[data-testid="map-lens"]'); menu.value = "${id}"; menu.dispatchEvent(new Event('change', { bubbles: true })); })()`,
    );
    await wait(`document.querySelector('[data-testid="world-map"]').dataset.lens === "${id}"`);
  };
  await showLens("topSport");
  // The whole world, so the US and Canada show side by side.
  await evaluate(`document.querySelector('[data-testid="map-home"]').click()`);
  await wait(`Number(document.querySelector('[data-testid="world-map"]').dataset.zoom) === 1`);
  await delay(500);
  const legend = await evaluate<{ rows: { sport: string; count: number; color: string }[] }>(`({
    rows: [...document.querySelectorAll('[data-testid="top-sport-legend"] li')].map((li) => ({
      sport: li.dataset.sport,
      count: Number(li.dataset.count),
      color: getComputedStyle(document.documentElement).getPropertyValue('--sport-' + li.dataset.sport).trim(),
    })),
  })`);
  if (legend.rows.length === 0) throw new Error("The #1 sport key lists no sport");
  for (const [i, row] of legend.rows.entries()) {
    if (row.count < 1) throw new Error(`The #1 sport key lists ${row.sport}, leading nowhere`);
    if (!row.color) throw new Error(`${row.sport} has no color of its own`);
    if (i > 0 && row.count > (legend.rows[i - 1]?.count ?? 0))
      throw new Error("The #1 sport key is not in order of countries led");
  }
  // The map draws on its next frame, which a hidden window may hold back a while.
  const glyphCount = `Number(document.querySelector('[data-testid="world-map"]').dataset.glyphs)`;
  try {
    await wait(`${glyphCount} > 0`);
  } catch {
    const dataset = await evaluate<string>(
      `JSON.stringify(document.querySelector('[data-testid="world-map"]').dataset)`,
    );
    throw new Error(`The #1 sport view draws no glyphs: ${dataset}`);
  }
  const glyphs = await evaluate<number>(glyphCount);
  await screenshot("60-map-top-sport.png");
  await evaluate(`document.querySelector('.map-options input[type=checkbox]').click()`);
  await wait(`Number(document.querySelector('[data-testid="world-map"]').dataset.hatched) > 0`);
  const hatched = await evaluate<number>(
    `Number(document.querySelector('[data-testid="world-map"]').dataset.hatched)`,
  );
  await delay(300);
  await screenshot("60b-map-top-sport-patterns.png");
  await evaluate(`document.querySelector('.map-options input[type=checkbox]').click()`);
  await wait(`document.querySelector('[data-testid="world-map"]').dataset.hatched === "0"`);
  const rings = await evaluate<{ rings: number; counts: number }>(`(() => {
    const map = document.querySelector('[data-testid="world-map"]');
    return { rings: Number(map.dataset.escalationRings), counts: Number(map.dataset.escalationCounts) };
  })()`);

  // A card with several rivals: the top three, the dominant one labeled, then "+N more".
  await pick("united-states");
  await wait(
    `document.querySelector('[data-testid="country-card"]')?.dataset.country === "united-states"`,
  );
  await delay(400);
  const card = await evaluate<{
    count: number;
    shown: number;
    dominant: number;
    more: boolean;
  }>(`(() => {
    const section = document.querySelector('[data-testid="country-rivals"]');
    section.scrollIntoView({ block: "center" });
    return {
      count: Number(section.dataset.count),
      shown: section.querySelectorAll('li').length,
      dominant: section.querySelectorAll('[data-testid="dominant-rival"]').length,
      more: !!section.querySelector('[data-testid="more-rivals"]'),
    };
  })()`);
  if (card.count < 4 || card.shown !== 3 || !card.more)
    throw new Error(
      `The US card should show three of its rivals and "+N more": ${JSON.stringify(card)}`,
    );
  if (card.dominant !== 1) throw new Error(`The US card labels ${card.dominant} dominant rivals`);
  await delay();
  await screenshot("61-country-rivals.png");
  await evaluate(`document.querySelector('[data-testid="more-rivals"]').click()`);
  await wait(
    `document.querySelectorAll('[data-testid="country-rivals"] li').length === ${card.count}`,
  );
  await evaluate(
    `document.querySelector('[data-testid="more-rivals"]').scrollIntoView({ block: "center" })`,
  );
  await delay();
  await screenshot("61b-country-rivals-more.png");
  const cardOverflow = await narrow(async () => {
    await evaluate(
      `document.querySelector('[data-testid="country-rivals"]').scrollIntoView({ block: "start" })`,
    );
    await delay();
    const overflow = await overflowing();
    await screenshot("61c-country-rivals-narrow.png");
    return overflow;
  });
  if (cardOverflow) throw new Error("The country card's rivals overflow a narrow window");

  // Hovering a country names its leader.
  const at = await evaluate<{ x: number; y: number }>(
    `(() => {const map=document.querySelector('[data-testid="world-map"]');const box=map.getBoundingClientRect();return {x:Math.round(box.x+Number(map.dataset.selectedX)),y:Math.round(box.y+Number(map.dataset.selectedY))};})()`,
  );
  await evaluate(`document.querySelector('.card-close')?.click()`);
  await delay();
  win.webContents.sendInputEvent({ type: "mouseMove", x: at.x, y: at.y });
  await wait(`!!document.querySelector('[data-testid="map-tooltip-leader"]')`);
  const leader = await evaluate<string>(
    `document.querySelector('[data-testid="map-tooltip-leader"]').dataset.sport`,
  );
  if (!leader) throw new Error("Hovering the US names no leading sport");
  await screenshot("60c-map-top-sport-hover.png");
  win.webContents.sendInputEvent({ type: "mouseMove", x: 5, y: 5 });
  await delay();
  await showLens("fandom");
  return {
    rows,
    chart,
    toggled,
    legend: legend.rows.map((row) => `${row.sport} ${row.count}`),
    glyphs,
    hatched,
    rings,
    usRivals: card.count,
    usLeader: leader,
  };
}
