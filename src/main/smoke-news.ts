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
    // A World Championship under way is played to its result (GDD v1.58); its news follows.
    const cup = ["tournament-done", "tournament-end", "tournament-final", "tournament-next", "tournament-result"]
      .map((id) => document.querySelector('[data-testid="' + id + '"]')).find((button) => button && !button.disabled);
    if (cup && game.dataset.status === "ready") { cup.click(); await sleep(60); continue; }
    if (!next || (next.dataset.news === "0" && next.dataset.cup !== "true")) break;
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

/**
 * Next Turn also waits until every decision is answered (GDD v1.52): this gives each its free choice in
 * the decision window, as a player who does nothing would, and returns to the screen the step was on.
 */
export const DO_NOTHING = `(async () => {
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const view = document.querySelector('.game-nav [aria-current="page"]')?.dataset.view ?? "world";
  for (let tries = 0; tries < 300; tries += 1) {
    const game = document.querySelector('[data-testid="game"]');
    const next = document.querySelector('[data-testid="end-turn"]');
    if (!next || next.dataset.decisions === "0") break;
    if (game.dataset.status !== "ready") { await sleep(40); continue; }
    const popup = view === "world" || document.querySelector('.game-nav [data-view="world"][aria-current="page"]')
      ? document.querySelector('[data-testid="event-popup"]') : null;
    if (!popup) next.click();
    else (popup.querySelector('[data-testid="stars-confirm"]') ?? popup.querySelector('[data-default="true"]')
      ?? popup.querySelector('[data-testid="decision-tab"][data-answered="false"]'))?.click();
    await sleep(60);
  }
  if (view !== "world" && document.querySelector('.game-nav [aria-current="page"]')?.dataset.view !== view)
    document.querySelector('.game-nav [data-view="' + view + '"]')?.click();
  await sleep(60);
})()`;

/** Reads the news and answers every decision, so Next Turn can be pressed. */
export const CLEAR_TURN = `(async () => { await ${COLLECT_NEWS}; await ${DO_NOTHING}; })()`;

/** Opens the unanswered tab of a card in the decision window (GDD v1.51); false if it has none. */
export const showDecision = (template: string) => `(() => {
  const tab = document.querySelector('[data-testid="decision-tab"][data-answered="false"][data-event-template="${template}"]');
  tab?.click();
  return !!tab;
})()`;
