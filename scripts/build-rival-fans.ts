// Builds the six new rivals' fan figures into content (GDD v1.45 topics 2 and 6, tech plan 2.36
// step 3) and regenerates their review, docs/data/rival-fans-review.md.
//
// Input: docs/data/rival-fans-data.yaml (the researched figures and the country floors, approved
// by the designer 2026-12-04), content/sports.yaml (which rivals are `fromOther`, the continent
// floors), content/config.yaml (rivalFans.minCasualShare) and content/countries.yaml.
// Output: in countries.yaml each market's fans for those rivals, `otherHardcoreBefore` (the
// "other sports" share before the split), `otherHardcoreShare` (that share less their hardcore,
// never below the floor: `residualOtherShare`) and any country floor; in sources.yaml a source for
// every figure; and the review file.
// Usage: npx tsx scripts/build-rival-fans.ts
//
// Rerunnable: the share before is read back from `otherHardcoreBefore` once it exists, and the
// rivals' old figures and sources are replaced, so a second run changes nothing.

import { readFileSync, writeFileSync } from "node:fs";
import { isMap, isScalar, type Pair, parse, parseDocument, type YAMLMap } from "yaml";
import { residualOtherShare } from "../src/content/derive";

const COUNTRIES = "content/countries.yaml";
const SOURCES = "content/sources.yaml";
const DATA = "docs/data/rival-fans-data.yaml";
const REVIEW = "docs/data/rival-fans-review.md";

type Row = [casual: number, hardcore: number, source: string, reason: string];
type Kind = "survey" | "proxy" | "neighbor";
interface Figure {
  casual: number;
  hardcore: number;
  source: string;
  reason: string;
  kind: Kind;
  /** Copied by the neighbor fill, not researched. */
  filled: boolean;
  /** A hand-written "modeled on" row whose figures differ from the market it names. */
  scaled: boolean;
}
interface SportData {
  fill?: "neighbors";
  fillMaxCasual?: number;
  markets: Record<string, Row>;
}
interface Data {
  floors: { country: Record<string, [share: number, sport: string, source: string]> };
  sports: Record<string, SportData>;
}
interface CountryRaw {
  id: string;
  continent: string;
  population: number;
  neighbors?: string[];
  seaLinks?: string[];
  otherHardcoreShare?: number;
  otherHardcoreBefore?: number;
  startingRivalFans?: Record<string, { casual: number; hardcore: number }>;
}

const read = (path: string) => readFileSync(path, "utf8");
/** Content's own style: padded flow maps (`{ casual: 0.4 }`), unpadded flow lists (`[a, b]`). */
const render = (doc: { toString: (options: object) => string }) =>
  doc
    .toString({
      lineWidth: 0,
      flowCollectionPadding: true,
      defaultKeyType: "PLAIN",
      defaultStringType: "QUOTE_DOUBLE",
    })
    .replace(/\[ ([^\n]*?) \]/g, "[$1]");
/** The source note every recomputed "other sports" share carries. */
const RECOMPUTED = "old share less the six modeled sports' hardcore";
const data = parse(read(DATA)) as Data;
const sportsFile = parse(read("content/sports.yaml")) as {
  rivals: { id: string; fromOther?: boolean }[];
  otherSports: {
    hardcoreShareByContinent: Record<string, number>;
    residualFloorByContinent: Record<string, number>;
  };
};
const config = parse(read("content/config.yaml")) as {
  worldChecks: { maxSportCulture: number };
  rivalFans: { minCasualShare: number };
};
const names = parse(read("content/names.yaml")) as {
  countries: Record<string, string>;
  sports: Record<string, string>;
};
const countriesDoc = parseDocument(read(COUNTRIES));
const countries = (countriesDoc.toJS() as { countries: CountryRaw[] }).countries;
const byId = new Map(countries.map((country) => [country.id, country]));
const display = (id: string) => names.countries[id] ?? id;

