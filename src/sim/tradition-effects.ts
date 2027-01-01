import { heldStrength, living, namedGrounds, weakClub } from "./culture";
import { shrineWeights } from "./hall-of-fame";
import { type GameState, PLAYER_INDEX, type Tradition, type World } from "./types";

// What traditions do (GDD v1.60, build plan 2.52): one thing of its own for each kind, and a count of
// what it has brought. A derby wins casual fans where it is followed and fills the seat league's
// grounds; a famous ground keeps hardcore fans; a chant wins them wherever it is sung; a curse costs
// them until it is lifted. The protection of hardcore fans (aging and rival poaching) is shared out
// between a country's own name for the sport, its famous ground and the Hall of Fame.

/** One tradition's part in one country's quarter: what it adds to a rate, for the record. */
export interface TraditionPart {
  id: number;
  index: number;
  kind: "casual" | "hardcore" | "kept" | "cursed";
  unit: number;
}

export interface TraditionPulls {
  /** Multiply the player's conversion, by country (content order). */
  casual: number[];
  hardcore: number[];
  /** How much of the protection is in place, 0–1. */
  shelter: number[];
  /** What a curse adds to the aging of hardcore fans. */
  curse: number[];
  parts: TraditionPart[];
}

/** A derby's pull as a multiple of its plain one: a weekend of its own while both clubs are good. */
function derbyLift(state: Pick<GameState, "flagship">, world: World, derby: Tradition): number {
  const { lift, apart } = world.config.culture.stories.derby;
  if (derby.mode === "apart") return apart;
  const last = state.flagship.seasons.at(-1);
  const good = !last || weakClub(derby, last, world) === null;
  return derby.mode === "weekend" && good ? lift : 1;
}

/** What the derby at the seat adds to its league's income, less what its weekend costs. */
export function derbyIncome(state: Pick<GameState, "culture" | "flagship">, world: World): number {
  const derby = state.culture.traditions.find(
    (t) => t.type === "derby" && living(t) && t.countryId === state.flagship.countryId,
  );
  if (!derby) return 0;
  const { income } = world.config.culture.derby;
  const cost = derby.mode === "weekend" ? world.config.culture.stories.derby.weekend : 0;
  return derby.strength * income * derbyLift(state, world, derby) - cost;
}

/** Every tradition's effect this quarter. */
export function traditionPulls(
  state: Pick<
    GameState,
    "culture" | "flagship" | "growthNodes" | "growth" | "hallOfFame" | "countries"
  >,
  world: World,
): TraditionPulls {
  const { chant, curse, derby, shelter, stories } = world.config.culture;
  const none = () => world.countries.map(() => 0);
  const casual = none();
  const hardcore = none();
  const sheltered = none();
  const cursed = none();
  const parts: TraditionPart[] = [];
  const add = (list: number[], t: Tradition, kind: TraditionPart["kind"] | null, units: number[]) =>
    units.forEach((unit, index) => {
      if (unit === 0) return;
      list[index] = (list[index] ?? 0) + unit;
      if (kind) parts.push({ id: t.id, index, kind, unit });
    });
  const named = namedGrounds(state.flagship);
  for (const t of state.culture.traditions) {
    if (!living(t)) continue;
    const held = (factor: number) => heldStrength([t], state, world).map((s) => s * factor);
    const home = (factor: number) =>
      world.countries.map((country) => (country.id === t.countryId ? factor : 0));
    switch (t.type) {
      case "derby":
        add(casual, t, "casual", held(derby.casual * derbyLift(state, world, t)));
        break;
      case "venue": {
        // A sponsor's name on the ground cuts it while the deal pays (GDD v1.28).
        const cut = t.clubIds.some((id) => named.has(id))
          ? 1 - world.config.flagship.deals.namingRights.shelterCut
          : 1;
        add(sheltered, t, "kept", held(shelter.venue * cut));
        break;
      }
      case "nationalName":
        add(sheltered, t, null, held(shelter.nationalName));
        break;
      case "chant": {
        // Sung as loud abroad as at home; a commercial is heard wherever the sport has fans.
        const loud = t.strength * chant.hardcore * (t.mode === "song" ? stories.chant.song : 1);
        add(
          hardcore,
          t,
          "hardcore",
          world.countries.map((country) => (t.followers.includes(country.id) ? loud : 0)),
        );
        if (t.mode === "advert")
          add(
            casual,
            t,
            null,
            state.countries.map((country) =>
              (country.fans[PLAYER_INDEX]?.casual ?? 0) > 0 ? stories.chant.heard - 1 : 0,
            ),
          );
        break;
      }
      case "curse": {
        const cost = t.mode === "sold" ? stories.curse.soldCost : 1;
        add(cursed, t, "cursed", home(t.strength * curse.turnoverPenalty * cost));
        const seen =
          t.mode === "sold" ? stories.curse.sold : t.mode === "invited" ? stories.curse.watched : 1;
        add(casual, t, null, home(seen - 1));
        break;
      }
    }
  }
  const shrine = shrineWeights(state, world);
  return {
    casual: casual.map((unit) => 1 + unit),
    hardcore: hardcore.map((unit) => 1 + unit),
    shelter: sheltered.map((share, i) =>
      Math.min(1, share + shelter.hall * Math.min(1, (shrine[i] ?? 0) / shelter.hallFull)),
    ),
    curse: cursed,
    parts,
  };
}

