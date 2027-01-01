import { settleAgreement } from "./agreement";
import { turnLengthQuarters } from "./calendar";
import { playAndTell } from "./championship-cards";
import { updateCulture } from "./culture";
import { judgeClauses } from "./deal-clauses";
import { breakDeals, offerDeals } from "./deals";
import { syncDirectors } from "./directors";
import { updateElite } from "./elite";
import { eventBlocker, offerEvents, settleEvents } from "./events";
import { updateFamily } from "./family";
import { updateFanVoices } from "./fan-voices";
import { NO_FLOWS } from "./federation";
import { closeOffseason, returnSeatIfFolded, settleOrphanedSeat } from "./flagship";
import { offerFounder } from "./founder";
import { evaluateLeagues } from "./leagues";
import { updateLegacy } from "./legacy";
import { offerProposal, settleProposal } from "./proposals";
import { stepQuarter } from "./quarter";
import { updateRecap } from "./recap";
import { offerRelocation, settleRelocation } from "./relocation";
import { updateRivalStars } from "./rival-stars";
import { updateRivalTraditions } from "./rival-traditions";
import { offerOrphanedSeat } from "./seat-cards";
import { updateStandouts } from "./standouts";
import { settleStarStories, updateStarStories } from "./star-stories";
import { updateLifeStories } from "./story-turns";
import { updateSwings } from "./swings";
import { pullTalent } from "./talent";
import { applyDefaultSlotDrops, updateTierTrack } from "./tiers";
import { settleTraditionStories, updateTraditionStories } from "./tradition-stories";
import type { GameState, World } from "./types";
import { updateWinTrack } from "./win";
import { settleHost, updateChampionship } from "./world-championship";

export class CampaignOverError extends Error {
  override name = "CampaignOverError";
}

/**
 * Ends the current turn (GDD Turn anatomy, Time advancement rules):
 * 1. focus slots still owed after a demotion are dropped by default (highest-numbered first), and
 *    an open offseason closes: talks still open take the union's ask (GDD v1.39), a requested
 *    seat move happens and the next season starts (GDD v1.24);
 * 2. the turn's quarters are simulated, with length set by the PP tier at the start of the turn;
 * 3. every league's health is evaluated once and moves at most one rung; collapses fold leagues,
 *    and an anchor collapse ends the campaign unless the sport has already won; a folded
 *    flagship sends the commissioner's seat home to the anchor;
 * 4. the PP tier track is checked; a tier change takes effect from the next turn;
 * 5. the win hold is checked (src/sim/win.ts). Winning never ends the campaign;
 * 6. culture reads the turn's facts: traditions are born, renewed, decay and are lost
 *    (src/sim/culture.ts);
 * 7. other leagues' standouts age, retire and fill their places (src/sim/standouts.ts);
 * 8. an open offseason gets its deal offers, once (src/sim/deals.ts);
 * 9. the World Championship's calendar moves on and bids arrive (src/sim/world-championship.ts);
 * 10. legacy goals newly met are recorded (src/sim/legacy.ts).
 * League directors follow the focus slots at the turn's start and end; scandals are rolled at
 * its end (src/sim/directors.ts, GDD v1.40).
 * Turns always complete. Refuses to play a campaign that has already ended.
 */
