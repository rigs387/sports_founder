import { asksNow, decisionTabs, withoutChoice } from "../renderer/src/decisions/decisions";
import { asStories, bigMoments, newsSize } from "../renderer/src/news/news";
import {
  type Action,
  applyAction,
  asksSomething,
  checkAction,
  eventBlocker,
  eventSnapshots,
  type GameState,
  type World,
} from "../sim";

// What opens over the map after each End Turn (GDD v1.51, build plan 2.42 step 5): recorded on
// CampaignResult.windows and read by the runner's line. It asks the screen's own pure functions, so
// the count cannot drift from what the player gets. It plays the opening as the app does (small
// rewards bank, the news page, Continue, then the decisions) on a copy; the campaign never sees it.

export interface WindowTally {
  turns: number;
  newsPages: number;
  /** Full front pages among them, and one-story cards beside the map (GDD v1.55), which are no window. */
  frontPages: number;
  newsCards: number;
  decisionWindows: number;
  /** Turns with no window, and the most one turn opened. */
  quietTurns: number;
  mostWindows: number;
  /** Stories the pages told, and the most on one. */
  stories: number;
  mostStories: number;
  /** Decisions asked and the tabs they took, the most tabs in one window, and those with no choice. */
  decisions: number;
  tabs: number;
  mostTabs: number;
  withoutChoice: number;
  /** Windows the same turns opened before v1.51: one a big story and one a decision. */
  oneEach: number;
  /** Marks on the map, those over the limit, the turns with none and the turns at the limit. */
  marks: number;
  hiddenMarks: number;
  unmarkedTurns: number;
  fullTurns: number;
  /**
   * The first years (GDD v1.54): turns read, those that ask something new, and those with neither a
   * decision nor big news outside the offseason, whose league business is not counted as a decision.
   */
  early: { turns: number; decisions: number; nothing: number };
}

export const newWindowTally = (): WindowTally => ({
  turns: 0,
  newsPages: 0,
  frontPages: 0,
  newsCards: 0,
  decisionWindows: 0,
  quietTurns: 0,
  mostWindows: 0,
  stories: 0,
  mostStories: 0,
  decisions: 0,
  tabs: 0,
  mostTabs: 0,
  withoutChoice: 0,
  oneEach: 0,
  marks: 0,
  hiddenMarks: 0,
  unmarkedTurns: 0,
  fullTurns: 0,
  early: { turns: 0, decisions: 0, nothing: 0 },
});

/** Adds the turn that just ended. A campaign that is over opens no windows. */
export function recordWindows(tally: WindowTally, ended: GameState, world: World): void {
  if (ended.outcome) return;
  const bank = (state: GameState, action: Action) =>
    checkAction(state, world, action) === null ? applyAction(state, world, action) : state;
  const arrived = bank(ended, { type: "collectMinorMoments" });
  const shown = eventSnapshots(arrived, world);
  const cards = bigMoments(shown);
  const size = newsSize(shown);
  const page = size === "front" || size === "page";
  // Cards of one kind are one story (GDD v1.52).
  const stories = asStories(cards).length;
  const read = bank(arrived, { type: "collectMoments" });
  const events = eventSnapshots(read, world);
  const tabs = decisionTabs({ events, eventHistory: read.events.history, turn: read.turn }, []);
  const asks = asksNow(events, []);
  const decisions = tabs.reduce((sum, tab) => sum + tab.open.length, 0);
  const noChoice = withoutChoice(events).length;
  const windows = (page ? 1 : 0) + (asks ? 1 : 0);
  const recap = ended.recap.last;
  const marks = recap?.marks.length ?? 0;

  if (tally.turns < world.config.balanceTargets.earlyTurns.turns) {
    const asked = asksSomething(
      read,
      world,
      (id, choice) => eventBlocker(read, world, id, choice) !== null,
    );
    tally.early.turns += 1;
    tally.early.decisions += asked ? 1 : 0;
    // The offseason has the year's league business to do instead (GDD v1.54).
    tally.early.nothing += !asked && stories === 0 && !read.flagship.offseason ? 1 : 0;
  }
  tally.turns += 1;
  tally.newsPages += page ? 1 : 0;
  tally.frontPages += size === "front" ? 1 : 0;
  tally.newsCards += size === "card" ? 1 : 0;
  tally.decisionWindows += asks ? 1 : 0;
  tally.quietTurns += windows === 0 ? 1 : 0;
  tally.mostWindows = Math.max(tally.mostWindows, windows);
  tally.stories += stories;
  tally.mostStories = Math.max(tally.mostStories, stories);
  tally.decisions += decisions;
  tally.tabs += asks ? tabs.length : 0;
  tally.mostTabs = Math.max(tally.mostTabs, asks ? tabs.length : 0);
  tally.withoutChoice += noChoice;
  tally.oneEach += cards.length + decisions + noChoice;
  tally.marks += marks;
  tally.hiddenMarks += recap?.hidden ?? 0;
  tally.unmarkedTurns += marks === 0 ? 1 : 0;
  tally.fullTurns += marks >= world.config.recap.maxMarks ? 1 : 0;
}

