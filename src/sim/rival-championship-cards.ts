import type { EventState } from "./events-state";
import { takesNoSlot } from "./star-cards";
import { type GameState, type Landmark, PLAYER_INDEX, type World } from "./types";

// Rivals' world championships as news (GDD v1.17, v1.45 topic 4). A full-size championship (the
// sport's pinnacle) is the big `rival-championship` card in a moment slot; a half-size one (a
// sport whose pinnacle is a domestic league) the minor `rival-championship-minor`, with no slot.
// Each is told in the player's biggest market where that sport has fans; with none, there is no
// card, and the lift happens all the same. Several can start in one quarter (2027 has cricket's
// and rugby's): each is told.

/** The player's biggest market where `sportId` has fans, or null when it has none anywhere. */
export function championshipMarket(state: GameState, sportId: string): string | null {
  const sport = state.sports.findIndex((s) => s.id === sportId);
  if (sport < 0) return null;
  let best: { countryId: string; fans: number } | null = null;
  for (const country of state.countries) {
    const theirs = country.fans[sport];
    if (!theirs || theirs.casual + theirs.hardcore <= 0) continue;
    const mine = country.fans[PLAYER_INDEX];
    const fans = (mine?.casual ?? 0) + (mine?.hardcore ?? 0);
    // Ties keep the content's country order, so the pick never depends on anything else.
    if (best === null || fans > best.fans) best = { countryId: country.countryId, fans };
  }
  return best?.countryId ?? null;
}

/** Who won the edition that started at `quarter`, its MVP and the ground it made famous. */
function championOf(state: GameState, sportId: string, quarter: number) {
  const { championships, active, past } = state.rivalStars;
  const edition = championships.find((e) => e.sportId === sportId && e.quarter === quarter);
  const mvp = edition && [...active, ...past].find((star) => star.id === edition.mvpId);
  if (!edition || !mvp) return null;
  const born = state.rivalTraditions.list.find(
    (t) => t.moment === "home" && t.sportId === sportId && t.bornQuarter === quarter,
  );
  return {
    countryId: edition.championId,
    mvp: mvp.name,
    ...(edition.final && {
      final: { ...edition.final, home: edition.hostId === edition.championId },
    }),
    ...(born && { born: { moment: born.moment, name: born.name } }),
  };
}

/**
 * Offers the championship moments the recent landmarks call for, oldest first. Full-size ones
 * take a moment slot, `slots` of which are left; a full one with no slot left is not told.
 */
export function offerRivalChampionshipCards(
  state: GameState,
  world: World,
  recent: readonly Landmark[],
  events: EventState,
  slots: number,
): EventState {
  const cards = world.events.cards.filter((c) => c.trigger === "rivalTournament");
  const pending = [...events.pending];
  let nextId = events.nextId;
  let left = slots;
  for (const landmark of recent) {
    if (landmark.kind !== "rivalTournament") continue;
    const tournament = world.config.rivalAI.tournaments.find((t) => t.sportId === landmark.sportId);
    if (!tournament) continue;
    const card = cards.find((c) => (tournament.weight === "half") === (c.weight === "minor"));
    if (!card || state.ppTier < card.minTier || state.quarter < card.minQuarter) continue;
    const slot = !takesNoSlot(card);
    if (slot && left <= 0) continue;
    const countryId = championshipMarket(state, landmark.sportId);
    const country = state.countries.find((c) => c.countryId === countryId);
    const fans = country?.fans[PLAYER_INDEX];
    if (!country || !fans) continue;
    if (slot) left -= 1;
    const winner = championOf(state, landmark.sportId, landmark.quarter - 1);
    pending.push({
      id: nextId++,
      templateId: card.id,
      countryId: country.countryId,
      turn: state.turn,
      quarter: landmark.quarter,
      facts: {
        casual: fans.casual,
        hardcore: fans.hardcore,
        leagueTier: country.league?.tier ?? null,
        health: country.league?.health ?? null,
        rivalId: landmark.sportId,
        season: null,
        star: null,
        tradition: null,
        deal: null,
        venue: null,
        hall: null,
        countermove: null,
        championship: null,
        legacy: null,
        stoppage: null,
        ...(winner && { rivalChampion: winner }),
      },
      resolution: null,
    });
  }
  return { ...events, pending, nextId };
}
