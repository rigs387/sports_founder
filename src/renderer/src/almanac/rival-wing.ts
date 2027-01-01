import type { TurnSnapshot } from "../../../sim";

// What the Almanac's Rival sports wing lists for one sport (GDD v1.50 topic 4), read from the
// snapshot.

/** The rival with the highest world Fandom Score: the standings list the best first. */
export const strongestRival = (snapshot: Pick<TurnSnapshot, "standings">): string =>
  snapshot.standings.sports.find((sport) => sport.sportId !== "player")?.sportId ?? "";

export function rivalWing(snapshot: TurnSnapshot, sportId: string) {
  const ofSport = <T extends { sportId: string }>(list: readonly T[]) =>
    list.filter((item) => item.sportId === sportId);
  const traditions = ofSport(snapshot.rivalTraditions);
  const elite = snapshot.countries.flatMap((country) =>
    ofSport(country.rivalLeagues)
      .filter((league) => league.elite)
      .map(() => country.countryId),
  );
  const tiers = snapshot.countries.flatMap((country) =>
    ofSport(country.rivalLeagues).map((league) => league.tier),
  );
  return {
    stars: ofSport(snapshot.rivalStars),
    legends: ofSport(snapshot.rivalLegends),
    kept: traditions.filter((tradition) => tradition.lost === null),
    /** The latest loss first. */
    lost: traditions
      .flatMap((tradition) => (tradition.lost ? [{ tradition, lost: tradition.lost }] : []))
      .sort((a, b) => b.lost.year - a.lost.year || b.tradition.id - a.tradition.id),
    /** Undefined for a sport with no world championship. */
    championship: ofSport(snapshot.rivalChampionships)[0],
    /** The countries whose league is Elite (GDD v1.56). */
    elite,
    professional: tiers.filter((tier) => tier === "professional").length,
    minorPro: tiers.filter((tier) => tier === "minor-pro").length,
  };
}