/** The first years against their target (GDD v1.54), over the campaigns that lasted them. */
export function earlyLine(tallies: readonly WindowTally[], world: World): string {
  const target = world.config.balanceTargets.earlyTurns;
  const full = tallies.map((t) => t.early).filter((early) => early.turns >= target.turns);
  if (full.length === 0) return `First ${target.turns} turns: no campaign played them all`;
  const mean = (read: (early: WindowTally["early"]) => number) =>
    (full.reduce((sum, early) => sum + read(early), 0) / full.length).toFixed(1);
  const met = full.filter(
    (early) => early.decisions >= target.decisions && early.nothing <= target.nothing,
  ).length;
  return `First ${target.turns} turns: ${mean((e) => e.decisions)} ask something new (target ${target.decisions}, fewest ${Math.min(...full.map((e) => e.decisions))}), ${mean((e) => e.nothing)} outside the offseason with neither a decision nor big news (at most ${target.nothing}, most ${Math.max(...full.map((e) => e.nothing))}); met by ${met} of ${full.length} campaigns`;
}

/** Lines over every campaign: the windows, the news by size and the marks. */
export function windowsLines(tallies: readonly WindowTally[], world: World): string[] {
  const { min, max } = world.config.balanceTargets.frontPageShare;
  const sum = (read: (t: WindowTally) => number) => tallies.reduce((n, t) => n + read(t), 0);
  const most = (read: (t: WindowTally) => number) => Math.max(0, ...tallies.map(read));
  const turns = Math.max(
    1,
    sum((t) => t.turns),
  );
  const each = (n: number) => (n / turns).toFixed(2);
  const share = (n: number) => `${Math.round((100 * n) / turns)}%`;
  const news = sum((t) => t.newsPages);
  const asks = sum((t) => t.decisionWindows);
  const oneEach = sum((t) => t.oneEach);
  return [
    `Windows: ${news + asks} in ${sum((t) => t.turns)} turns (${each(news + asks)} a turn, most ${most((t) => t.mostWindows)}; one a card would be ${oneEach}, ${each(oneEach)} a turn): news pages ${news} (${sum((t) => t.stories)} stories, most ${most((t) => t.mostStories)} on one), decision windows ${asks} (${sum((t) => t.decisions)} decisions on ${sum((t) => t.tabs)} tabs, most ${most((t) => t.mostTabs)} in one); decisions with nothing to choose ${sum((t) => t.withoutChoice)}; no window on ${share(sum((t) => t.quietTurns))} of turns`,
    `News: front pages on ${share(sum((t) => t.frontPages))} of turns (target ${Math.round(100 * min)}–${Math.round(100 * max)}%), other pages on ${share(news - sum((t) => t.frontPages))}, a card beside the map on ${share(sum((t) => t.newsCards))}`,
    `Marks: ${each(sum((t) => t.marks))} a turn; none on ${share(sum((t) => t.unmarkedTurns))} of turns, the limit reached on ${share(sum((t) => t.fullTurns))} (${sum((t) => t.hiddenMarks)} marks not shown)`,
  ];
}
