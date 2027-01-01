import {
  type CountryState,
  type EliteState,
  type GameState,
  PLAYER_SPORT_ID,
  type World,
} from "./types";

// What an Elite league is (GDD v1.56, build plan 2.48): a place among the top of its sport, held
// above the ladder's last step. This file is the standing formula and who holds a place; the yearly
// settlement and what a place does are elite.ts.

/**
 * A league's standing: the share of its country's people who are the sport's hardcore fans × the
 * square root of (people, counted up to the cap, × income per person). The cap is the control on
 * the largest countries.
 */
export function leagueStanding(world: World, countryIndex: number, hardcore: number): number {
  const country = world.countries[countryIndex];
  if (!country || hardcore <= 0) return 0;
  const people = Math.min(country.population, world.config.elite.populationCap);
  return (hardcore / country.population) * Math.sqrt(people * country.incomePerPerson);
}

/** Standings levelled toward 1 near the top: half of it at the eighth place's standing. */
export function levelled(values: readonly number[], world: World): number[] {
  const order = [...values].sort((a, b) => b - a);
  const middle = order[Math.min(world.config.elite.places, order.length) - 1] ?? 0;
  return values.map((value) => (value > 0 ? value / (value + middle) : 0));
}

/** The countries whose league holds an Elite place in a sport. */
export function eliteCountries(state: { elite: EliteState }, sportId = PLAYER_SPORT_ID) {
  return new Set(
    state.elite.places.filter((place) => place.sportId === sportId).map((place) => place.countryId),
  );
}

/** Whether the flagship holds a place now. */
export const flagshipIsElite = (state: Pick<GameState, "elite" | "flagship">): boolean =>
  eliteCountries(state).has(state.flagship.countryId);

/** The fans a sport has in a country. */
export const sportFans = (country: CountryState, sportId: string) =>
  country.fans.find((fans) => fans.sportId === sportId);
