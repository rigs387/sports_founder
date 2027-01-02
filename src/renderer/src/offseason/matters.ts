import type { TurnSnapshot } from "../../../sim";

// What the offseason's pages hold this year (GDD v1.64), worked out once a snapshot: for every matter,
// whether it needs an answer, can be acted on, or only says how it stands, and the line that says so.
// Pure: no React, so the tests and Next Turn read it too.

/** The pages after the first, in order, each with its matters. */
export const PAGES = [
  { id: "league", matters: ["agreement", "stars", "youth", "rules", "elite"] },
  { id: "money", matters: ["deals", "tickets", "venue", "home"] },
  { id: "world", matters: ["promotions", "budget", "directors", "championship"] },
] as const;

export type PageId = (typeof PAGES)[number]["id"];
export type MatterId = (typeof PAGES)[number]["matters"][number];
/** `now`: Next Turn waits for an answer. `can`: something can be done. `quiet`: nothing to do. */
export type MatterState = "now" | "can" | "quiet";

export interface Matter {
  id: MatterId;
  state: MatterState;
  /** The line's words, under `offseason.lines.<id>` in the locale file. */
  line: string;
  vars: Record<string, number | string>;
  /** A country the line names; the screen fills in its name. */
  countryId?: string;
}

/** Long lists on a page show this many lines before "Show all". */
export const LIST_SHOWN = 3;

export const pageOf = (id: MatterId): PageId =>
  PAGES.find((page) => (page.matters as readonly MatterId[]).includes(id))?.id ?? "league";

type Said = Omit<Matter, "id">;
const say = (
  state: MatterState,
  line: string,
  vars: Matter["vars"] = {},
  countryId?: string,
): Said => ({ state, line, vars, countryId });

function agreement({ agreement }: TurnSnapshot): Said {
  if (agreement.talksOpen && agreement.ask)
    return say("now", agreement.throughSeason === null ? "first" : "ask", {
      share: agreement.ask.share,
    });
  if (!agreement.formed) return say("quiet", "none");
  return agreement.throughSeason === null
    ? say("quiet", "later")
    : say("quiet", "until", { season: agreement.throughSeason });
}

function stars({ flagship }: TurnSnapshot): Said {
  const { slots, used } = flagship.backing;
  if (flagship.stars.length === 0) return say("quiet", "none");
  if (flagship.stars.some((star) => star.backing === null && star.backBlocker === null))
    return say("can", "open", { free: slots - used, slots });
  return used >= slots ? say("quiet", "full", { count: used }) : say("quiet", "blocked");
}

function youth({ youth }: TurnSnapshot): Said {
  const risky = youth.filter((row) => row.risk).length;
  if (risky > 0) return say("can", "risk", { count: risky });
  const open = youth.filter(
    (row) => row.operated && !row.building && row.terms !== null && row.blocker === null,
  ).length;
  if (open > 0) return say("can", "open", { count: open });
  const building = youth.filter((row) => row.building).length;
  return building > 0 ? say("quiet", "building", { count: building }) : say("quiet", "none");
}

function rules({ rules, flagship }: TurnSnapshot): Said {
  if (rules.amendedThisYear) return say("quiet", "done");
  const due = flagship.deals.signed.some((deal) => deal.ruleDueNow && deal.ruleOpen);
  return say("can", due ? "due" : "open");
}

function elite({ elite }: TurnSnapshot): Said {
  const { held, notice } = elite.flagship;
  return say("quiet", held ? (notice ? "notice" : "held") : "out", {
    rank: elite.flagship.rank ?? 0,
    places: elite.places,
  });
}

function deals({ flagship }: TurnSnapshot): Said {
  const { slots, offers, signed } = flagship.deals;
  const open = slots.filter(
    (slot) =>
      slot.dealId === null &&
      offers.some((offer) => offer.slot === slot.slot && offer.position === slot.position),
  ).length;
  if (open > 0) return say("can", "open", { count: open });
  return signed.length > 0
    ? say("quiet", "signed", { count: signed.length })
    : say("quiet", "none");
}

const seatOf = (snapshot: TurnSnapshot) =>
  snapshot.countries.find((country) => country.countryId === snapshot.flagship.countryId);

