import type { Config, CountryState, SportState } from "./types";

// Hardcore poaching between sports (GDD Fan Model, v1.4: "Winning over rival hardcore fans is
// slow"; GDD v1.47 topic 2.1: one rule for every pair). Where a sport is strong, a small share of
// every other sport's hardcore fans in that country demote to casual about the sport they held.
// From there they can become hardcore about any sport through normal conversion.
//   - Every modeled sport (the player and each rival) pulls on every other modeled sport and on
//     the "other sports" bucket. "Other" never pulls and never defends; it recruits its losses
//     back (fan-model.ts).
//   - A rival's escalation against a puller resists that puller's pull: its front against the
//     player (`defense`) for the player, its front against that rival (`contests`) for a rival.
//     The player never defends.
// Demotion rate per quarter for a held sport = rate × Σ over its pullers (strength × resistance),
// applied only to hardcore fans above the floor, which holds for every sport (topic 2.6). Every
// number is config.

/** Pull strength of a sport holding `hardcoreShare` of a country's population. */
export function pullStrength(hardcoreShare: number, config: Config): number {
  const { referenceShare, maxStrength } = config.poaching;
  return Math.min(maxStrength, Math.max(0, hardcoreShare) / referenceShare);
}

/**
 * Per-quarter demotion rate of each sport's hardcore fans in a country, in fans order. Computed
 * from the start-of-quarter state.
 */
export function poachingRates(
  country: Pick<CountryState, "fans" | "defense" | "contests">,
  sports: readonly SportState[],
  population: number,
  config: Config,
  /** On the player's pull on each sport, from that rival's traditions here (GDD v1.50). */
  shelter: readonly number[] | null = null,
): number[] {
  const { rate, defenseResistance } = config.poaching;
  const strengths = country.fans.map((fans) => pullStrength(fans.hardcore / population, config));
  return country.fans.map((_fans, index) => {
    const held = sports[index];
    if (!held) throw new Error(`No sport #${index}`);
    let pull = 0;
    sports.forEach((puller, i) => {
      if (i === index || puller.kind === "other") return;
      const strength = strengths[i] ?? 0;
      if (strength <= 0) return;
      let resistance = 1;
      if (held.kind === "rival") {
        const level =
          puller.kind === "player"
            ? country.defense.find((front) => front.sportId === held.id)?.level
            : country.contests.find(
                (front) => front.sportId === held.id && front.targetId === puller.id,
              )?.level;
        resistance = defenseResistance[level ?? "none"];
        if (puller.kind === "player") resistance *= shelter?.[index] ?? 1;
      }
      pull += strength * resistance;
    });
    return rate * pull;
  });
}

/** Hardcore fans poaching may take from a sport in a country: everything above the floor. */
export function poachableHardcore(hardcore: number, population: number, config: Config): number {
  return Math.max(0, hardcore - Math.ceil(config.poaching.floorShare * population));
}