export function endTurn(state: GameState, world: World): GameState {
  if (state.outcome !== null) {
    throw new CampaignOverError(
      `The campaign ended on turn ${state.outcome.turn} (${state.outcome.kind}); no more turns can be played`,
    );
  }
  const opened = state.flagship.offseason;
  // What is left of a World Championship is played before the offseason closes (GDD v1.58).
  const finished = playAndTell(state, world, "result");
  // Closing the offseason may move the seat or pass a rule demand's deadline (GDD v1.28).
  // The focus set this turn decides who directs each league through its quarters (GDD v1.40).
  // The last partner proposal's answer is read: declining was a missed clause (GDD v1.41).
  const start = syncDirectors(
    settleProposal(
      breakDeals(
        // The best standouts abroad may join the flagship before its clubs are fitted (GDD v1.37).
        // Bids for the World Championship nobody chose from go to the wealthiest bidder.
        // Talks still open take the union's ask (GDD v1.39).
        closeOffseason(
          settleAgreement(
            settleHost(
              pullTalent(
                applyDefaultSlotDrops(
                  settleRelocation(
                    settleOrphanedSeat(
                      settleTraditionStories(
                        settleStarStories(settleEvents(finished, world), world),
                        world,
                      ),
                      world,
                    ),
                    world,
                  ),
                  world,
                ),
                world,
              ),
              world,
            ),
            world,
          ),
          world,
        ),
        world,
        opened,
      ),
    ),
    world,
  );
  const quarters = turnLengthQuarters(start.ppTier, world.config);
  // The fund's ledger counts this turn's income (GDD v1.44).
  let next: GameState = {
    ...start,
    federation: { ...start.federation, last: { ...NO_FLOWS } },
    budget: { ...start.budget, returned: 0 },
  };
  for (let i = 0; i < quarters; i += 1) next = stepQuarter(next, world, { holdOffseason: true });

  const evaluation = evaluateLeagues(start, next, world, quarters);
  next = {
    ...next,
    outcome: evaluation.outcome,
    countries: evaluation.countries,
    landmarks:
      evaluation.landmarks.length > 0
        ? [...next.landmarks, ...evaluation.landmarks]
        : next.landmarks,
  };
  // A folded flagship sends the seat home (GDD v1.13).
  next = returnSeatIfFolded(next, world);
  // A fold or a seat sent home can break a deal's demand (GDD v1.28).
  next = breakDeals(next, world);
  next = updateTierTrack(next, world);
  next = updateWinTrack(next, world);
  // Traditions read the turn's recorded facts (GDD v1.22).
  next = updateCulture(next, world);
  // What they ask the player, and what came of it (GDD v1.60).
  next = updateTraditionStories(next, world, start, opened);
  // Other leagues' standouts age with the flagship's seasons and fill their places (GDD v1.37).
  next = updateStandouts(next, world);
  // The year's Elite places, before the offseason's business (GDD v1.56).
  next = updateElite(next, world, start.quarter);
  // Star stories move on and contracts end, once the Elite places are known (GDD v1.59).
  next = updateStarStories(next, world, start);
  // An open offseason's deal offers, once, after culture so new famous grounds count (GDD v1.28).
  // Clauses are judged first, so a deal in its final season is judged before it ends (v1.29).
  next = offerDeals(judgeClauses(next, world), world);
  // The World Championship's calendar moves on and the next tournament's bids arrive (GDD v1.37).
  next = updateChampionship(next, world);
  // Leagues formed or folded and the seat moved this turn; a scandal-prone director's scandals.
  next = syncDirectors(next, world, quarters);
  // A deal partner's rare rule proposal (GDD v1.41).
  next = offerProposal(next, world);
  // Legacy goals newly met go on record (GDD v1.38).
  next = updateLegacy(next, world);
  // The founding family's torch passes once a generation, in the offseason (GDD v1.40).
  next = updateFamily(next, world);
  // Personal stories come back, end and start from the turn's facts (GDD v1.49).
  next = updateLifeStories(next, world);
  // The regulars read how their markets are doing (GDD v1.49); nothing reads them back.
  next = updateFanVoices(next, world);
  // Rival sports' stars win honors, age and retire (GDD v1.50); nothing reads them back.
  next = updateRivalStars(next, world, start.quarter);
  // Their traditions are born and lost from the turn's facts, the stars' included (GDD v1.50).
  next = updateRivalTraditions(next, world, start.quarter);
  // Rival sports boom and slump by themselves (GDD v1.57), from the stars' and leagues' facts.
  next = updateSwings(next, world);
  // The birthplace outlived with the seat in it: where the seat goes (GDD v1.40).
  // A failing seat club's owners may ask to move, after the season cards (GDD v1.41).
  next = offerRelocation(
    offerOrphanedSeat(offerEvents({ ...next, turn: start.turn + 1 }, world, quarters), world),
    world,
  );
  // A turn that asks nothing else has the founder's own time to spend, early on (GDD v1.54).
  const offered = next;
  next = offerFounder(
    offered,
    world,
    (eventId, choiceId) => eventBlocker(offered, world, eventId, choiceId) !== null,
  );
  // What the map plays back, once the turn's cards are known (GDD v1.51); nothing reads it back.
  return updateRecap(next, world);
}

/** Plays up to `turns` turns in a row, calling `onTurn` after each; stops if the campaign ends. */
export function runTurns(
  state: GameState,
  world: World,
  turns: number,
  onTurn?: (state: GameState) => void,
): GameState {
  let current = state;
  for (let i = 0; i < turns && current.outcome === null; i += 1) {
    current = endTurn(current, world);
    onTurn?.(current);
  }
  return current;
}