/** How much of the player's hardcore loss to aging, poaching and reclaim remains. */
export function traditionShelter(level: number, world: World, curse = 0) {
  const { turnoverCut, poachCut } = world.config.culture;
  return { turnover: (1 - turnoverCut * level) * (1 + curse), poaching: 1 - poachCut * level };
}

/** What moved in one country this quarter, for the traditions' record. */
export interface QuarterFlows {
  casualGain: number;
  hardcoreGain: number;
  poached: number;
  agedOut: number;
  /** The shares of casual and hardcore fans who drift away in a quarter. */
  casualFade: number;
  hardcoreFade: number;
}

/**
 * Counts what each tradition brought this quarter. A fan counted fades like any other, so the number is
 * how many more there are (or fewer, for a curse) than without it.
 */
export function creditTraditions(
  state: GameState,
  world: World,
  pulls: TraditionPulls,
  flows: readonly (QuarterFlows | undefined)[],
  seatIncome: number,
): GameState["culture"] {
  const { turnoverCut, poachCut } = world.config.culture;
  const brought = new Map<number, { fans: number; fade: number }>();
  for (const part of pulls.parts) {
    const flow = flows[part.index];
    if (!flow) continue;
    const level = pulls.shelter[part.index] ?? 0;
    const cursed = pulls.curse[part.index] ?? 0;
    const fans = {
      casual: (flow.casualGain / (pulls.casual[part.index] ?? 1)) * part.unit,
      hardcore: (flow.hardcoreGain / (pulls.hardcore[part.index] ?? 1)) * part.unit,
      kept:
        part.unit *
        ((flow.agedOut * turnoverCut) / (1 - turnoverCut * level) +
          (flow.poached * poachCut) / (1 - poachCut * level)),
      cursed: -(flow.agedOut / (1 + cursed)) * part.unit,
    }[part.kind];
    const known = brought.get(part.id);
    brought.set(part.id, {
      fans: (known?.fans ?? 0) + fans,
      fade: known?.fade ?? (part.kind === "casual" ? flow.casualFade : flow.hardcoreFade),
    });
  }
  const share = derbyIncome(state, world);
  return {
    ...state.culture,
    traditions: state.culture.traditions.map((t) => {
      const seat = t.type === "derby" && living(t) && t.countryId === state.flagship.countryId;
      const won = brought.get(t.id);
      if (!won && !seat) return t;
      const fans = won?.fans ?? 0;
      const income = seat ? (seatIncome / (1 + share)) * share : 0;
      const { brought: so } = t;
      return {
        ...t,
        brought: {
          fans: so.fans * (1 - (won?.fade ?? 0)) + fans,
          income: so.income + income,
          now: { fans: so.now.fans + fans, income: so.now.income + income },
          last: so.last,
        },
      };
    }),
  };
}
