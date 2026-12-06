// Builds the rival sports' real trends into content (GDD v1.47 topic 3 decision 3, build plan 2.38
// step 1) and regenerates their review, docs/data/sport-trends-review.md.
//
// Input: docs/data/sport-trends-data.yaml (the researched rates, approved by the designer
// 2026-12-06), content/sports.yaml, content/sources.yaml, content/countries.yaml,
// content/names.yaml and content/config.yaml (`trends` bounds, `worldChecks.maxSportCulture`).
// Output: in sports.yaml each rival's `trends` (rates by continent, country overrides); in
// sources.yaml a `trends` section with a source for every rate; and the review file.
// Usage: npx tsx scripts/build-sport-trends.ts
//
// Rerunnable: the trends and their sources are replaced whole, so a second run changes nothing.
// The sim reads no trends yet (build plan 2.38 step 4).

import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { type Document, isMap, type Pair, parse, parseDocument, type YAMLMap } from "yaml";

export const PATHS = {
  data: "docs/data/sport-trends-data.yaml",
  sports: "content/sports.yaml",
  sources: "content/sources.yaml",
  countries: "content/countries.yaml",
  names: "content/names.yaml",
  config: "content/config.yaml",
  review: "docs/data/sport-trends-review.md",
} as const;

export type TrendInputs = Record<Exclude<keyof typeof PATHS, "review">, string>;
export interface TrendOutputs {
  sports: string;
  sources: string;
  review: string;
}

type Row = [rate: number, source: string, years: string, reason: string];
interface SportRows {
  continents: Record<string, Row>;
  countries?: Record<string, Row>;
}
interface Data {
  halfLifeYears: number;
  sports: Record<string, SportRows>;
}
interface Country {
  id: string;
  continent: string;
  population: number;
  otherHardcoreShare?: number;
  startingRivalFans?: Record<string, { casual: number; hardcore: number }>;
}

const CONTINENT_NAME: Record<string, string> = {
  africa: "Africa",
  asia: "Asia",
  europe: "Europe",
  "north-america": "North America",
  oceania: "Oceania",
  "south-america": "South America",
};
const CONTINENTS = Object.keys(CONTINENT_NAME);
const NO_EVIDENCE = "no evidence of change";
const SOURCE = /^(survey: |proxy: |modeled on )\S/;
const HORIZONS = [10, 25, 80];

/** Content's own style: padded flow maps (`{ casual: 0.4 }`), unpadded flow lists (`[a, b]`). */
const render = (doc: Document) =>
  doc
    .toString({
      lineWidth: 0,
      flowCollectionPadding: true,
      defaultKeyType: "PLAIN",
      defaultStringType: "QUOTE_DOUBLE",
    })
    .replace(/\[ ([^\n]*?) \]/g, "[$1]");

/** The data file's source for a row: "none" becomes the stored "no evidence of change". */
const storedSource = (row: Row) => (row[1] === "none" ? NO_EVIDENCE : row[1]);