const SPLIT = sportsFile.rivals.filter((rival) => rival.fromOther).map((rival) => rival.id);
const KEPT = sportsFile.rivals.filter((rival) => !rival.fromOther).map((rival) => rival.id);
const minCasual = config.rivalFans.minCasualShare;
const { hardcoreShareByContinent, residualFloorByContinent } = sportsFile.otherSports;
const problems: string[] = [];

for (const id of SPLIT) if (!data.sports[id]) problems.push(`${DATA}: no figures for ${id}`);
for (const id of Object.keys(data.sports))
  if (!SPLIT.includes(id)) problems.push(`${DATA}: ${id} is not a fromOther rival in sports.yaml`);

// ---- Figures, with the neighbor fill ----------------------------------------------------------

const kindOf = (source: string): Kind | null =>
  source.startsWith("survey: ")
    ? "survey"
    : source.startsWith("proxy: ")
      ? "proxy"
      : source.startsWith("modeled on ")
        ? "neighbor"
        : null;
const modeledOn = (source: string) => source.slice("modeled on ".length);
/** Every market linked to this one, its own links first, then markets that list it. */
const linksOf = (country: CountryRaw) => [
  ...(country.neighbors ?? []),
  ...(country.seaLinks ?? []),
  ...countries
    .filter((o) => o.neighbors?.includes(country.id) || o.seaLinks?.includes(country.id))
    .map((o) => o.id),
];

const figures = new Map<string, Map<string, Figure>>();
const dropped = new Map<string, { id: string; figure: Figure }[]>();
for (const sport of SPLIT) {
  const spec = data.sports[sport];
  if (!spec) continue;
  const listed = new Map<string, Figure>();
  const below: { id: string; figure: Figure }[] = [];
  for (const [id, [casual, hardcore, source, reason]] of Object.entries(spec.markets)) {
    if (!byId.has(id)) problems.push(`${sport}: unknown market ${id}`);
    const kind = kindOf(source);
    if (!kind) {
      problems.push(`${sport}.${id}: source "${source}" is not survey:, proxy: or modeled on`);
      continue;
    }
    if (casual + hardcore > 1) problems.push(`${sport}.${id}: casual + hardcore above 1`);
    const figure = { casual, hardcore, source, reason, kind, filled: false, scaled: false };
    if (casual < minCasual) below.push({ id, figure });
    else listed.set(id, figure);
  }
  for (const [id, figure] of listed) {
    if (figure.kind !== "neighbor") continue;
    const of = listed.get(modeledOn(figure.source));
    if (!of) problems.push(`${sport}.${id}: ${figure.source}, which is not listed for ${sport}`);
    else figure.scaled = of.casual !== figure.casual || of.hardcore !== figure.hardcore;
  }
  if (spec.fill === "neighbors") {
    const blocked = new Set(below.map((entry) => entry.id));
    const ceiling = spec.fillMaxCasual ?? 1;
    // One pass copies into every market touching a donor. Researched markets are donors first;
    // filled ones only in a pass where no researched market reaches anything new.
    const pass = (fromFilled: boolean) => {
      let changed = false;
      for (const country of countries) {
        if (listed.has(country.id) || blocked.has(country.id)) continue;
        const from = linksOf(country).find((link) => {
          const donor = listed.get(link);
          return donor !== undefined && (fromFilled || !donor.filled) && donor.casual <= ceiling;
        });
        const donor = from === undefined ? undefined : listed.get(from);
        if (from === undefined || donor === undefined) continue;
        listed.set(country.id, {
          casual: donor.casual,
          hardcore: donor.hardcore,
          source: `modeled on ${from}`,
          reason: donor.filled
            ? `neighbor fill (via ${display(modeledOn(donor.source))})`
            : "neighbor fill: no survey or proxy found",
          kind: "neighbor",
          filled: true,
          scaled: false,
        });
        changed = true;
      }
      return changed;
    };
    while (pass(false) || pass(true)) {
      // until neither pass reaches a new market
    }
  }
  figures.set(sport, listed);
  dropped.set(sport, below);
}

