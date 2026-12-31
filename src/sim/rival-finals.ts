import type { FinalKind } from "../content";
import { createRngState, nextFloat, type Rng, restoreRng } from "./rng";
import type { RivalFinal, World } from "./types";

// The final of a rival's world championship (GDD v1.52): a kind of final and a score in that sport's
// own scale, which its headline is built from. Presentation only. Each edition rolls on a stream of
// its own made from the campaign's seed, its sport and its quarter, so no other roll moves.

const FINALS_STREAM = 0x5be0_cd19;

const between = (rng: Rng, [low, high]: readonly [number, number]) =>
  low + Math.floor(nextFloat(rng) * (high - low + 1));

/** `upset`: the champion came from far down the field; it is always told as one. */
export function drawFinal(
  world: World,
  seed: number,
  edition: { sportId: string; quarter: number; runnerUpId: string },
  upset: boolean,
): RivalFinal {
  const { weights, scores } = world.config.rivalStars.finals;
  const sport = Object.keys(scores).indexOf(edition.sportId);
  const scale = scores[edition.sportId];
  if (!scale) throw new Error(`unreachable: ${edition.sportId}'s finals were checked at load`);
  const mixed = Math.imul(edition.quarter * 31 + sport + 1, 0x9e37_79b1);
  const rng = restoreRng(createRngState((seed ^ FINALS_STREAM ^ mixed) >>> 0));
  const kinds = Object.entries(weights) as [keyof typeof weights, number][];
  let roll = nextFloat(rng) * kinds.reduce((sum, [, weight]) => sum + weight, 0);
  let played = kinds[0]?.[0] ?? "tight";
  for (const [kind, weight] of kinds) {
    played = kind;
    roll -= weight;
    if (roll < 0) break;
  }
  // An outsider wins a close one.
  if (upset && played === "rout") played = "tight";
  const lost = between(rng, scale[played].loser);
  const kind: FinalKind = upset ? "upset" : played;
  return {
    runnerUpId: edition.runnerUpId,
    kind,
    score: [lost + between(rng, scale[played].margin), lost],
  };
}