function tickets(snapshot: TurnSnapshot): Said {
  const { tickets } = snapshot.flagship;
  const full = (seatOf(snapshot)?.league?.venue.turnedAway ?? 0) > 0;
  return say(
    tickets.blocker === null ? "can" : "quiet",
    `${tickets.pending ?? tickets.stance}${full ? "Full" : ""}`,
  );
}

function venue(snapshot: TurnSnapshot): Said {
  const league = seatOf(snapshot)?.league;
  const { terms, blocker } = snapshot.flagship.venue;
  if (!league) return say("quiet", "none");
  if (league.venue.building)
    return say("quiet", "building", {
      level: league.venue.building.level,
      season: league.venue.building.opensSeason,
    });
  if (terms === null) return say("quiet", "top");
  return blocker === null
    ? say("can", "open", { level: terms.level, price: terms.price })
    : say("quiet", "short", { level: terms.level, price: terms.price, cash: league.cash });
}

function home({ culture, flagship }: TurnSnapshot): Said {
  return culture.naming !== null
    ? say("can", "naming")
    : say("quiet", "here", {}, flagship.pendingCountryId ?? flagship.countryId);
}

function promotions({ countries }: TurnSnapshot): Said {
  const ready = countries.filter(
    (country) => country.league?.actions.promoteLeague.blocker === null,
  );
  return ready.length > 0 ? say("can", "open", { count: ready.length }) : say("quiet", "none");
}

function budget({ budget }: TurnSnapshot): Said {
  const unpaid = budget.carried.filter((league) => league.unpaid > 0).length;
  if (unpaid > 0) return say("can", "unpaid", { count: unpaid });
  if (budget.warning !== null) return say("can", "warning");
  if (budget.waiting.some((league) => league.affordable))
    return say("can", "waiting", { count: budget.waiting.length });
  if (budget.program.open && budget.program.blocker === null) return say("can", "program");
  if (budget.waiting.length > 0) return say("quiet", "waiting", { count: budget.waiting.length });
  return budget.carried.length > 0
    ? say("quiet", "support", { count: budget.carried.length })
    : say("quiet", "none");
}

function directors({ directors, countries }: TurnSnapshot): Said {
  const { serving, candidates } = directors;
  if (serving.length === 0) return say("quiet", "none");
  const replaceable = candidates.some(
    (entry) =>
      entry.options.length > 0 &&
      (countries.find((country) => country.countryId === entry.countryId)?.league?.cash ?? 0) >=
        entry.severance,
  );
  return say(replaceable ? "can" : "quiet", "serving", { count: serving.length });
}

function championship({ worldChampionship: cup }: TurnSnapshot): Said {
  if (cup.canPick && (cup.usual !== null || cup.canCallOff))
    return say("now", "bids", { count: cup.bids.length });
  if (cup.founded === null) {
    if (cup.blocker === null) return say("can", "found", { price: cup.price });
    return cup.teams < cup.teamsNeeded
      ? say("quiet", "teams", { count: cup.teams, needed: cup.teamsNeeded })
      : say("quiet", "price", { price: cup.price });
  }
  if (cup.hostId !== null) return say("quiet", "host", { year: cup.nextYear ?? 0 }, cup.hostId);
  return cup.nextYear === null
    ? say("quiet", "founded")
    : say("quiet", "next", { year: cup.nextYear });
}

const READ: Record<MatterId, (snapshot: TurnSnapshot) => Said> = {
  agreement,
  stars,
  youth,
  rules,
  elite,
  deals,
  tickets,
  venue,
  home,
  promotions,
  budget,
  directors,
  championship,
};

/** Every matter, in the order of the pages. */
export function offseasonMatters(snapshot: TurnSnapshot): Matter[] {
  return PAGES.flatMap((page) => page.matters.map((id) => ({ id, ...READ[id](snapshot) })));
}

/** The matters Next Turn waits for (GDD v1.64): those it would otherwise settle without the player. */
export function needAnswer(snapshot: TurnSnapshot): MatterId[] {
  if (!snapshot.offseasonOpen || snapshot.outcome) return [];
  return [
    ...(agreement(snapshot).state === "now" ? (["agreement"] as const) : []),
    ...(championship(snapshot).state === "now" ? (["championship"] as const) : []),
  ];
}
