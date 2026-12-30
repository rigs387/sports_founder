/**
 * The news page cannot be skipped (GDD v1.26, v1.51): Next Turn waits until it is read. Smoke steps
 * run this before ending a turn. It continues past a waiting page (Next Turn leads back to the map
 * from other screens) and returns to the screen the step was on. Resolves to the pages read.
 */
export const COLLECT_NEWS = `(async () => {
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const view = document.querySelector('.game-nav [aria-current="page"]')?.dataset.view ?? "world";
  let collected = 0;
  for (let tries = 0; tries < 200; tries += 1) {
    const game = document.querySelector('[data-testid="game"]');
    const next = document.querySelector('[data-testid="end-turn"]');
    if (!next || next.dataset.news === "0") break;
    if (game.dataset.status !== "ready") { await sleep(40); continue; }
    const collect = document.querySelector('[data-testid="news-continue"]');
    if (collect) { collect.click(); collected += 1; } else next.click();
    await sleep(60);
  }
  if (view !== "world" && document.querySelector('.game-nav [aria-current="page"]')?.dataset.view !== view)
    document.querySelector('.game-nav [data-view="' + view + '"]')?.click();
  await sleep(60);
  return collected;
})()`;

/** Opens the unanswered tab of a card in the decision window (GDD v1.51); false if it has none. */
export const showDecision = (template: string) => `(() => {
  const tab = document.querySelector('[data-testid="decision-tab"][data-answered="false"][data-event-template="${template}"]');
  tab?.click();
  return !!tab;
})()`;
