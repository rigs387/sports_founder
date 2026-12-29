import type { GameState } from "../sim";

// Rival traditions in one campaign (GDD v1.50, build plan 2.41 step 5): recorded on
// CampaignResult.rivalTraditions and read by the runner's line.

export interface RivalTraditionTally {
  born: { home: number; legend: number; retook: number };
  lost: { collapse: number; fans: number; faded: number };
  startingLost: number;
  living: number;
}

export function rivalTraditionTally(state: GameState): RivalTraditionTally {
  const tally: RivalTraditionTally = {
    born: { home: 0, legend: 0, retook: 0 },
    lost: { collapse: 0, fans: 0, faded: 0 },
    startingLost: 0,
    living: 0,
  };
  for (const tradition of state.rivalTraditions.list) {
    if (tradition.moment !== "start") tally.born[tradition.moment] += 1;
    else if (tradition.lost) tally.startingLost += 1;
    if (tradition.lost) tally.lost[tradition.lost.reason] += 1;
    else tally.living += 1;
  }
  return tally;
}

export function rivalTraditionsLine(tallies: RivalTraditionTally[]): string {
  const mid = (read: (t: RivalTraditionTally) => number) => {
    const sorted = tallies.map(read).sort((a, b) => a - b);
    return sorted[Math.floor((sorted.length - 1) / 2)] ?? 0;
  };
  return `Rival traditions (median): born ${mid((t) => t.born.home + t.born.legend + t.born.retook)} (home championships ${mid((t) => t.born.home)}, legends ${mid((t) => t.born.legend)}, #1 taken back ${mid((t) => t.born.retook)}); lost with a league ${mid((t) => t.lost.collapse)}, with their fans ${mid((t) => t.lost.fans)}, starting ones ${mid((t) => t.startingLost)}; pushed out ${mid((t) => t.lost.faded)}; living at the end ${mid((t) => t.living)}`;
}
