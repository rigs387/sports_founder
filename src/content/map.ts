import { parse } from "yaml";
import { z } from "zod";

const point = z.tuple([z.number().finite(), z.number().finite()]);
const bounds = z.tuple([
  z.number().finite(),
  z.number().finite(),
  z.number().finite(),
  z.number().finite(),
]);
const ring = z
  .array(z.number().finite())
  .min(6)
  .refine((value) => value.length % 2 === 0);

/** A stretch of the recap's time, as shares of its length. */
const stretch = z
  .strictObject({ from: z.number().min(0), to: z.number().max(1) })
  .refine(({ from, to }) => from < to);

/** Four thresholds, each above the last: five bands. */
const rising = z
  .array(z.number().positive())
  .length(4)
  .refine((bands) => bands.every((band, i) => i === 0 || band > (bands[i - 1] ?? 0)));

export const mapSettingsSchema = z.object({
  establishedThreshold: z.number().positive().max(1),
  historyLimit: z.int().min(2),
  labels: z.array(z.string()).refine((ids) => new Set(ids).size === ids.length),
  lenses: z.strictObject({
    listed: z.int().positive(),
    shown: z.int().positive(),
    finances: z.strictObject({ shareBands: rising, fullShare: z.number().positive().max(1) }),
    spread: z.strictObject({
      barely: z.number().positive().max(1),
      full: z.number().positive().max(1),
      minSourceShare: z.number().min(0).max(1),
    }),
    affinity: z.strictObject({
      discoveredShare: z.number().min(0).max(1),
      fitBands: rising,
      reasonsShown: z.int().positive(),
      minReason: z.number().min(0),
    }),
  }),
  /** The turn recap's length and timing (GDD v1.51): see content/map.yaml. */
  recap: z
    .strictObject({
      seconds: z.number().positive(),
      land: stretch,
      marks: stretch,
      spread: z.number().min(0).max(1),
      pop: z.number().positive(),
      turnAfter: z.number().min(0),
      turn: z.number().positive(),
    })
    .refine(({ marks, pop }) => marks.to + pop <= 1, {
      message: "Marks must finish landing before the recap ends",
    })
    .refine(
      // The latest a new #1 can land: the last of three kinds, with only lost ground after it.
      ({ marks, spread, turnAfter, turn }) =>
        marks.from + ((marks.to - marks.from) * (2 + spread)) / 3 + turnAfter + turn <= 1,
      { message: "A new #1 must finish turning over before the recap ends" },
    ),
  /** The news page (GDD v1.51): how many small stories "In brief" lists. */
  news: z.strictObject({ briefLines: z.int().positive(), names: z.int().positive() }),
  camera: z
    .object({
      minZoom: z.number().positive(),
      maxZoom: z.number().positive(),
      zoomStep: z.number().gt(1),
      locateZoom: z.number().positive(),
      hitTargetPixels: z.number().min(24),
      smallMarketArea: z.number().positive(),
    })
    .refine(
      (camera) =>
        camera.minZoom <= 1 &&
        camera.maxZoom >= 1 &&
        camera.minZoom < camera.maxZoom &&
        camera.locateZoom >= camera.minZoom &&
        camera.locateZoom <= camera.maxZoom,
    ),
  geometry: z.object({
    width: z.number().positive(),
    height: z.number().positive(),
    scale: z.number().positive(),
    translate: point,
    precision: z.number().positive(),
    decimals: z.int().min(0).max(4),
    simplifyPercent: z.number().gt(0).max(100),
    maxBytes: z.int().positive(),
  }),
});
export const mapAssignmentsSchema = z.object({
  source: z.object({
    url: z.url(),
    sha256: z.string().regex(/^[a-f0-9]{64}$/),
    version: z.string(),
  }),
  markets: z.array(
    z.object({ market: z.string(), units: z.array(z.string()), point: point.optional() }),
  ),
  neutral: z.array(z.object({ unit: z.string(), name: z.string() })),
});
export const mapGeometrySchema = z.object({
  version: z.literal(1),
  sourceSha256: z.string(),
  width: z.number(),
  height: z.number(),
  shapes: z.array(
    z.object({
      unit: z.string(),
      market: z.string().nullable(),
      bounds,
      polygons: z.array(z.object({ outer: ring, holes: z.array(ring) })).min(1),
    }),
  ),
  markets: z.record(
    z.string(),
    z.object({
      units: z.array(z.string()),
      center: point,
      bounds,
      point: z.boolean(),
      continent: z.string(),
    }),
  ),
  graticule: z.array(z.array(z.number().finite())),
});
export type MapSettings = z.infer<typeof mapSettingsSchema>;
export type RecapTiming = MapSettings["recap"];
export type MapGeometry = z.infer<typeof mapGeometrySchema>;
export type MapPolygon = MapGeometry["shapes"][number]["polygons"][number];
export function loadMapSettings(text: string): MapSettings {
  return mapSettingsSchema.parse(parse(text));
}
