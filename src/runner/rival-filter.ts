import { parse, stringify } from "yaml";
import { type ContentSources, residualOtherShare } from "../content";

// The rival sweep (GDD v1.45 topic 1, tech plan 2.36 step 1): a runner run can leave rivals out
// with --rivals. The content stays whole on disk; only the texts handed to the loader change. A
// left-out rival's hardcore fans return to the "other sports" bucket in each market and its
// casual fans vanish (the bucket holds no casual fans), its world championship and names go, and
// the game itself always plays every rival. A market's "other" share is recomputed the way
// scripts/build-rival-fans.ts made it (GDD v1.45 topic 6): the share before the split, plus any
// left-out rival that was never part of it (soccer, cricket), less the kept split rivals' hardcore,
// never below the floor. With no split rival kept, every market has its old share back exactly.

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
  const fromOther = new Set(
    (sports.rivals as Yaml[]).filter((rival) => rival.fromOther === true).map((r) => String(r.id)),
  );
  sports.rivals = (sports.rivals as Yaml[]).filter((rival) => !dropped.has(String(rival.id)));
  const otherSports = asRecord(sports.otherSports);
  const byContinent = asRecord(otherSports.hardcoreShareByContinent);
  const floorByContinent = asRecord(otherSports.residualFloorByContinent);

  const countriesFile = asRecord(parse(sources.countries.text));
  for (const country of (countriesFile.countries as Yaml[]) ?? []) {
    const fans = asRecord(country.startingRivalFans);
    let returned = 0;
    let returnedFromOutside = 0;
    for (const id of dropped) {
      const shares = fans[id] as Shares | undefined;
      if (shares === undefined) continue;
      returned += shares.hardcore;
      if (!fromOther.has(id)) returnedFromOutside += shares.hardcore;
      delete fans[id];
    }
    if (returned === 0) continue;
    if (typeof country.otherHardcoreBefore === "number") {
      const before = tidy(country.otherHardcoreBefore + returnedFromOutside);
      let split = 0;
      for (const [id, shares] of Object.entries(fans))
        if (fromOther.has(id)) split += (shares as Shares).hardcore;
      const floor =
        typeof country.otherHardcoreFloor === "number"
          ? country.otherHardcoreFloor
          : Number(floorByContinent[String(country.continent)] ?? 0);
      country.otherHardcoreBefore = before;
      country.otherHardcoreShare = residualOtherShare(before, split, floor);
      continue;
    }
    const other =
      typeof country.otherHardcoreShare === "number"
        ? country.otherHardcoreShare
        : Number(byContinent[String(country.continent)] ?? 0);
    country.otherHardcoreShare = tidy(other + returned);
  }

  const config = asRecord(parse(sources.config.text));
  const rivalAI = asRecord(config.rivalAI);
  // Each rival's countermove order and locked traits (GDD v1.47) go with it.
  const preference = asRecord(rivalAI.preference);
  const locked = asRecord(asRecord(asRecord(rivalAI.countermoves).ruleCopying).locked);
  for (const id of dropped) {
    delete preference[id];
    delete locked[id];
  }
  rivalAI.tournaments = ((rivalAI.tournaments as Yaml[]) ?? []).filter(
    (tournament) => !dropped.has(String(tournament.sportId)),
  );

  const names = asRecord(parse(sources.names.text));
  const sections = [
    names.sports,
    names.tournaments,
    names.voices,
    asRecord(names.traditions).rivals,
  ];
  for (const section of sections) {
    const record = asRecord(section);
    for (const id of dropped) delete record[id];
  }

  // Sources are checked field by field, so a left-out rival's fan entries go too.
  const sourcesFile = asRecord(parse(sources.sources.text));
  for (const fields of [sourcesFile.defaults, ...Object.values(asRecord(sourcesFile.countries))]) {
    const record = asRecord(fields);
    for (const id of dropped) delete record[`startingRivalFans.${id}`];
  }
  const trendSources = asRecord(sourcesFile.trends);
  for (const id of dropped) delete trendSources[id];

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
