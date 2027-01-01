import { nextFloat, type Rng, restoreRng, saveRng } from "./rng";
import type {
  BroadcasterKind,
  ChampionshipDeals,
  ChampionshipDraw,
  ChampionshipOffer,
  ChampionshipOffers,
  GameState,
  SponsorKind,
  World,
} from "./types";

// The World Championship's own deals (GDD v1.58 item 10): a broadcaster and a main sponsor, signed with
// the host. Every broadcaster pays a share of the tournament's cost and asks for something else:
// the pay channel halves casual gains, the network picks the prime-time matches, the regional one
// lifts one continent over the rest, and the public one, always there, pays least and asks nothing.
// A sponsor's better money waits for something delivered in the tournament. Each offer but the public
// broadcaster's can be asked for more once: they agree, or they are gone.

/** What one draw offers: the public broadcaster and two others, and every kind of sponsor. */
export function drawOffers(world: World, teams: readonly string[], rng: Rng): ChampionshipOffers {
  const { topSeeds } = world.config.worldChampionship;
  const others: BroadcasterKind[] = ["pay", "network", "regional"];
  others.splice(Math.floor(nextFloat(rng) * others.length), 1);
  const pick = <T>(list: readonly T[]) => list[Math.floor(nextFloat(rng) * list.length)];
  const continents = new Set(
    teams.map((id) => world.countries.find((country) => country.id === id)?.continent ?? ""),
  );
  return {
    broadcasters: [...others, "public" as const].map((kind) => ({ kind, asked: null })),
    region: pick([...continents]) ?? "",
    sponsors: (["safe", "screen", "drama"] as const).map((kind) => ({ kind, asked: null })),
    sponsorCountryId: pick(teams.slice(0, topSeeds)) ?? teams[0] ?? "",
  };
}

/** What an offer pays for a tournament at this price, before or after it was asked for more. */
export function offerWorth(
  world: World,
  offer: ChampionshipOffer<BroadcasterKind | SponsorKind>,
  price: number,
  raised = offer.asked === "raised",
): number {
  const { shares, ask } = world.config.worldChampionship.deals;
  return shares[offer.kind] * price * (raised ? 1 + ask.raise : 1);
}

/** The offer of a kind still on the table, or null. */
export function offerOf(
  offers: ChampionshipOffers | null,
  kind: BroadcasterKind | SponsorKind,
): ChampionshipOffer<BroadcasterKind | SponsorKind> | null {
  const all = offers ? [...offers.broadcasters, ...offers.sponsors] : [];
  return all.find((offer) => offer.kind === kind && offer.asked !== "left") ?? null;
}

/** Why an offer cannot be asked for more, or null when it can. */
export function dealAskBlocker(
  state: GameState,
  kind: BroadcasterKind | SponsorKind,
): "none" | "asked" | "public" | null {
  const offer = offerOf(state.worldChampionship.offers, kind);
  if (!offer) return "none";
  if (kind === "public") return "public";
  return offer.asked === null ? null : "asked";
}

/** Asks an offer for more, once (checked by the caller): they agree, or they leave. */
export function askMore(
  state: GameState,
  world: World,
  kind: BroadcasterKind | SponsorKind,
): GameState {
  const championship = state.worldChampionship;
  const { offers } = championship;
  if (!offers) return state;
  const rng = restoreRng(championship.rng);
  const { chance } = world.config.worldChampionship.deals.ask;
  const asked = nextFloat(rng) < chance ? ("raised" as const) : ("left" as const);
  const answer = <K extends string>(list: ChampionshipOffer<K>[]) =>
    list.map((offer) => ((offer.kind as string) === kind ? { ...offer, asked } : offer));
  return {
    ...state,
    worldChampionship: {
      ...championship,
      rng: saveRng(rng),
      offers: {
        ...offers,
        broadcasters: answer(offers.broadcasters),
        sponsors: answer(offers.sponsors),
      },
    },
  };
}

/** The deals as signed for a tournament at this price. With no offers, the public broadcaster's. */
export function signedDeals(
  offers: ChampionshipOffers | null,
  world: World,
  price: number,
  broadcaster: BroadcasterKind,
  sponsor: SponsorKind | null,
): ChampionshipDeals {
  const shown = offerOf(offers, broadcaster) ?? { kind: "public" as const, asked: null };
  const backer = sponsor === null ? null : offerOf(offers, sponsor);
  return {
    broadcaster: {
      kind: shown.kind as BroadcasterKind,
      region: shown.kind === "regional" ? (offers?.region ?? null) : null,
      cash: offerWorth(world, shown, price),
    },
    sponsor: backer && {
      kind: backer.kind as SponsorKind,
      countryId: backer.kind === "screen" ? (offers?.sponsorCountryId ?? null) : null,
      cash: offerWorth(world, backer, price),
    },
  };
}

/** What the deals take off the bill at once: the broadcaster's money and a safe sponsor's. */
export const paidAtOnce = ({ broadcaster, sponsor }: ChampionshipDeals) =>
  broadcaster.cash + (sponsor?.kind === "safe" ? sponsor.cash : 0);

/** How far the broadcaster carries a tournament's casual gains in a country. */
export function casualReach(world: World, deals: ChampionshipDeals, countryId: string): number {
  const { reach } = world.config.worldChampionship.deals;
  const { kind, region } = deals.broadcaster;
  if (kind === "pay") return reach.pay;
  if (kind !== "regional") return 1;
  const home = world.countries.find((country) => country.id === countryId)?.continent;
  return home === region ? reach.region : reach.elsewhere;
}

/** How many times as many fans a one-sided prime-time match loses. */
export const lossReach = (world: World, { broadcaster }: ChampionshipDeals) =>
  broadcaster.kind === "network" ? world.config.worldChampionship.deals.networkLoss : 1;

/** The match the network puts in prime time: the one between the biggest countries. */
export function networkPick(world: World, matches: readonly (readonly string[])[]): number {
  const people = (ids: readonly string[]) =>
    ids.reduce(
      (sum, id) => sum + (world.countries.find((country) => country.id === id)?.population ?? 0),
      0,
    );
  const sizes = matches.map(people);
  return sizes.indexOf(Math.max(...sizes));
}

/** How much of what the sponsor waits for has been delivered: prime-time matches that count. */
export function sponsorCount(draw: ChampionshipDraw): number {
  const { sponsor } = draw.deals;
  if (!sponsor || sponsor.kind === "safe") return 0;
  return [...draw.groups.map((group) => group.matches), ...draw.rounds]
    .flat()
    .filter(
      (match) =>
        match.primeTime !== null &&
        (sponsor.kind === "screen"
          ? match.a === sponsor.countryId || match.b === sponsor.countryId
          : match.kind === "close" || match.kind === "upset"),
    ).length;
}

/** What the sponsor pays when the tournament is over: nothing unless it was delivered. */
export function sponsorOwes(draw: ChampionshipDraw, world: World): number {
  const { sponsor } = draw.deals;
  if (!sponsor || sponsor.kind === "safe") return 0;
  return sponsorCount(draw) >= world.config.worldChampionship.deals.deliver[sponsor.kind]
    ? sponsor.cash
    : 0;
}