// ---- The "other sports" recompute -------------------------------------------------------------

const countryFloors = data.floors.country;
for (const id of Object.keys(countryFloors))
  if (!byId.has(id)) problems.push(`floors.country: unknown market ${id}`);

interface OtherRow {
  country: CountryRaw;
  before: number;
  split: number;
  floor: number;
  floorSport: string | null;
  next: number;
  atFloor: boolean;
  kept: number;
  totalBefore: number;
  totalAfter: number;
}
const otherRows: OtherRow[] = countries.map((country) => {
  const before =
    country.otherHardcoreBefore ??
    country.otherHardcoreShare ??
    hardcoreShareByContinent[country.continent] ??
    0;
  let split = 0;
  for (const sport of SPLIT) split += figures.get(sport)?.get(country.id)?.hardcore ?? 0;
  const own = countryFloors[country.id];
  const floor = own ? own[0] : (residualFloorByContinent[country.continent] ?? 0);
  if (own && own[0] > before) problems.push(`${country.id}: country floor above the share before`);
  const next = residualOtherShare(before, split, floor);
  let kept = 0;
  for (const id of KEPT) kept += country.startingRivalFans?.[id]?.hardcore ?? 0;
  return {
    country,
    before,
    split,
    floor,
    floorSport: own ? own[1] : null,
    next,
    atFloor: next > Math.round((before - split) * 1e6) / 1e6 + 1e-9,
    kept,
    totalBefore: kept + before,
    totalAfter: kept + split + next,
  };
});
const cap = config.worldChecks.maxSportCulture;
for (const row of otherRows)
  if (row.totalAfter > cap)
    problems.push(`${row.country.id}: sport culture ${row.totalAfter.toFixed(3)} above ${cap}`);

if (problems.length > 0) {
  console.error(`build-rival-fans: ${problems.length} problem(s), nothing written:`);
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}

// ---- countries.yaml ---------------------------------------------------------------------------

const flow = <T>(value: T) => {
  const node = countriesDoc.createNode(value);
  if (isMap(node)) node.flow = true;
  return node;
};
const countryNodes = countriesDoc.get("countries") as { items: YAMLMap[] };
for (const node of countryNodes.items) {
  const id = String(node.get("id"));
  const row = otherRows.find((r) => r.country.id === id);
  if (!row) continue;
  // Drop the split rivals' old figures, then add today's after the rivals kept.
  let fans = node.get("startingRivalFans") as YAMLMap | undefined;
  if (!fans) {
    node.set("startingRivalFans", countriesDoc.createNode({}));
    fans = node.get("startingRivalFans") as YAMLMap;
  }
  for (const sport of SPLIT) fans.delete(sport);
  for (const sport of SPLIT) {
    const figure = figures.get(sport)?.get(id);
    if (figure) fans.set(sport, flow({ casual: figure.casual, hardcore: figure.hardcore }));
  }
  // The other-sports fields, in order, just before startingRivalFans.
  for (const key of ["otherHardcoreShare", "otherHardcoreBefore", "otherHardcoreFloor"])
    node.delete(key);
  const at = node.items.findIndex(
    (pair) => isScalar(pair.key) && pair.key.value === "startingRivalFans",
  );
  const fields: [string, number][] = [
    ["otherHardcoreShare", row.next],
    ["otherHardcoreBefore", row.before],
  ];
  if (row.floorSport) fields.push(["otherHardcoreFloor", row.floor]);
  node.items.splice(
    at,
    0,
    ...fields.map(([key, value]) => countriesDoc.createPair(key, value) as Pair),
  );
}
writeFileSync(COUNTRIES, render(countriesDoc));

// ---- sources.yaml -----------------------------------------------------------------------------

