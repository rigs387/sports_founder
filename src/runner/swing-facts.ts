import { fandomScore, type GameState, type World } from "../sim";

// Rivals' booms and slumps in one campaign (GDD v1.57, build plan 2.49): recorded on
// CampaignResult.swings, read by the runner's Swings line and the drift check.

export interface SwingTally {
  booms: number;
  slumps: number;
  causes: string[];
  sports: string[];
  /** How far each finished one moved its sport's world fans by the end (0.1 = +10%). */
  ends: number[];
  /** Slumps that are over, and those of them the player went after. */
  slumpsOver: number;
  chased: number;
  /** Each five-year span's biggest move of a rival's world Fandom Score, up or down. */
  spans: number[];
}

const SPAN_YEARS = 5;

export function swingTally(state: GameState, world: World): SwingTally {
  const told = state.landmarks.flatMap((l) => (l.kind === "swing" ? [l.facts] : []));
  const starts = told.filter((s) => s.chapter === "start");
  const over = told.filter((s) => s.chapter === "over");
  const rivals = state.sports.flatMap((sport, i) => (sport.kind === "rival" ? [i] : []));
  const width = state.sports.length * 2;
  const { casualWeight } = world.config.fandomScore;
  const score = (fans: readonly number[], s: number) => {
    let casual = 0;
    let hardcore = 0;
    for (let c = 0; c < state.countries.length; c += 1) {
      casual += fans[c * width + s * 2] ?? 0;
      hardcore += fans[c * width + s * 2 + 1] ?? 0;
    }
    return fandomScore(casual, hardcore, casualWeight);
  };
  const scores = state.yearly.map((year) => rivals.map((s) => score(year.fans, s)));
  const spans: number[] = [];
  for (let i = SPAN_YEARS; i < scores.length; i += SPAN_YEARS)
    spans.push(
      Math.max(
        ...rivals.map((_, r) =>
          Math.abs((scores[i]?.[r] ?? 0) / Math.max(1, scores[i - SPAN_YEARS]?.[r] ?? 1) - 1),
        ),
      ),
    );
  return {
    booms: starts.filter((s) => s.boom).length,
    slumps: starts.filter((s) => !s.boom).length,
    causes: starts.map((s) => s.causeId),
    sports: starts.map((s) => s.sportId),
    ends: over.map((s) => s.change),
    slumpsOver: over.filter((s) => !s.boom).length,
    chased: over.filter((s) => s.chasedIn !== null).length,
    spans,
  };
}

/** The share of five-year spans in which some rival moved at least `by`. */
export function spanShare(tallies: readonly SwingTally[], by: number): number {
  const spans = tallies.flatMap((t) => t.spans);
  return spans.length === 0 ? 0 : spans.filter((move) => move >= by).length / spans.length;
}

const counted = (ids: readonly string[]) => {
  const counts = new Map<string, number>();
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .map(([id, n]) => `${id} ${n}`)
    .join(", ");
};

export function swingsLine(tallies: readonly SwingTally[]): string {
  const sum = (read: (t: SwingTally) => number) => tallies.reduce((n, t) => n + read(t), 0);
  const pct = (share: number) => `${Math.round(share * 100)}%`;
  return `Booms and slumps: ${sum((t) => t.booms)} and ${sum((t) => t.slumps)} in ${tallies.length} campaign(s); some rival moved 10% in ${pct(spanShare(tallies, 0.1))} of five-year spans, 20% in ${pct(spanShare(tallies, 0.2))}; the player went after ${sum((t) => t.chased)} of ${sum((t) => t.slumpsOver)} slumps; causes ${counted(tallies.flatMap((t) => t.causes)) || "none"}; sports ${counted(tallies.flatMap((t) => t.sports)) || "none"}`;
}
