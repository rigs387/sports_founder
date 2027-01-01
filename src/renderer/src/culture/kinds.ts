import type { TraditionType } from "../../../content";

// What the screens do with each kind of tradition (GDD v1.60). Four have a story and take a place; some
// are facts, listed in the Almanac and never lost; a country's own name for the sport is on its card.

export const STORY_KINDS: readonly TraditionType[] = ["derby", "venue", "chant", "curse"];

export const FACT_KINDS: readonly TraditionType[] = [
  "legacy",
  "signatureMove",
  "rite",
  "era",
  "invincibles",
  "redemption",
];