const sourcesDoc = parseDocument(read(SOURCES));
const sourceCountries = sourcesDoc.get("countries") as YAMLMap;
const fanSource = (figure: Figure) => {
  if (figure.kind === "survey")
    return { dataset: "survey-interest", note: figure.source.slice("survey: ".length) };
  if (figure.kind === "neighbor" && figure.scaled) return { estimate: `${figure.source}, scaled` };
  return { estimate: figure.source };
};
const floorSource = (sport: string, source: string) =>
  source.startsWith("survey: ")
    ? { dataset: "survey-interest", note: `${sport}: ${source.slice("survey: ".length)}` }
    : { estimate: source, note: sport };
for (const row of otherRows) {
  const id = row.country.id;
  let entry = sourceCountries.get(id) as YAMLMap | undefined;
  if (!entry) {
    sourceCountries.set(id, sourcesDoc.createNode({}));
    entry = sourceCountries.get(id) as YAMLMap;
  }
  // The share before keeps whatever the old share was sourced as (the first run moves it).
  const old = entry.get("otherHardcoreShare") as YAMLMap | undefined;
  if (!entry.has("otherHardcoreBefore") && old && old.get("estimate") !== RECOMPUTED)
    entry.set("otherHardcoreBefore", old);
  for (const sport of SPLIT) entry.delete(`startingRivalFans.${sport}`);
  for (const key of ["otherHardcoreShare", "otherHardcoreFloor"]) entry.delete(key);
  const add = (key: string, value: object) => {
    const node = sourcesDoc.createNode(value);
    if (isMap(node)) node.flow = true;
    entry.set(key, node);
  };
  for (const sport of SPLIT) {
    const figure = figures.get(sport)?.get(id);
    if (figure) add(`startingRivalFans.${sport}`, fanSource(figure));
  }
  add("otherHardcoreShare", {
    estimate: RECOMPUTED,
    ...(row.atFloor ? { note: "held at its floor" } : {}),
  });
  const own = countryFloors[id];
  if (own) add("otherHardcoreFloor", floorSource(own[1], own[2]));
  // otherHardcoreBefore last, so each market reads fans, then other, then where other came from.
  if (entry.has("otherHardcoreBefore")) {
    const before = entry.get("otherHardcoreBefore");
    entry.delete("otherHardcoreBefore");
    entry.set("otherHardcoreBefore", before);
  }
}
sourceCountries.items.sort((a, b) => String(a.key).localeCompare(String(b.key)));
writeFileSync(SOURCES, render(sourcesDoc));

// ---- The review -------------------------------------------------------------------------------

writeFileSync(REVIEW, review());
console.log(
  `build-rival-fans: ${SPLIT.map((s) => `${s} ${figures.get(s)?.size ?? 0}`).join(", ")} markets; other recomputed in ${otherRows.length}`,
);