/** Builds content and the review from the texts; throws listing every problem, writing nothing. */
export function buildSportTrends(inputs: TrendInputs): TrendOutputs {
  const data = parse(inputs.data) as Data;
  const countries = (parse(inputs.countries) as { countries: Country[] }).countries;
  const names = parse(inputs.names) as {
    countries: Record<string, string>;
    sports: Record<string, string>;
  };
  const config = parse(inputs.config) as {
    trends: { minRate: number; maxRate: number };
    worldChecks: { maxSportCulture: number };
  };
  const sportsDoc = parseDocument(inputs.sports);
  const sourcesDoc = parseDocument(inputs.sources);
  const sportsFile = sportsDoc.toJS() as {
    rivals: { id: string }[];
    otherSports: { hardcoreShareByContinent: Record<string, number> };
  };
  const rivalIds = sportsFile.rivals.map((rival) => rival.id);
  const countryIds = new Set(countries.map((country) => country.id));
  const { minRate, maxRate } = config.trends;

  const problems: string[] = [];
  for (const id of rivalIds) if (!data.sports?.[id]) problems.push(`no trends for ${id}`);
  for (const [id, sport] of Object.entries(data.sports ?? {})) {
    if (!rivalIds.includes(id)) problems.push(`${id}: not a rival in sports.yaml`);
    for (const continent of CONTINENTS)
      if (!sport.continents?.[continent]) problems.push(`${id}: no row for ${continent}`);
    for (const key of Object.keys(sport.continents ?? {}))
      if (!CONTINENTS.includes(key)) problems.push(`${id}: "${key}" is not a continent`);
    for (const key of Object.keys(sport.countries ?? {}))
      if (!countryIds.has(key)) problems.push(`${id}: unknown country "${key}"`);
    const rows = Object.entries({ ...sport.continents, ...sport.countries });
    for (const [region, row] of rows) {
      const at = `${id}.${region}`;
      if (!Array.isArray(row) || row.length !== 4) {
        problems.push(`${at}: a row is [rate, source, years, reason]`);
        continue;
      }
      const [rate, source, years, reason] = row;
      if (typeof rate !== "number" || rate < minRate || rate > maxRate)
        problems.push(`${at}: rate ${rate} outside config trends (${minRate} to ${maxRate})`);
      if (source === "none") {
        if (rate !== 0) problems.push(`${at}: a rate of ${rate} with no source`);
      } else if (!SOURCE.test(source)) {
        problems.push(`${at}: source "${source}" is not survey:, proxy:, modeled on or none`);
      }
      if (!years || !reason) problems.push(`${at}: missing the years or the reason`);
    }
  }
  if (problems.length > 0)
    throw new Error(`build-sport-trends: ${problems.length} problem(s):\n${problems.join("\n")}`);

  const flow = (doc: Document, value: unknown) => {
    const node = doc.createNode(value);
    if (isMap(node)) node.flow = true;
    return node;
  };

  // sports.yaml: each rival's rates.
  const rivalNodes = (sportsDoc.get("rivals") as { items: YAMLMap[] }).items;
  for (const node of rivalNodes) {
    const sport = data.sports[String(node.get("id"))] as SportRows;
    const trends = sportsDoc.createNode({}) as YAMLMap;
    const rates = (rows: Record<string, Row>) =>
      Object.fromEntries(Object.entries(rows).map(([region, row]) => [region, row[0]]));
    trends.set("continents", flow(sportsDoc, rates(sport.continents)));
    if (Object.keys(sport.countries ?? {}).length > 0)
      trends.set("countries", flow(sportsDoc, rates(sport.countries ?? {})));
    node.set("trends", trends);
  }

  // sources.yaml: a source for every rate, before `markets`.
  const entry = (row: Row) =>
    flow(
      sourcesDoc,
      row[1] === "none"
        ? { estimate: NO_EVIDENCE }
        : { estimate: storedSource(row), note: `${row[2]}: ${row[3]}` },
    );
  const section = sourcesDoc.createNode({}) as YAMLMap;
  for (const id of rivalIds) {
    const sport = data.sports[id] as SportRows;
    const bySport = sourcesDoc.createNode({}) as YAMLMap;
    const regions = (rows: Record<string, Row>) => {
      const map = sourcesDoc.createNode({}) as YAMLMap;
      for (const [region, row] of Object.entries(rows)) map.set(region, entry(row));
      return map;
    };
    bySport.set("continents", regions(sport.continents));
    if (Object.keys(sport.countries ?? {}).length > 0)
      bySport.set("countries", regions(sport.countries ?? {}));
    section.set(id, bySport);
  }
  const root = sourcesDoc.contents as YAMLMap;
  if (root.has("trends")) {
    root.set("trends", section);
  } else {
    const pair = sourcesDoc.createPair("trends", section) as Pair<{
      commentBefore?: string;
      spaceBefore?: boolean;
    }>;
    if (pair.key) pair.key.spaceBefore = true;
    if (pair.key)
      pair.key.commentBefore =
        " Every trend rate in sports.yaml (GDD v1.47 topic 3, build plan 2.38 step 1), by sport then\n" +
        " region, written by scripts/build-sport-trends.ts from docs/data/sport-trends-data.yaml:\n" +
        ' the survey, proxy or modeled region it rests on, or "no evidence of change" (rate 0), and\n' +
        " a note of the years compared and the reason.";
    const at = root.items.findIndex(
      (item) => String((item.key as { value?: unknown })?.value) === "markets",
    );
    root.items.splice(at < 0 ? root.items.length : at, 0, pair as Pair);
  }

  return {
    sports: render(sportsDoc),
    sources: render(sourcesDoc),
    review: review(data, countries, names, config, sportsFile.otherSports.hardcoreShareByContinent),
  };
}

