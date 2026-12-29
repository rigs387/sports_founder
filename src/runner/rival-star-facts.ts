import { type GameState, isLegend, type World } from "../sim";

// Rival stars in one campaign (GDD v1.50, build plan 2.41 step 4): recorded on
// CampaignResult.rivalStars and read by the runner's line.

export interface RivalStarTally {
  stars: number;
  mvps: number;
  breakthroughs: number;
  retired: number;
  legends: number;
  /** Reversals that named a star. */
  named: number;
  careerYears: number;
}

export function rivalStarTally(state: GameState, world: World): RivalStarTally {
  const { active, past, championships } = state.rivalStars;
  const all = [...active, ...past];
  const careers = past.reduce((sum, s) => sum + (s.leftYear ?? s.sinceYear) - s.sinceYear, 0);
  return {
    stars: all.length,
    mvps: championships.length,
    breakthroughs: championships.filter((edition) => edition.breakthrough).length,
    retired: past.length,
    legends: past.filter((star) => isLegend(star, world)).length,
    named: all.reduce((sum, star) => sum + star.reversalIds.length, 0),
    careerYears: past.length === 0 ? 0 : careers / past.length,
  };
}

export function rivalStarsLine(tallies: RivalStarTally[]): string {
  const mid = (read: (t: RivalStarTally) => number) => {
    const sorted = tallies.map(read).sort((a, b) => a - b);
    return sorted[Math.floor((sorted.length - 1) / 2)] ?? 0;
  };
  return `Rival stars (median): ${mid((t) => t.stars)} stars, careers of ${mid((t) => t.careerYears).toFixed(1)} years; ${mid((t) => t.mvps)} championship MVPs, ${mid((t) => t.breakthroughs)} of them breakthroughs; ${mid((t) => t.legends)} legends of ${mid((t) => t.retired)} retired; ${mid((t) => t.named)} named by a reversal`;
}