function review(): string {
  const LABEL: Record<string, string> = Object.fromEntries(
    SPLIT.map((id) => [id, names.sports[id] ?? id]),
  );
  const SPOT: Record<string, string[]> = {
    basketball: [
      "united-states",
      "china",
      "philippines",
      "lithuania",
      "serbia",
      "spain",
      "greece",
      "turkey",
      "argentina",
      "australia",
    ],
    "american-football": [
      "united-states",
      "canada",
      "mexico",
      "germany",
      "england",
      "austria",
      "brazil",
      "japan",
      "australia",
      "china",
    ],
    baseball: [
      "united-states",
      "japan",
      "south-korea",
      "chinese-taipei",
      "dominican-republic",
      "cuba",
      "venezuela",
      "puerto-rico",
      "mexico",
      "nicaragua",
    ],
    "ice-hockey": [
      "canada",
      "united-states",
      "russia",
      "finland",
      "sweden",
      "czechia",
      "slovakia",
      "switzerland",
      "latvia",
      "germany",
    ],
    rugby: [
      "new-zealand",
      "south-africa",
      "wales",
      "republic-of-ireland",
      "england",
      "france",
      "fiji",
      "samoa",
      "papua-new-guinea",
      "australia",
    ],
    "combat-sports": [
      "united-states",
      "mexico",
      "brazil",
      "philippines",
      "thailand",
      "russia",
      "kazakhstan",
      "mongolia",
      "japan",
      "england",
    ],
  };
  const rowOf = new Map(otherRows.map((row) => [row.country.id, row]));
  const pct = (x: number) =>
    x === 0
      ? "0"
      : x < 0.01
        ? `${(x * 100).toFixed(2)}%`
        : `${(x * 100).toFixed(1)}%`.replace(".0%", "%");
  const sh = (x: number) =>
    x
      .toFixed(x < 0.01 && x > 0 ? 4 : 3)
      .replace(/0+$/, "")
      .replace(/\.$/, "");
  const million = (x: number) => `${(x / 1e6).toFixed(0)}M`;
  const pop = (id: string) => byId.get(id)?.population ?? 0;
  const out: string[] = [];
  const w = (line = "") => out.push(line);

  const near = otherRows.filter((row) => row.totalAfter >= cap - 0.05);
  const top = [...otherRows].sort((a, b) => b.totalAfter - a.totalAfter).slice(0, 10);
  const above = otherRows.filter((row) => row.split > row.before + 1e-9);
  const scaled = SPLIT.flatMap((sport) =>
    [...(figures.get(sport) ?? [])]
      .filter(([, figure]) => figure.scaled)
      .map(([id]) => `${display(id)} (${LABEL[sport]})`),
  );
  const us = rowOf.get("united-states");
  const usFootball = figures.get("american-football")?.get("united-states")?.hardcore ?? 0;

  w("# Rival fan data: review (GDD v1.45 topics 2 and 6)");
  w();
  w(
    "*Approved by the designer 2026-12-04 (tech plan 2.36 step 3) and built into `content/` by `scripts/build-rival-fans.ts`.*",
  );
  w(
    "*Generated from `docs/data/rival-fans-data.yaml` and `content/`: edit the data file and rerun the script, never this file.*",
  );
  w();
  w("## How to read it");
  w();
  w(
    "- Shares are of a market's population. Hardcore is exclusive (a person is hardcore about one sport); casual is not.",
  );
  w(
    '  Read as for soccer and cricket: "very interested, and it is their sport" → hardcore, the rest of "interested" → casual.',
  );
  w(
    `- A sport is listed in a market only where its casual share is at least \`rivalFans.minCasualShare\` (${pct(minCasual)}). Variants count`,
  );
  w(
    "  toward the sport (rugby league and sevens, Canadian football, softball, 3x3; boxing, MMA, wrestling and martial arts).",
  );
  w(
    "- Sources, in order: **survey** (a published sports-interest survey), **proxy** (an estimate naming its signal), **neighbor**",
  );
  w(
    "  (`modeled on X`). Basketball and combat sports reach nearly every market, so markets with no figure of their own copy",
  );
  w(
    "  their nearest listed neighbor (marked *neighbor fill*); a stronghold above the sport's `fillMaxCasual` is never copied.",
  );
  w(
    '- New "other sports" share = the share before − the six sports\' hardcore, never below its floor (`residualOtherShare`).',
  );
  w();
  w("## Calls made (approved 2026-12-04)");
  w();
  w(
    "1. **How deep the surveys go.** Only the big markets rest on surveys, checked in the research session: Gallup's US",
  );
  w(
    "   favorite-sport polls (Dec 2023, Aug 2026), Narrative Research's 2024 Canada poll, YouGov Japan 2026, S&P Global's 2026",
  );
  w(
    "   Korea figures, YouGov's Global Fan Profiles (31% of Filipinos avid NBA fans), Nielsen Sports 2017 Mexico (12% American",
  );
  w(
    "   football fans), S&P Global Kagan 2023 NFL engagement (Germany 9%, UK 7%), Roy Morgan's 2024 NRL and AFL figures, Nielsen's",
  );
  w(
    "   2019 rugby fan nations and a 2015 Lithuanian poll (about 41%). Turning those headline numbers into casual and hardcore",
  );
  w(
    "   takes judgment, as it did for soccer and cricket. **Proxy figures are judgment read against the surveyed markets,",
  );
  w(
    "   not a computed ratio**: there aren't enough surveys to fit one. They are starting points; the sweep (step 7) measures",
  );
  w("   what they do.");
  w(
    "2. **The continent floor never raises a share.** Where the share before was already below the continental floor",
  );
  w(
    "   (Bangladesh 0.02 against Asia's 0.03), it stays as it was: the floor stops the subtraction going lower, it does not",
  );
  w(
    '   add fans. The country floors (a researched figure for a sport that stays in "other") work the same way and bind in',
  );
  w("   Ireland (Gaelic games) and Australia (Australian rules).");
  if (us)
    w(
      `3. **US total hardcore.** Gallup's favorite-sport shares for these six plus soccer come to about two thirds of Americans; the six sports' US hardcore is ${sh(us.split)} (American football ${sh(usFootball)}), so the US total goes from ${sh(us.totalBefore)} to ${sh(us.totalAfter)}. Hardcore is people for whom it is *the* sport, so it stays under the favorite shares.`,
    );
  w(
    "4. **Combat sports and basketball fill nearly every market** (neighbor fill): small, thin figures for markets nobody",
  );
  w("   measures, rather than gaps a neighbor obviously shares.");
  w(
    '5. **Not included:** pesäpallo (Finland) stays in "other", as do pro wrestling, field hockey and Australian rules. China is',
  );
  w(
    "   below the floor for American football and baseball, and the Philippines for baseball/softball.",
  );
  w(
    `6. **Hand-written \`modeled on\` rows that are scaled** ("US territory, scaled down"), not straight copies, are sourced "modeled on X, scaled": ${scaled.length} of them (${scaled.slice(0, 8).join(", ")}${scaled.length > 8 ? ", ..." : ""}). The neighbor fill always copies exactly.`,
  );
  w(
    "7. **Rugby's world championship** (for step 4): the 2027 men's World Cup runs 1 October to 13 November 2027, in quarter 4,",
  );
  w("   as the GDD has it.");
  w();
  w("## Totals");
  w();
  w(
    "| Sport | Markets | Survey | Proxy | Neighbor | Below floor (dropped) | Casual fans | Hardcore fans |",
  );
  w("|---|---:|---:|---:|---:|---:|---:|---:|");
  for (const sport of SPLIT) {
    const list = [...(figures.get(sport) ?? [])];
    const count = (kind: Kind) => list.filter(([, figure]) => figure.kind === kind).length;
    const casual = list.reduce((sum, [id, figure]) => sum + pop(id) * figure.casual, 0);
    const hardcore = list.reduce((sum, [id, figure]) => sum + pop(id) * figure.hardcore, 0);
    w(
      `| ${LABEL[sport]} | ${list.length} | ${count("survey")} | ${count("proxy")} | ${count("neighbor")} | ${dropped.get(sport)?.length ?? 0} | ${million(casual)} | ${million(hardcore)} |`,
    );
  }
  w();
  w(
    `For scale: soccer has ${countries.filter((c) => c.startingRivalFans?.soccer).length} markets and cricket ${countries.filter((c) => c.startingRivalFans?.cricket).length}.`,
  );
  w();
  w("## Markets near the cap");
  w();
  w(
    `\`worldChecks.maxSportCulture\` is ${cap}; markets within 0.05 of it are flagged. ${near.length === 0 ? "**None is within 0.05.**" : `**${near.length} within 0.05:** ${near.map((r) => display(r.country.id)).join(", ")}.`} The ten highest totals after the change:`,
  );
  w();
  w("| Market | Total hardcore before | After | Soccer + cricket | Six sports | Other (new) |");
  w("|---|---:|---:|---:|---:|---:|");
  for (const r of top)
    w(
      `| ${display(r.country.id)} | ${sh(r.totalBefore)} | ${sh(r.totalAfter)}${r.totalAfter >= cap - 0.05 ? " ⚠" : ""} | ${sh(r.kept)} | ${sh(r.split)} | ${sh(r.next)} |`,
    );
  w();
  w(
    `**Research above the share before** (topic 6: the research wins, total hardcore rises): ${above.length} markets: ${above.map((r) => `${display(r.country.id)} (six ${sh(r.split)} > before ${sh(r.before)})`).join(", ") || "none"}.`,
  );
  w();
  for (const sport of SPLIT) {
    const listed = figures.get(sport) ?? new Map<string, Figure>();
    const below = dropped.get(sport) ?? [];
    w(`## ${LABEL[sport]}`);
    w();
    w("### Spot checks");
    w();
    w("| Market | Casual | Hardcore | Source | Reason | Other: before → new |");
    w("|---|---:|---:|---|---|---|");
    for (const id of SPOT[sport] ?? []) {
      const figure = listed.get(id) ?? below.find((entry) => entry.id === id)?.figure;
      const r = rowOf.get(id);
      if (!figure || !r) continue;
      w(
        `| ${display(id)} | ${pct(figure.casual)}${listed.has(id) ? "" : " (not listed)"} | ${pct(figure.hardcore)} | ${figure.source} | ${figure.reason} | ${sh(r.before)} → ${sh(r.next)}${r.atFloor ? " (floor)" : ""} |`,
      );
    }
    w();
    w("### Every listed market");
    w();
    w("| Market | Casual | Hardcore | Source | Reason |");
    w("|---|---:|---:|---|---|");
    const list = [...listed].sort((a, b) => pop(b[0]) * b[1].casual - pop(a[0]) * a[1].casual);
    for (const [id, figure] of list)
      w(
        `| ${display(id)} | ${pct(figure.casual)} | ${pct(figure.hardcore)} | ${figure.source}${figure.scaled ? ", scaled" : ""} | ${figure.reason} |`,
      );
    if (below.length > 0) {
      w();
      w(
        `Below the casual floor, not listed: ${below.map((d) => `${display(d.id)} (${pct(d.figure.casual)}: ${d.figure.reason.replace(": not listed", "")})`).join("; ")}.`,
      );
    }
    w();
  }
  w('## "Other sports" floors');
  w();
  w("| Continent | Old default | Floor |");
  w("|---|---:|---:|");
  for (const [continent, floor] of Object.entries(residualFloorByContinent))
    w(`| ${continent} | ${hardcoreShareByContinent[continent]} | ${floor} |`);
  w();
  w("| Market | Floor | Sport | Source |");
  w("|---|---:|---|---|");
  for (const [id, [floor, sport, source]] of Object.entries(countryFloors))
    w(`| ${display(id)} | ${floor} | ${sport} | ${source} |`);
  w();
  w('## "Other sports" in every market');
  w();
  w(
    "The share before the split, the six sports' hardcore, the floor, and the new share. Totals are all hardcore (soccer, cricket, the six, other).",
  );
  w();
  w("| Market | Before | Six sports | Floor | New other | Total before | Total after |");
  w("|---|---:|---:|---|---:|---:|---:|");
  for (const r of otherRows)
    w(
      `| ${display(r.country.id)} | ${sh(r.before)} | ${sh(r.split)} | ${sh(r.floor)}${r.floorSport ? ` (${r.floorSport})` : ""} | ${sh(r.next)}${r.atFloor ? " (floor)" : ""} | ${sh(r.totalBefore)} | ${sh(r.totalAfter)} |`,
    );
  w();
  w("## Sources");
  w();
  w("Checked in the research session (2026-12-04):");
  w();
  const links: [string, string][] = [
    [
      "Gallup, Football Retains Dominant Position as Favorite U.S. Sport (Feb 2024)",
      "https://news.gallup.com/poll/610046/football-retains-dominant-position-favorite-sport.aspx",
    ],
    [
      "Gallup, Football Top Sport; Soccer Inching Up (Aug 2026)",
      "https://news.gallup.com/poll/714281/football-top-sport-soccer-inching.aspx",
    ],
    [
      "CTV News, Canada's favourite sport to watch is hockey (Narrative Research, 2024)",
      "https://ctvnews.ca/sports/canada-s-favourite-sport-to-watch-is-hockey-survey-shows-1.6859143",
    ],
    ["Angus Reid Institute, NHL playoffs 2024", "https://angusreid.org/nhl-playoffs-2024/"],
    [
      "YouGov, Japan: interest grows in MLB and the WBC (2026)",
      "https://yougov.com/en-us/articles/54199-japan-interest-grows-in-mlb-wbc",
    ],
    [
      "S&P Global, Asia-Pacific sports update 2026",
      "https://www.spglobal.com/market-intelligence/en/news-insights/research/2026/08/asia-pacific-sports-update-2026-american-sports-remain-popular",
    ],
    [
      "Philstar, NBA Asia: more than half of Filipinos are NBA fans (2022)",
      "https://philstar.com/sports/2022/11/17/2224480/nba-asia-exec-more-half-filipinos-are-nba-fans",
    ],
    [
      "Rakuten Insight, Ranking the popularity of basketball in Asia",
      "https://rakuten.today/blog/ranking-popularity-basketball-asia.html",
    ],
    [
      "Nielsen, 12% of Mexicans call themselves American football fans (2017)",
      "https://www.nielsen.com/ja/insights/2017/12-por-ciento-de-los-mexicanos-se-declaran-aficionados-al-futbol-americano-convirtiendolo-en-el-tercer-deporte-mas-popular-del-pais",
    ],
    [
      "YouGov, Global popularity of the NFL",
      "https://yougov.com/articles/47184-global-popularity-of-the-nfl",
    ],
    [
      "S&P Global, NFL football fans profiled",
      "https://www.spglobal.com/market-intelligence/en/news-insights/research/nfl-football-fans-profiled",
    ],
    [
      "Roy Morgan, AFL vs NRL TV audiences 2023-24",
      "https://www.roymorgan.com/findings/9842-afl-vs-nrl-2023-24",
    ],
    [
      "Roy Morgan, NRL supporters June 2024",
      "https://www.roymorgan.com/findings/9681-nrl-supporters-june-2024",
    ],
    [
      "World Rugby, rise in rugby interest in 2019 (Nielsen)",
      "https://www.world.rugby/news/600417/new-report-highlights-global-rise-in-rugby-interest-in-2019",
    ],
    [
      "SBS, Australia and NZ not among the top 10 rugby fan nations",
      "https://www.sbs.com.au/news/aust-nz-not-among-top-10-rugby-union-fans",
    ],
    [
      "Wikipedia, Basketball in Lithuania (2015 research, about 41%)",
      "https://en.wikipedia.org/wiki/Basketball_in_Lithuania",
    ],
    [
      "FIBA, national team games dominate Lithuania TV ratings",
      "https://www.fiba.basketball/news/national-team-games-dominate-lithuania-tv-ratings",
    ],
    [
      "World Rugby, men's Rugby World Cup 2027 schedule",
      "https://www.world.rugby/news/1020949/mens-rugby-world-cup-2027-schedule-revealed-with-first-tickets-available-from-18-february",
    ],
  ];
  for (const [title, url] of links) w(`- [${title}](${url})`);
  w();
  w(
    "Proxy signals (attendance, players per head, national-team standing, viewership) are named on each row; they are general knowledge of each league and team, not looked up row by row.",
  );
  return `${out.join("\n")}\n`;
}