function review(
  data: Data,
  countries: Country[],
  names: { countries: Record<string, string>; sports: Record<string, string> },
  config: { worldChecks: { maxSportCulture: number } },
  otherByContinent: Record<string, number>,
): string {
  const H = data.halfLifeYears;
  const sportIds = Object.keys(data.sports);
  const multiplier = (rate: number, years: number) => {
    let m = 1;
    for (let y = 0; y < years; y++) m *= 1 + rate * 0.5 ** (y / H);
    return m;
  };
  const rowFor = (sport: SportRows, country: Country): Row =>
    sport.countries?.[country.id] ?? (sport.continents[country.continent] as Row);
  const pct = (rate: number) =>
    rate === 0 ? "0" : `${rate > 0 ? "+" : "−"}${(Math.abs(rate) * 100).toFixed(1)}%`;
  const millions = (n: number) => `${Math.round(n / 1e6).toLocaleString("en-US")}M`;
  const signedMillions = (n: number) =>
    `${n >= 0 ? "+" : "−"}${Math.round(Math.abs(n) / 1e6).toLocaleString("en-US")}M`;
  const regionName = (key: string) => CONTINENT_NAME[key] ?? names.countries[key] ?? key;
  const sportName = (id: string) => names.sports[id] ?? id;
  const cell = (text: string) => text.replace(/\|/g, "\\|");
  const fans = (id: string, years: number, only?: (country: Country) => boolean) => {
    const sport = data.sports[id] as SportRows;
    let total = 0;
    for (const country of countries) {
      const start = country.startingRivalFans?.[id];
      if (!start || (only && !only(country))) continue;
      const m = years === 0 ? 1 : multiplier(rowFor(sport, country)[0], years);
      total += (start.casual + start.hardcore) * country.population * m;
    }
    return total;
  };

  const out: string[] = [];
  const w = (text = "") => out.push(text);

  w("# Sport trends: review (GDD v1.47 topic 3 decision 3, build plan 2.38 step 1)");
  w();
  w(
    "*Approved by the designer 2026-12-06 (build plan 2.38 step 1) and built into `content/` by `scripts/build-sport-trends.ts`.*",
  );
  w(
    "*Generated from `docs/data/sport-trends-data.yaml` and `content/`: edit the data file and rerun the script, never this file.*",
  );
  w();
  w("## How to read it");
  w();
  w(
    "- **Rate**: the annual growth of a sport's fan share in a region at the campaign's start (2026). +2% means the share grows 2% of itself a year. One rate moves casual and hardcore alike. No trends for \"other sports\" or the player's sport.",
  );
  w(
    `- **The fade**: every rate halves every ${H} years (one half-life in config from step 4), so year *y* runs at rate × 0.5^(y/${H}). Over a whole campaign a trend acts like about ${(H / Math.LN2).toFixed(0)} years at its starting rate, never more.`,
  );
  w(
    "- **Regions** (decided 2026-12-06): one row per continent of `content/countries.yaml` for every sport; a country row overrides its continent where a source supports a distinct figure.",
  );
  w(
    '- **Sources**, in order: **survey** (repeated interest or participation surveys), **proxy** (attendance, TV audience or participation growth, named), **modeled on** (none used). A row with no evidence is 0, "no evidence of change"; a 0 with a source is a measured flat trend.',
  );
  w(
    "- Rates lie within config `trends` (−3% to +5%). Where a signal rose faster (seats in new arenas, league fan estimates from a small base) the row is damped and says so.",
  );
  w();

  w("## World fans under the half-life");
  w();
  w(
    "Today's figures are `content/countries.yaml` (2024 population held fixed, casual and hardcore fans together). The projection moves each country's shares by its row and nothing else: no rival competition, no player, no caps. It is the reference the `drift` experiment's world band (±25%) reads (step 4).",
  );
  w();
  w(
    "| Sport | Rows moving | Fans today | After 10 years | After 25 years | After 80 years | Change at 80 |",
  );
  w("|---|---:|---:|---:|---:|---:|---:|");
  for (const id of sportIds) {
    const sport = data.sports[id] as SportRows;
    const moving = Object.values({ ...sport.continents, ...sport.countries }).filter(
      (row) => row[0] !== 0,
    ).length;
    const today = fans(id, 0);
    const at = HORIZONS.map((years) => fans(id, years));
    w(
      `| ${sportName(id)} | ${moving} | ${millions(today)} | ${at.map(millions).join(" | ")} | ${pct((at[2] as number) / today - 1)} |`,
    );
  }
  w();
  w(
    `For one row: +1% fades to ×${multiplier(0.01, 80).toFixed(2)} after 80 years, +3% to ×${multiplier(0.03, 80).toFixed(2)}, +4% to ×${multiplier(0.04, 80).toFixed(2)}, −1% to ×${multiplier(-0.01, 80).toFixed(2)}.`,
  );
  w();

  interface Mover {
    sport: string;
    region: string;
    rate: number;
    today: number;
    change: number;
  }
  const movers: Mover[] = [];
  for (const id of sportIds) {
    const sport = data.sports[id] as SportRows;
    const overridden = new Set(Object.keys(sport.countries ?? {}));
    const add = (region: string, rate: number, only: (country: Country) => boolean) => {
      if (rate === 0) return;
      const today = fans(id, 0, only);
      movers.push({ sport: id, region, rate, today, change: fans(id, 80, only) - today });
    };
    for (const [key, row] of Object.entries(sport.countries ?? {}))
      add(key, row[0], (country) => country.id === key);
    for (const [key, row] of Object.entries(sport.continents))
      add(key, row[0], (country) => country.continent === key && !overridden.has(country.id));
  }
  const moverTable = (list: Mover[]) => {
    w("| Sport | Region | Rate | Fans today | Change after 80 years |");
    w("|---|---|---:|---:|---:|");
    for (const m of list)
      w(
        `| ${sportName(m.sport)} | ${regionName(m.region)} | ${pct(m.rate)} | ${millions(m.today)} | ${signedMillions(m.change)} |`,
      );
    w();
  };
  const rises = movers.filter((m) => m.change > 0).sort((a, b) => b.change - a.change);
  const falls = movers.filter((m) => m.change < 0).sort((a, b) => a.change - b.change);
  w("## The five largest rises and falls");
  w();
  w(
    "By fans gained or lost after 80 years (a continent row counts only its countries without a row of their own).",
  );
  w();
  w(`**Rises** (${rises.length} rows rise in all)`);
  w();
  moverTable(rises.slice(0, 5));
  const unshown = falls
    .slice(5)
    .map((m) => `${sportName(m.sport)} in ${regionName(m.region)} ${pct(m.rate)}`)
    .join(", ");
  w(`**Falls** (${falls.length} rows fall in all${unshown ? `; not shown: ${unshown}` : ""})`);
  w();
  moverTable(falls.slice(0, 5));

  const cap = config.worldChecks.maxSportCulture;
  const totals = countries.map((country) => {
    const other = country.otherHardcoreShare ?? otherByContinent[country.continent] ?? 0;
    let today = other;
    let later = other;
    for (const id of sportIds) {
      const start = country.startingRivalFans?.[id];
      if (!start) continue;
      today += start.hardcore;
      later += start.hardcore * multiplier(rowFor(data.sports[id] as SportRows, country)[0], 80);
    }
    return { id: country.id, today, later };
  });
  const nearCap = totals.filter((t) => t.later >= cap - 0.05).sort((a, b) => b.later - a.later);
  const listed = nearCap.map((t) => `${regionName(t.id)} (${t.later.toFixed(3)})`).join(", ");
  w("## Markets near the cap");
  w();
  w(
    `Total hardcore (the eight rivals plus "other sports", the player not counted) after 80 years of trends alone, against \`worldChecks.maxSportCulture\` (${cap}); within 0.05 of it: ${nearCap.length === 0 ? "**none**" : `**${listed}**`}; ${totals.some((t) => t.later > cap) ? "**some pass it**" : "none passes it"}. The five largest rises in total hardcore:`,
  );
  w();
  w("| Market | Total hardcore today | After 80 years |");
  w("|---|---:|---:|");
  for (const t of [...totals].sort((a, b) => b.later - b.today - (a.later - a.today)).slice(0, 5))
    w(`| ${regionName(t.id)} | ${t.today.toFixed(3)} | ${t.later.toFixed(3)} |`);
  w();

  const rows = sportIds.flatMap((id) => {
    const sport = data.sports[id] as SportRows;
    return [
      ...Object.values(sport.continents).map((row) => ({ row, continent: true })),
      ...Object.values(sport.countries ?? {}).map((row) => ({ row, continent: false })),
    ];
  });
  const count = (test: (r: { row: Row; continent: boolean }) => boolean) =>
    rows.filter(test).length;
  w("## Rows");
  w();
  w(
    `${rows.length} rows: ${count((r) => r.continent)} continent rows (${count((r) => r.continent && r.row[0] !== 0)} moving) and ${count((r) => !r.continent)} country overrides (${count((r) => !r.continent && r.row[0] !== 0)} moving). Sources: ${count((r) => r.row[1].startsWith("survey"))} survey, ${count((r) => r.row[1].startsWith("proxy"))} proxy, ${count((r) => r.row[1].startsWith("modeled"))} modeled, ${count((r) => r.row[1] === "none")} with no evidence (rate 0).`,
  );
  w();

  w("## Calls made (approved as recommended, 2026-12-06)");
  w();
  for (const call of CALLS) w(call);
  w();

  w("## By sport");
  w();
  for (const id of sportIds) {
    const sport = data.sports[id] as SportRows;
    w(`### ${sportName(id)}`);
    w();
    w("| Region | Rate | Source | Years | Reason |");
    w("|---|---:|---|---|---|");
    for (const continent of CONTINENTS) {
      const [rate, source, years, reason] = sport.continents[continent] as Row;
      w(
        `| ${regionName(continent)} | ${pct(rate)} | ${cell(source)} | ${years} | ${cell(reason)} |`,
      );
    }
    for (const [key, [rate, source, years, reason]] of Object.entries(sport.countries ?? {}))
      w(`| ↳ ${regionName(key)} | ${pct(rate)} | ${cell(source)} | ${years} | ${cell(reason)} |`);
    w();
  }

  w("## Sources checked in the research session");
  w();
  for (const [title, url] of LINKS) w(`- [${title}](${url})`);
  w();
  w(
    "Figures were read from these pages' reporting in the research session (2026-12-06); the damped rates are judgment read against them, not a computed ratio.",
  );
  return `${out.join("\n")}\n`;
}

