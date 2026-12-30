import { parse } from "yaml";
import { z } from "zod";

// The fandom levels (config `fandomLevels`): the map's color bands, and the lines a country crosses
// when the turn recap says the player lost ground there (GDD v1.51). One home for both: the
// simulation reads them from the config, the map screen through `loadFandomLevels`.

/** Six rising shares of the population, from 0. */
export const fandomLevelsSchema = z
  .array(z.number().min(0).max(1))
  .length(6)
  .refine(
    (levels) =>
      levels[0] === 0 && levels.every((level, i) => i === 0 || level > (levels[i - 1] ?? 0)),
    { message: "Fandom levels start at 0 and rise" },
  );

/** Reads only the levels from config.yaml, for the screen (the worker validates the whole file). */
export function loadFandomLevels(configText: string): number[] {
  return z.object({ fandomLevels: fandomLevelsSchema }).parse(parse(configText)).fandomLevels;
}

/** A fandom share's level: 0 for no fans, then 1 up to the number of levels. */
export function fandomLevel(share: number, levels: readonly number[]): number {
  if (share <= 0) return 0;
  for (let i = 1; i < levels.length; i++) if (share < (levels[i] ?? 0)) return i;
  return levels.length;
}
