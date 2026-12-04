import type { BrowserWindow } from "electron";
import { COLLECT_NEWS } from "./smoke-news";

/**
 * Flagship stars as cards (GDD v1.16): plays turns until a star card arrives (usually the
 * breakout moment, a backable one if it comes within 40 turns: GDD v1.35), then opens it on the
 * story board and checks it names a real player and club
 * from the record.
 */
export async function verifyStarCards(
  win: BrowserWindow,
  screenshot: (name: string) => Promise<void>,
) {
  const evaluate = <T>(code: string) => win.webContents.executeJavaScript(code, true) as Promise<T>;
  const click = (selector: string) =>
    evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const wait = async (condition: string) => {
    const deadline = Date.now() + 20_000;
    while (Date.now() < deadline) {
      if (await evaluate<boolean>(condition)) return;
      await new Promise((resolve) => setTimeout(resolve, 60));
    }
    throw new Error(`Star card smoke timed out: ${condition}`);
  };
  const turn = () =>
    evaluate<number>(`Number(document.querySelector('[data-testid="game"]').dataset.turn)`);
  const readyAt = (expected: number) =>
    wait(
      `(() => { const g=document.querySelector('[data-testid="game"]'); return g.dataset.status === 'ready' && Number(g.dataset.turn) === ${expected}; })()`,
    );
  const starTickets = `document.querySelectorAll('.event-ticket[data-event-template^="star-"]')`;

  for (let played = 0; played < 80; played += 1) {
    await click('[data-testid="events-open"]');
    await wait(`document.querySelector('[data-testid="event-board"]').open`);
    const found = await evaluate<string[]>(
      `[...${starTickets}].filter((t) => t.dataset.eventKind !== 'history').map((t) => t.dataset.eventTemplate)`,
    );
    // A backable breakout (GDD v1.35) if one comes within 20 turns, else any star card.
    const id = found.includes("star-backable")
      ? "star-backable"
      : played >= 40
        ? found[0]
        : undefined;
    if (id) {
      await click(`.event-ticket[data-event-template="${id}"]`);
      await wait(`!!document.querySelector('[data-testid="event-story"] h3')`);
      const card = await evaluate<{ title: string; body: string }>(`(() => {
        const story = document.querySelector('[data-testid="event-story"]');
        return {
          title: story.querySelector('h3').textContent,
          body: story.querySelector('.event-story-card p').textContent,
        };
      })()`);
      // A missing name would leave an empty slot ("scored 3 times in 14 matches for  in ...").
      if (!card.title || !card.body || card.body.includes("{{") || card.body.includes("  "))
        throw new Error(`The star card is missing its text: ${JSON.stringify(card)}`);
      if (id === "star-backable" && !/backing slots free/.test(card.body))
        throw new Error(`The backable breakout must name the free slots: ${card.body}`);
      // "How much?" (GDD v1.44): backing at three spend levels side by side, in dollars.
      const levels =
        id === "star-backable"
          ? await evaluate<string[]>(
              `[...document.querySelectorAll('[data-testid="event-board"] [data-testid="spend-level"]')].map((b) => b.dataset.spend + ": " + b.textContent)`,
            )
          : [];
      if (
        id === "star-backable" &&
        (levels.length !== 3 || levels.some((l) => !l.includes("$") || l.includes("{{")))
      )
        throw new Error(`The backable star must offer three spend levels in dollars: ${levels}`);
      await screenshot("35-star-card.png");
      await click('[data-testid="events-close"]');
      return { card: id, ...card, levels, turnsPlayed: played };
    }
    await click('[data-testid="events-close"]');
    const next = (await turn()) + 1;
    await win.webContents.executeJavaScript(COLLECT_NEWS, true);
    await click('[data-testid="end-turn"]');
    // Auto-collect may be collecting minor moments when Next Turn is clicked (status "acting"),
    // and the click is then ignored: click again once the game is ready on the same turn.
    const deadline = Date.now() + 20_000;
    while (Date.now() < deadline) {
      const now = await evaluate<{ status: string; turn: number }>(
        `(() => { const g=document.querySelector('[data-testid="game"]'); return { status: g.dataset.status, turn: Number(g.dataset.turn) }; })()`,
      );
      if (now.status === "ready" && now.turn >= next) break;
      if (now.status === "ready") {
        await new Promise((resolve) => setTimeout(resolve, 300));
        await win.webContents.executeJavaScript(COLLECT_NEWS, true);
        await evaluate(
          `(() => { const g=document.querySelector('[data-testid="game"]'); const b=document.querySelector('[data-testid="end-turn"]'); if (g.dataset.status==='ready' && Number(g.dataset.turn) < ${next} && !b.disabled) b.click(); })()`,
        );
      }
      await new Promise((resolve) => setTimeout(resolve, 60));
    }
    await readyAt(next);
  }
  throw new Error("No star card arrived within 80 turns");
}