/** The designer's calls at approval (2026-12-06), each as recommended. Figures as at approval. */
const CALLS = [
  "1. **India's soccer row stays at +3%.** It carries most of soccer's world gain (522M of 708M after 80 years) on thin evidence (one YouGov claim of about 19% a year, so 3% is already a cap); it is the best-sourced rise in Asia.",
  "2. **The damping stands.** Where the signal was seats sold or a league's own estimate, the rate is lower than the signal (US soccer 6% → 4%, Japan basketball 8% → 4%, KBO 5% → 3%, Mexico NFL 8% → 2%, Germany NFL 4% → 3%, Australia NRL 5% → 3%, India soccer 19% → 3%). No formula fits: too few surveys.",
  "3. **The United States nears the cap** (total hardcore 0.541 → 0.713 on trends alone, against 0.75). The rates stay; step 4 measures it with rival competition, and if the cap binds, US soccer drops to +3%.",
  "4. **The zeros stand for this step.** No source was found for West Indies cricket's decline, Taiwan's CPBL, Philippine or Chinese basketball, MMA in Asia, US rugby, the NFL in Brazil or the Pacific islands. A later time-boxed pass can add rows without changing the format.",
  "5. **Canada's soccer and basketball rows (+1.5% each) stay**, read from one survey's split by age; Angus Reid's repeated poll keeps hockey flat.",
  "6. **Japanese baseball stays at −1%**: the fan surveys outrank the record gates.",
  "7. **US American football stays at −0.5%**: Gallup's August 2026 low was an off-season poll, but only 20% of 18–34s pick it.",
  "8. **The half-life is 25 years**, going to config in step 4.",
  "9. **The projection is a reference, not a forecast**: population held at 2024's, no interaction, no caps.",
];

