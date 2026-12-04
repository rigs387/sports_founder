import { parse, stringify } from "yaml";
import type { ContentSources } from "../content";

// The rival sweep (GDD v1.45 topic 1, tech plan 2.36 step 1): a runner run can leave rivals out
// with --rivals. The content stays whole on disk; only the texts handed to the loader change. A
// left-out rival's hardcore fans return to the "other sports" bucket in each market and its
// casual fans vanish (the bucket holds no casual fans), its world championship and names go, and
// the game itself always plays every rival.

type Yaml = Record<string, unknown>;
type Shares = { casual: number; hardcore: number };

const asRecord = (value: unknown): Yaml =>
  value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Yaml) : {};

/** Rounds a share to the precision content figures use, so sums never show float noise. */
const tidy = (share: number) => Math.round(share * 1e6) / 1e6;

/** The rival ids content lists, in order. */
export function contentRivalIds(sources: ContentSources): string[] {
  const sports = asRecord(parse(sources.sports.text));
  const rivals = Array.isArray(sports.rivals) ? (sports.rivals as Yaml[]) : [];
  return rivals.map((rival) => String(rival.id));
}

/**
 * The content with only the rivals in `keep`. Throws on an unknown id or an empty list; returns
 * the sources unchanged when every rival is kept.
 */
export function restrictRivals(sources: ContentSources, keep: readonly string[]): ContentSources {
  const all = contentRivalIds(sources);
  const unknown = keep.filter((id) => !all.includes(id));
  if (unknown.length > 0) {
    throw new Error(
      `--rivals: unknown rival "${unknown.join('", "')}" (content has ${all.join(", ")})`,
    );
  }
  if (keep.length === 0) throw new Error("--rivals needs at least one rival");
  const dropped = new Set(all.filter((id) => !keep.includes(id)));
  if (dropped.size === 0) return sources;

  const sports = asRecord(parse(sources.sports.text));
  sports.rivals = (sports.rivals as Yaml[]).filter((rival) => !dropped.has(String(rival.id)));
  const byContinent = asRecord(asRecord(sports.otherSports).hardcoreShareByContinent);

  const countriesFile = asRecord(parse(sources.countries.text));
  for (const country of (countriesFile.countries as Yaml[]) ?? []) {
    const fans = asRecord(country.startingRivalFans);
    let returned = 0;
    for (const id of dropped) {
      const shares = fans[id] as Shares | undefined;
      if (shares === undefined) continue;
      returned += shares.hardcore;
      delete fans[id];
    }
    if (returned === 0) continue;
    const other =
      typeof country.otherHardcoreShare === "number"
        ? country.otherHardcoreShare
        : Number(byContinent[String(country.continent)] ?? 0);
    country.otherHardcoreShare = tidy(other + returned);
  }

  const config = asRecord(parse(sources.config.text));
  const rivalAI = asRecord(config.rivalAI);
  rivalAI.tournaments = ((rivalAI.tournaments as Yaml[]) ?? []).filter(
    (tournament) => !dropped.has(String(tournament.sportId)),
  );

  const names = asRecord(parse(sources.names.text));
  for (const section of [names.sports, names.tournaments, asRecord(names.traditions).rivals]) {
    const record = asRecord(section);
    for (const id of dropped) delete record[id];
  }

  // Sources are checked field by field, so a left-out rival's fan entries go too.
  const sourcesFile = asRecord(parse(sources.sources.text));
  for (const fields of [sourcesFile.defaults, ...Object.values(asRecord(sourcesFile.countries))]) {
    const record = asRecord(fields);
    for (const id of dropped) delete record[`startingRivalFans.${id}`];
  }

  const text = (value: Yaml) => stringify(value, { lineWidth: 0 });
  return {
    ...sources,
    sports: { ...sources.sports, text: text(sports) },
    countries: { ...sources.countries, text: text(countriesFile) },
    config: { ...sources.config, text: text(config) },
    names: { ...sources.names, text: text(names) },
    sources: { ...sources.sources, text: text(sourcesFile) },
  };
}
