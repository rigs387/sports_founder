import { defaultGenome, type World } from "../sim";
import type { CampaignPlan } from "./campaign";
import type { DriftFacts } from "./drift-facts";
import type { Play, PlayedSummary } from "./pool";
import type { RivalLeagueTally } from "./rival-league-facts";
import { type SwingTally, spanShare } from "./swing-facts";

// The drift check (GDD v1.47 topic 3 decision 6, build plan 2.38 step 2): the `none` bot plays with
// no player at all (CampaignPlan.noPlayer: an inert player still spreads from its founding fans)
// and the world must stay inside the bands in
// `balanceTargets.drift` before any balance run counts. Each sport's world fans are judged against
// where the trends project them (GDD v1.47 topic 3.4).

export interface DriftSettings {
  /** Any market: with no player it makes no difference. */
  anchor: string;
  seeds: number[];
  turns: number;
}

export interface DriftSportResult {
  sportId: string;
  start: number;
  /** The trends' projection at the last mark, which the end is judged against. */
  projected: number;
  /** The projection at each mark ÷ the start. */
  projectedRatio: number[];
  /** Per mark, the median across campaigns of fans ÷ the start. */
  medianRatio: number[];
  /** The campaign whose end is furthest from the projection, as a ratio to it. */
  worstEndRatio: number;
  passed: boolean;
}

export interface DriftReport {
  settings: DriftSettings;
  campaigns: number;
  years: number[];
  tolerance: number;
  sports: DriftSportResult[];
  leaderChangeShare: { worst: number; limit: number; countries: string[]; passed: boolean };
  ceiling: { worst: DriftFacts["peakCulture"]; limit: number; passed: boolean };
  eliminated: string[];
  /** Median per campaign: rival-against-rival escalations and countermoves by kind. */
  contest: { escalations: number; countermoves: Record<string, number> };
  /** What the trends alone do to rivals' leagues (GDD v1.50): reported, not judged. */
  rivalLeagues: RivalLeagueTally[];
  /** The same seeds with booms and slumps on (GDD v1.57), held to their own target. */
  swings: {
    moved: number;
    movedFar: number;
    band: { min: number; max: number };
    leaderChanges: number;
    eliminated: string[];
    tallies: SwingTally[];
    passed: boolean;
  };
  passed: boolean;
}

/** Each seed twice: with no boom or slump, then with them. */
export function driftPlans(world: World, settings: DriftSettings): CampaignPlan[] {
  return [true, false].flatMap((noSwings) => plansFor(world, settings, noSwings));
}

function plansFor(world: World, settings: DriftSettings, noSwings: boolean): CampaignPlan[] {
  return settings.seeds.map(
    (seed): CampaignPlan => ({
      seed,
      anchorCountryId: settings.anchor,
      genome: defaultGenome(world),
      genomeLabel: "default",
      bot: "none",
      turns: settings.turns,
      noPlayer: true,
      noSwings,
    }),
  );
}

export function runDrift(
  world: World,
  settings: DriftSettings,
  play: Play,
  onCampaign?: (played: PlayedSummary) => void,
): DriftReport {
  const bands = world.config.balanceTargets.drift;
  const rivalLeagues: RivalLeagueTally[] = [];
  const swung = plansFor(world, settings, false).map((plan) => {
    const played = play(plan);
    onCampaign?.(played);
    return played.result;
  });
  const facts = plansFor(world, settings, true).map((plan) => {
    const played = play(plan);
    onCampaign?.(played);
    rivalLeagues.push(played.result.rivalLeagues);
    const found = played.result.drift;
    if (!found) throw new Error("a none campaign recorded no drift facts");
    return found;
  });
  const years = facts.reduce<number[]>(
    (a, f) => (f.years.length < a.length || a.length === 0 ? f.years : a),
    [],
  );
  const median = (values: number[]) => {
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2
      ? (sorted[mid] ?? 0)
      : ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
  };
  const sportIds = Object.keys(facts[0]?.fans ?? {});
  const sports = sportIds.map((sportId): DriftSportResult => {
    const start = facts[0]?.fans[sportId]?.[0] ?? 0;
    const projectedAt = facts[0]?.projected[sportId] ?? [];
    const projected = projectedAt[years.length - 1] ?? start;
    const ends = facts.map((f) => (f.fans[sportId]?.[years.length - 1] ?? 0) / (projected || 1));
    const worstEndRatio = ends.reduce((w, r) => (Math.abs(r - 1) > Math.abs(w - 1) ? r : w), 1);
    return {
      sportId,
      start,
      projected,
      medianRatio: years.map((_, m) =>
        median(facts.map((f) => (f.fans[sportId]?.[m] ?? 0) / (start || 1))),
      ),
      projectedRatio: years.map((_, m) => (projectedAt[m] ?? start) / (start || 1)),
      worstEndRatio,
      passed: Math.abs(worstEndRatio - 1) <= bands.worldTolerance,
    };
  });
  const worstLeader = facts.reduce(
    (w, f) =>
      f.leaderChanges.length / (f.ledCountries || 1) > w.share
        ? { share: f.leaderChanges.length / (f.ledCountries || 1), countries: f.leaderChanges }
        : w,
    { share: 0, countries: [] as string[] },
  );
  const worstCulture = facts.reduce(
    (w, f) => (f.peakCulture.share > w.share ? f.peakCulture : w),
    facts[0]?.peakCulture ?? { countryId: "", share: 0, year: 0 },
  );
  const limit = world.config.worldChecks.maxSportCulture;
  const eliminated = [...new Set(facts.flatMap((f) => f.eliminated))];
  const leaderChangeShare = {
    worst: worstLeader.share,
    limit: bands.maxLeaderChangeShare,
    countries: worstLeader.countries,
    passed: worstLeader.share <= bands.maxLeaderChangeShare,
  };
  const ceiling = { worst: worstCulture, limit, passed: worstCulture.share <= limit };
  const kinds = [...new Set(facts.flatMap((f) => Object.keys(f.contest.countermoves)))].sort();
  const contest = {
    escalations: median(facts.map((f) => f.contest.escalations)),
    countermoves: Object.fromEntries(
      kinds.map((kind) => [kind, median(facts.map((f) => f.contest.countermoves[kind] ?? 0))]),
    ),
  };
  const tallies = swung.map((result) => result.swings);
  const swings = {
    moved: spanShare(tallies, 0.1),
    movedFar: spanShare(tallies, 0.2),
    band: bands.swingSpans,
    leaderChanges: Math.max(
      0,
      ...swung.map(({ drift }) => (drift?.leaderChanges.length ?? 0) / (drift?.ledCountries || 1)),
    ),
    eliminated: [...new Set(swung.flatMap(({ drift }) => drift?.eliminated ?? []))],
    tallies,
    passed: false,
  };
  swings.passed =
    swings.moved >= swings.band.min &&
    swings.moved <= swings.band.max &&
    swings.leaderChanges <= bands.maxLeaderChangeShare &&
    swings.eliminated.length === 0;
  return {
    settings,
    campaigns: facts.length,
    years,
    tolerance: bands.worldTolerance,
    sports,
    leaderChangeShare,
    ceiling,
    eliminated,
    contest,
    rivalLeagues,
    swings,
    passed:
      swings.passed &&
      sports.every((s) => s.passed) &&
      leaderChangeShare.passed &&
      ceiling.passed &&
      eliminated.length === 0,
  };
}