const LINKS: [string, string][] = [
  [
    "Gallup, football retains dominant position (Dec 2023 trend table)",
    "https://news.gallup.com/poll/610046/football-retains-dominant-position-favorite-sports.aspx",
  ],
  [
    "Gallup, football top sport, soccer inching up (Aug 2026)",
    "https://news.gallup.com/poll/714281/football-top-sport-soccer-inching.aspx",
  ],
  [
    "MLS, all-time record for regular-season attendance (2024)",
    "https://www.mlssoccer.com/news/major-league-soccer-sets-all-time-record-for-regular-season-attendance",
  ],
  [
    "Korea JoongAng Daily, KBO single-season attendance record (2025)",
    "https://www.koreajoongangdaily.com/sports/kbo-smashes-singleseason-attendance-record-out-of-the-park/12905614",
  ],
  [
    "WBSC, pro baseball attendance 2015 (KBO 7.36M, NPB 24.2M)",
    "https://www.wbsc.org/news/pro-baseball-leagues-open-2016-seasons-worldwide-approx-150-million-fans-expected",
  ],
  [
    "NPB, record Central and Pacific League attendance (2025)",
    "https://npb.jp/news/detail/20251001_02.html",
  ],
  [
    "Jiji, pro baseball fans down 1.79 million (Mitsubishi UFJ Research and Macromill, 2022)",
    "https://sp.m.jiji.com/english/show/22760",
  ],
  [
    "Nielsen Sports, Japan fan insight report (2023)",
    "https://www.nielsen.com/news-center/2023/nielsen-sports-releases-fan-insight-report-profiling-japans-xx-sport-fans",
  ],
  [
    "B.League, season report 2024-25",
    "https://www.bleague.jp/files/user/SEASON%20REPORT2024-25_fix.pdf",
  ],
  [
    "Tenngrand, B.League attendance 2025-26",
    "https://tenngrand.com/b-league-basketball-how-japan-built-one-of-asias-most-ambitious-domestic-competitions/",
  ],
  [
    "EuroLeague, regular-season attendance reaches new highs (2023-24)",
    "https://www.euroleaguebasketball.net/euroleague/news/euroleague-regular-season-attendance-reaches-new-highs",
  ],
  [
    "EuroLeague, regular-season attendance sets new record (2024-25)",
    "https://www.euroleaguebasketball.net/news/euroleague-regular-season-attendance-sets-new-record",
  ],
  [
    "NBA Africa, increased viewership in Africa (2023-24)",
    "https://africa.nba.com/media/increased-viewership-in-africa-during-2023-24-season",
  ],
  [
    "China Daily, Chinese Super League attendance (2024)",
    "https://www.chinadaily.com.cn/a/202502/04/WS67a16f4ca310a2ab06eaa0aa_2.html",
  ],
  [
    "DT Next, YouGov study of the Indian Super League (2019)",
    "https://www.dtnext.in/news/sports/isl-revolutionises-how-india-perceives-football-says-study",
  ],
  [
    "Outlook India, ISL 2019-20 viewership +51%",
    "https://www.outlookindia.com/sports/sports-news-isl-2019-20-viewership-records-a-51-per-cent-growth-news-349793",
  ],
  [
    "Football Australia, record participation in 2024",
    "https://footballaustralia.com.au/news/record-participation-numbers-2024-reflect-growth-australian-football",
  ],
  [
    "Axios, Major League Cricket's debut (2023)",
    "https://axios.com/2023/07/28/cricket-major-league-us-mlc",
  ],
  [
    "S&P Global, NFL fans profiled (2024)",
    "https://www.spglobal.com/market-intelligence/en/news-insights/research/nfl-football-fans-profiled",
  ],
  [
    "The Local, the NFL's fans in Germany (2023)",
    "https://www.thelocal.de/20231113/18-million-fans-why-is-the-nfl-so-popular-in-germany",
  ],
  [
    "Philadelphia Inquirer, Germany passes the UK in avid NFL fans (2023)",
    "https://www.inquirer.com/eagles/eagles-fans-germany-nfl-international-20230914",
  ],
  [
    "Sports Illustrated, the NFL in Mexico",
    "https://www.si.com/nfl/mexico-city-nfl-most-untapped-international-market-digital-cover",
  ],
  [
    "NPR, Latino fans and the NFL (2024)",
    "https://www.npr.org/2024/12/21/g-s1-38443/latinos-growing-fanbase-nfl",
  ],
  [
    "CTV News, Narrative Research 2024 sport to watch in Canada",
    "https://ctvnews.ca/sports/canada-s-favourite-sport-to-watch-is-hockey-survey-shows-1.6859143",
  ],
  [
    "Angus Reid Institute, NHL playoffs and national unity (2025)",
    "https://angusreid.org/nhl-playoffs-canadian-unity-2025/",
  ],
  [
    "Front Office Sports, NHL record growth (2023-24)",
    "https://frontofficesports.com/nhl-seeing-record-growth-but-bettman-taps-brakes-on-expansion/",
  ],
  [
    "Roy Morgan, NRL supporters (June 2019)",
    "https://www.roymorgan.com/findings/8128-nrl-supporters-june-2019-201909130701",
  ],
  [
    "Roy Morgan, NRL supporters (June 2024)",
    "https://www.roymorgan.com/findings/9681-nrl-supporters-june-2024",
  ],
  [
    "NZ Herald, community rugby registrations (2024)",
    "https://nzherald.co.nz/nz/community-rugby-sees-increase-in-diversity-with-record-number-of-female-players/DB64KTXWBJHE7ECQOO7WAWMENA",
  ],
  [
    "NZ Rugby, Future of Rugby Clubs final report",
    "https://nzrugby.co.nz/assets/Future-of-Rugby-Clubs-Final-Report.pdf",
  ],
  [
    "England Rugby, adult male competitions from 2022-23",
    "https://englandrugby.com/follow/news-and-media/adult-male-future-competitions-structure-from-season-202223",
  ],
  [
    "AP via ClickOnDetroit, Japan's top rugby competition grows (2024)",
    "https://www.clickondetroit.com/sports/2024/05/16/japans-top-rugby-competition-bucks-trends-continues-to-grow-as-the-game-faces-headwinds-elsewhere/",
  ],
  [
    "World Rugby, South America membership and growth",
    "https://www.world.rugby/organisation/membership/south-america",
  ],
  ["MMAHive, the UFC's growth markets (Nielsen 2014-2016)", "https://www.mmahive.com/?p=4537"],
  [
    "UMass Lowell, MMA and boxing poll (2017)",
    "https://www.uml.edu/research/public-opinion/polls/2017/mma.aspx",
  ],
  [
    "MMAPayout, Scarborough boxing and UFC avid fans (2013)",
    "https://mmapayout.com/2013/05/11/survey-shows-popularity-of-boxing-and-ufc",
  ],
  [
    "Statista, interest in combat sports in the US (May 2023)",
    "https://www.statista.com/statistics/1122538/ufc-interest-gender/",
  ],
];

/** Reads the inputs from disk (`root` defaults to the working directory). */
export function readInputs(root = "."): TrendInputs {
  const read = (path: string) => readFileSync(`${root}/${path}`, "utf8");
  return {
    data: read(PATHS.data),
    sports: read(PATHS.sports),
    sources: read(PATHS.sources),
    countries: read(PATHS.countries),
    names: read(PATHS.names),
    config: read(PATHS.config),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let outputs: TrendOutputs;
  try {
    outputs = buildSportTrends(readInputs());
  } catch (error) {
    console.error(`${(error as Error).message}\nnothing written`);
    process.exit(1);
  }
  writeFileSync(PATHS.sports, outputs.sports);
  writeFileSync(PATHS.sources, outputs.sources);
  writeFileSync(PATHS.review, outputs.review);
  console.log(`wrote ${PATHS.sports}, ${PATHS.sources} and ${PATHS.review}`);
}
