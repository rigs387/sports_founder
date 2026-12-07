import { fandomScore, type GameState, type World } from "../sim";
import { campaignSports, startingFans } from "../sim/fan-model";

// What one `none` campaign did to the world without the player (the drift check, GDD v1.47 topic
// 3 decision 6, build plan 2.38 step 2): recorded on CampaignResult.drift, read by drift.ts.

/** What one `none` campaign did to the world (CampaignResult.drift). */
export interface DriftFacts {
  /** In-game years from the start at each mark: 0, then every ten years played. */
  years: number[];
  /** Per sport (rivals and "other"): world fans, casual and hardcore, at each mark. */
  fans: Record<string, number[]>;
  /** Per sport: world fans the trends project at each mark (GDD v1.47 topic 3.4). */
  projected: Record<string, number[]>;
  /** Countries whose leading rival by Fandom Score changed from the start to the end. */
  leaderChanges: string[];
  /** Countries where some rival had fans at the start: the leader-change share's base. */
  ledCountries: number;
  /** The highest total hardcore share (every sport) of any country at any year's end. */
  peakCulture: { countryId: string; share: number; year: number };
  /** "sport in country": a rival with hardcore fans above the poaching floor at the start, none at the end. */
  eliminated: string[];
  /** Rival against rival (GDD v1.47 topic 2): escalations and countermoves by kind. */
  contest: { escalations: number; countermoves: Record<string, number> };
}

export function driftFacts(state: GameState, world: World): DriftFacts {
  const sports = campaignSports(world);
  const modeled = sports
    .map((sport, s) => ({ sport, s }))
    .filter(({ sport }) => sport.kind !== "player");
  const { casualWeight } = world.config.fandomScore;
  const start = world.countries.map((_country, c) => startingFans(world, c, sports));
  const width = sports.length * 2;
  const at = (fans: readonly number[], c: number, s: number) => {
    const base = c * width + s * 2;
    return { casual: fans[base] ?? 0, hardcore: fans[base + 1] ?? 0 };
  };

  const years = [0];
  const fans: Record<string, number[]> = {};
  for (const { sport, s } of modeled)
    fans[sport.id] = [
      start.reduce((sum, row) => sum + (row[s]?.casual ?? 0) + (row[s]?.hardcore ?? 0), 0),
    ];
  let peakCulture = { countryId: "", share: 0, year: world.config.calendar.startYear };
  const culture = (share: number, countryId: string, year: number) => {
    if (share > peakCulture.share) peakCulture = { countryId, share, year };
  };
  start.forEach((row, c) => {
    const population = world.countries[c]?.population ?? 1;
    culture(
      row.reduce((sum, f) => sum + f.hardcore, 0) / population,
      world.countries[c]?.id ?? "",
      peakCulture.year,
    );
  });
  state.yearly.forEach((snapshot, i) => {
    world.countries.forEach((country, c) => {
      let hardcore = 0;
      for (let s = 0; s < sports.length; s++) hardcore += at(snapshot.fans, c, s).hardcore;
      culture(hardcore / country.population, country.id, snapshot.year);
    });
    if ((i + 1) % 10 !== 0) return;
    years.push(i + 1);
    for (const { sport, s } of modeled) {
      let total = 0;
      for (let c = 0; c < world.countries.length; c++) {
        const f = at(snapshot.fans, c, s);
        total += f.casual + f.hardcore;
      }
      fans[sport.id]?.push(total);
    }
  });

  const leader = (row: readonly { casual: number; hardcore: number }[]) => {
    let best = -1;
    let bestScore = 0;
    sports.forEach((sport, s) => {
      if (sport.kind !== "rival") return;
      const f = row[s];
      const score = f ? fandomScore(f.casual, f.hardcore, casualWeight) : 0;
      if (score > bestScore) {
        best = s;
        bestScore = score;
      }
    });
    return best;
  };
  const leaderChanges: string[] = [];
  const eliminated: string[] = [];
  let ledCountries = 0;
  world.countries.forEach((country, c) => {
    const before = leader(start[c] ?? []);
    const now = state.countries[c]?.fans ?? [];
    if (before >= 0) {
      ledCountries += 1;
      if (leader(now) !== before) leaderChanges.push(country.id);
    }
    const floor = Math.ceil(world.config.poaching.floorShare * country.population);
    sports.forEach((sport, s) => {
      if (sport.kind !== "rival") return;
      if ((start[c]?.[s]?.hardcore ?? 0) > floor && (now[s]?.hardcore ?? 0) <= 0)
        eliminated.push(`${sport.id} in ${country.id}`);
    });
  });
  const contest = { escalations: 0, countermoves: {} as Record<string, number> };
  for (const landmark of state.landmarks) {
    if (landmark.kind === "contestEscalated") contest.escalations += 1;
    if (landmark.kind === "contestCountermove")
      contest.countermoves[landmark.move] = (contest.countermoves[landmark.move] ?? 0) + 1;
  }
  const projected: Record<string, number[]> = {};
  for (const mark of years) {
    const rows = world.countries.map((_country, c) => startingFans(world, c, sports, mark));
    for (const { sport, s: index } of modeled) {
      const total = rows.reduce(
        (sum, row) => sum + (row[index]?.casual ?? 0) + (row[index]?.hardcore ?? 0),
        0,
      );
      projected[sport.id] = [...(projected[sport.id] ?? []), total];
    }
  }
  return { years, fans, projected, leaderChanges, ledCountries, peakCulture, eliminated, contest };
}
