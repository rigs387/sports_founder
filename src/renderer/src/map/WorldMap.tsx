// Pixi's CSP-compatible shader helpers avoid dynamic code generation; CSP stays strict.
import "pixi.js/unsafe-eval";
import { Application, useApplication } from "@pixi/react";
import {
  Color,
  Container,
  type FederatedPointerEvent,
  Graphics,
  Sprite,
  Text,
  Texture,
} from "pixi.js";
import { Viewport } from "pixi-viewport";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { fandomLevel } from "../../../content/fandom-levels";
import type { MapPolygon } from "../../../content/map";
import type { TurnSnapshot } from "../../../sim";
import { STORY_KINDS } from "../culture/kinds";
import { type LensId, type LensView, namedSources, routeColor } from "../lens/lens";
import { hasStory } from "../news/news";
import { MARK } from "../recap/layout";
import { landFade } from "../recap/schedule";
import { SPORT_HATCH } from "../sports/palette";
import { pickMarket } from "./hit-test";
import { geometry, heatBands, mapSettings } from "./model";
import { createRecapMarks } from "./recap-marks";
import { dashes, drawRoute, type Point } from "./routes";
import { CHIP_PIXELS, chipCanvas, chipTexture, hatchTexture } from "./sport-marks";

export interface MapCommand {
  /** burst: a ring spreads from the market when a big moment there is collected (GDD v1.26). */
  kind: "home" | "in" | "out" | "locate" | "burst";
  serial: number;
  market?: string;
}
export interface MapHover {
  id: string;
  x: number;
  y: number;
}
/** A turn recap mark under the pointer (GDD v1.51): its place in the recap's list, and on screen. */
export interface MarkHover {
  index: number;
  x: number;
  y: number;
}
/** The tradition pennant's color (GDD v1.22). */
const PENNANT = 0xd8b23a;
/**
 * The "#1 sport" view's glyphs and the escalation rings (GDD v1.45 topic 9), in screen pixels:
 * a glyph shows on a market at least GLYPH_AREA pixels in area; a ring circles the glyph, or the
 * center where there is none.
 */
const GLYPH = { size: 15, area: 1400 };
const RING = { radius: 6, glyphRadius: 12, thin: 1.25, thick: 3 };

/** A lens's badge and watch ring (GDD v1.48), in screen pixels. */
const BADGE = { radius: 9.5, watchRadius: 5, stroke: 3 };

/** Reversals (GDD v1.49), in map units and screen pixels: outlines, and a falling mark. */
const REVERSAL = { width: 2.2, edge: 4.6, dash: 5, gap: 3.5, start: 9, reached: 5.5 };

/** One ring a country (GDD v1.45 topic 9): its highest escalation and how many rivals escalated. */
interface Escalation {
  entrenched: boolean;
  count: number;
}

interface Props {
  countryNames: Record<string, string>;
  snapshot: TurnSnapshot;
  selected: string | null;
  /** The country of the card popped up over the map (GDD v1.25), outlined apart from the selection. */
  highlighted: string | null;
  command: MapCommand;
  patterns: boolean;
  /** What the map colors (GDD v1.48). */
  lens: LensId;
  /** The colors and marks of a lens with a key; null for fandom strength and the #1 sport. */
  view: LensView | null;
  /** The country whose routes the spread lens draws; the selected one when null. */
  pointed: string | null;
  rivals: boolean;
  onSelect: (id: string) => void;
  onHover: (hover: MapHover | null) => void;
  /** The turn recap (GDD v1.51): whether its marks are landing, and how many turns have faded in. */
  recapPlaying: boolean;
  recapPlays: number;
  onMark: (hover: MarkHover | null) => void;
  /** A gold mark was clicked: the card that tells its story. */
  onStory: (eventId: number) => void;
  /** The country a bubble points at (GDD v1.49), which `children` draws at --pin-x and --pin-y. */
  pinned: string | null;
  children?: ReactNode;
}
interface SceneProps extends Props {
  host: HTMLElement;
  onReady: () => void;
}
interface MapController {
  update: (
    state: Pick<
      Props,
      | "snapshot"
      | "selected"
      | "highlighted"
      | "patterns"
      | "lens"
      | "view"
      | "rivals"
      | "countryNames"
      | "recapPlaying"
      | "recapPlays"
    >,
  ) => void;
  /** Redraws the routes after the pointed country changes. */
  point: () => void;
  command: (command: MapCommand) => void;
}

function drawShape(graphics: Graphics, polygons: MapPolygon[], texture?: Texture): Graphics {
  graphics.clear();
  for (const polygon of polygons) {
    graphics.poly(polygon.outer).fill(texture ? { texture, textureSpace: "global" } : 0xffffff);
    for (const hole of polygon.holes) graphics.poly(hole).cut();
  }
  return graphics;
}

/** A color between two others, a share of the way. */
function mixColors(from: number, to: number, share: number): number {
  const mix = (shift: number) => {
    const start = (from >> shift) & 255;
    return Math.round(start + (((to >> shift) & 255) - start) * share) << shift;
  };
  return mix(16) | mix(8) | mix(0);
}

function patternTexture(band: number): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not initialize map patterns.");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, 32, 32);
  ctx.strokeStyle = "#678779";
  ctx.fillStyle = "#678779";
  ctx.lineWidth = 1;
  if (band === 1 || band === 2) {
    const spacing = band === 1 ? 32 : 16;
    for (let x = 4; x < 32; x += spacing)
      for (let y = 4; y < 32; y += spacing) {
        ctx.beginPath();
        ctx.arc(x, y, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
  } else {
    const spacing = band >= 5 ? 8 : 16;
    for (let x = -32; x <= 64; x += spacing) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 32, 32);
      ctx.stroke();
    }
    if (band === 4 || band === 6)
      for (let x = -32; x <= 64; x += spacing) {
        ctx.beginPath();
        ctx.moveTo(x, 32);
        ctx.lineTo(x + 32, 0);
        ctx.stroke();
      }
  }
  const texture = Texture.from(canvas);
  texture.source.style.addressMode = "repeat";
  return texture;
}

function MapScene(props: SceneProps) {
  const { app, isInitialised } = useApplication();
  const latest = useRef(props);
  latest.current = props;
  const controller = useRef<MapController | null>(null);
  const { host } = props;

  useEffect(() => {
    // @pixi/react can deliver a prop update while app.init() is still awaiting the renderer.
    // Campaign loads reset the camera immediately; wait for its initialized context delivery.
    if (!isInitialised) return;
    const settings = mapSettings.camera;
    const styles = getComputedStyle(host);
    const color = (name: string) => styles.getPropertyValue(name).trim();
    const palette = heatBands.map((_, i) => color(`--heat-${i}`));
    palette.push(color(`--heat-${heatBands.length}`));
    const textures = new Map(heatBands.map((_, index) => [index + 1, patternTexture(index + 1)]));
    // The "#1 sport" view's hatches and chips (GDD v1.45 topic 9); a chip waits for its first use.
    const hatches = new Map(
      Object.entries(SPORT_HATCH).map(([id, kind]) => [id, hatchTexture(kind)] as const),
    );
    const chips = new Map<string, Texture>();
    const chipFor = (sportId: string) => {
      const icon = latest.current.snapshot.identity.emblem.icon;
      const key = sportId === "player" ? `player/${icon}` : sportId;
      let chip = chips.get(key);
      if (!chip) {
        chip = chipTexture(
          sportId,
          color(`--sport-${sportId}`),
          color(`--sport-${sportId}-ink`) || "#ffffff",
          icon,
        );
        chips.set(key, chip);
      }
      return chip;
    };
    const viewport = new Viewport({
      screenWidth: host.clientWidth,
      screenHeight: host.clientHeight,
      worldWidth: geometry.width,
      worldHeight: geometry.height,
      events: app.renderer.events,
      noTicker: true,
      passiveWheel: false,
    });
    viewport
      .drag({ wheel: false })
      .pinch()
      .wheel({ smooth: false })
      .clamp({ direction: "all", underflow: "center" });
    app.stage.addChild(viewport);
    const grid = new Graphics();
    for (const line of geometry.graticule) {
      grid.moveTo(line[0] ?? 0, line[1] ?? 0);
      for (let i = 2; i < line.length; i += 2) grid.lineTo(line[i] ?? 0, line[i + 1] ?? 0);
    }
    grid.stroke({ color: 0xf2ffff, alpha: 0.24, width: 0.8 });
    grid.eventMode = "none";
    viewport.addChild(grid);
    const depths = new Container();
    depths.y = 6;
    const lands = new Container();
    const edges = new Graphics();
    const entries = geometry.shapes.map((shape) => {
      const depth = drawShape(new Graphics(), shape.polygons);
      depth.tint = color("--land-depth");
      depths.addChild(depth);
      const face = drawShape(
        new Graphics(),
        shape.polygons,
        shape.market ? undefined : textures.get(3),
      );
      face.tint = shape.market ? (palette[0] ?? "#b8d89c") : color("--neutral-land");
      lands.addChild(face);
      for (const polygon of shape.polygons) {
        edges.poly(polygon.outer).stroke({ color: color("--land-edge"), width: 0.8, alpha: 0.9 });
        for (const hole of polygon.holes)
          edges.poly(hole).stroke({ color: color("--land-edge"), width: 0.8, alpha: 0.9 });
      }
      // `from` and `to`: the colors the turn recap fades between; the same when it is not.
      const tint = face.tint;
      return { shape, face, pattern: "", from: tint, to: tint };
    });
    for (const layer of [depths, lands, edges]) {
      layer.eventMode = "none";
      viewport.addChild(layer);
    }
    // The leader's glyph on each market big enough to hold one (GDD v1.45 topic 9).
    const glyphs = new Container();
    glyphs.eventMode = "none";
    viewport.addChild(glyphs);
    const glyphSprites = new Map(
      Object.entries(geometry.markets).map(([id, market]) => {
        const sprite = new Sprite();
        sprite.anchor.set(0.5);
        sprite.position.set(...market.center);
        sprite.visible = false;
        glyphs.addChild(sprite);
        const glyph: { sprite: Sprite; leader: string | null } = { sprite, leader: null };
        return [id, glyph] as const;
      }),
    );
    // The spread lens's routes (GDD v1.48).
    const routes = new Graphics();
    routes.eventMode = "none";
    viewport.addChild(routes);
    // One escalation ring a country, with a count where two or more rivals escalated.
    const rivalMarks = new Graphics();
    rivalMarks.eventMode = "none";
    viewport.addChild(rivalMarks);
    const ringCounts = new Container();
    ringCounts.eventMode = "none";
    viewport.addChild(ringCounts);
    const countLabels: Text[] = [];
    let escalations = new Map<string, Escalation>();
    const selectedLand = new Graphics();
    selectedLand.eventMode = "none";
    viewport.addChild(selectedLand);
    const highlightedLand = new Graphics();
    highlightedLand.eventMode = "none";
    viewport.addChild(highlightedLand);
    // The outlined country pulses while its card is up; a collected big moment bursts from it.
    const burstRing = new Graphics();
    burstRing.eventMode = "none";
    viewport.addChild(burstRing);
    let pulseFrame = 0;
    const pulse = () => {
      pulseFrame = 0;
      if (disposed || !latest.current.highlighted) {
        highlightedLand.alpha = 1;
        return;
      }
      highlightedLand.alpha = 0.6 + 0.4 * Math.sin(performance.now() / 260);
      invalidate();
      pulseFrame = requestAnimationFrame(pulse);
    };
    let burstFrame = 0;
    const burst = (market: string) => {
      const center = geometry.markets[market]?.center;
      if (!center) return;
      const start = performance.now();
      cancelAnimationFrame(burstFrame);
      const step = () => {
        const t = Math.min(1, (performance.now() - start) / 900);
        burstRing.clear();
        if (t < 1 && !disposed) {
          burstRing
            .circle(center[0], center[1], 6 + 60 * t)
            .stroke({ color: color("--highlight"), width: 4 * (1 - t) + 1, alpha: 1 - t });
          burstFrame = requestAnimationFrame(step);
        }
        invalidate();
      };
      step();
    };
    // Reversals (GDD v1.49), on every view: a solid outline where one started, dashed where it has
    // spread, each with a falling mark, so islands and the color-blind can tell them too.
    const reversalLand = new Graphics();
    reversalLand.eventMode = "none";
    viewport.addChildAt(reversalLand, viewport.getChildIndex(glyphs));
    const reversalMarks = new Graphics();
    reversalMarks.eventMode = "none";
    let falling = new Map<string, "start" | "reached">();
    const outline = (polygons: MapPolygon[], solid: boolean) => {
      for (const stroke of [
        { color: "#ffffff", width: REVERSAL.edge },
        { color: color("--reversal"), width: REVERSAL.width },
      ])
        for (const { outer } of polygons) {
          if (solid) {
            reversalLand.poly(outer).stroke(stroke);
            continue;
          }
          const points = Array.from(
            { length: outer.length / 2 },
            (_, i): Point => [outer[i * 2] ?? 0, outer[i * 2 + 1] ?? 0],
          );
          if (points[0]) points.push(points[0]);
          for (const [first, ...rest] of dashes(points, REVERSAL.dash, REVERSAL.gap)) {
            if (!first) continue;
            reversalLand.moveTo(first[0], first[1]);
            for (const point of rest) reversalLand.lineTo(point[0], point[1]);
          }
          reversalLand.stroke(stroke);
        }
    };
    const markers = new Graphics();
    markers.eventMode = "none";
    viewport.addChild(markers);
    viewport.addChild(reversalMarks);
    const badgeTexts = new Container();
    badgeTexts.eventMode = "none";
    viewport.addChild(badgeTexts);
    const badgeLabels: Text[] = [];
    const labels = new Container();
    labels.eventMode = "none";
    viewport.addChild(labels);
    const countryLabels = mapSettings.labels.map((id) => {
      const label = new Text({
        text: latest.current.countryNames[id] ?? id,
        style: {
          fontFamily: "Segoe UI",
          fontSize: 9,
          fontWeight: "700",
          letterSpacing: 0.7,
          fill: color("--ink"),
          stroke: { color: 0xd5efcc, width: 2 },
        },
        resolution: 2,
      });
      label.anchor.set(0.5, 0);
      labels.addChild(label);
      return { id, label };
    });
    const selectedBubble = new Container();
    selectedBubble.eventMode = "none";
    const bubble = new Graphics();
    const selectedText = new Text({
      text: "",
      style: { fontFamily: "Segoe UI", fontSize: 10, fontWeight: "800", fill: 0xffffff },
      resolution: 2,
    });
    selectedText.anchor.set(0, 0.5);
    selectedBubble.addChild(bubble, selectedText);
    // The turn recap's marks (GDD v1.51) lie over everything but the selected country's name.
    const recapMarks = createRecapMarks(
      mapSettings.recap,
      (sportId, icon) =>
        chipCanvas(
          sportId,
          color(`--sport-${sportId}`),
          color(`--sport-${sportId}-ink`) || "#ffffff",
          icon,
        ),
      () => latest.current.snapshot.identity.emblem.icon,
    );
    viewport.addChild(recapMarks.container);
    viewport.addChild(selectedBubble);
    let recapStart: number | null = null;
    let recapFrame = 0;
    let plays = latest.current.recapPlays;
    let playing = false;
    let shownLens = latest.current.lens;
    let markKey = "";
    /** Countries a reversal reached or began in this turn: their mark says so already. */
    let markedReversals = new Set<string>();
    const drawRecap = () => {
      const t =
        recapStart === null
          ? 1
          : Math.min(1, (performance.now() - recapStart) / (mapSettings.recap.seconds * 1000));
      const fade = landFade(t, mapSettings.recap);
      let fading = 0;
      for (const entry of entries) {
        if (entry.from === entry.to) continue;
        if (fade >= 1) entry.from = entry.to;
        else fading += 1;
        entry.face.tint = mixColors(entry.from, entry.to, fade);
      }
      recapMarks.draw(playing ? t : 1);
      host.dataset.recapFading = String(fading);
      host.dataset.recapLanded = String(recapMarks.landed());
      if (t >= 1) recapStart = null;
    };
    // Only colors and marks change while it plays: no need to lay the whole scene out again.
    const stepRecap = () => {
      recapFrame = 0;
      if (disposed || recapStart === null) return;
      drawRecap();
      if (!frame) {
        app.render();
        host.dataset.frames = String(++renderedFrames);
      }
      if (recapStart !== null) recapFrame = requestAnimationFrame(stepRecap);
    };
    let frame = 0;
    let renderedFrames = 0;
    let disposed = false;
    let baseScale = 1;
    const drawLensMarks = (view: LensView | null, unit: number) => {
      let used = 0;
      for (const id of view?.rings ?? []) {
        const center = geometry.markets[id]?.center;
        if (center)
          markers
            .circle(...center, BADGE.watchRadius * unit)
            .fill(0xffffff)
            .stroke({ color: color("--lens-struggling"), width: BADGE.stroke * unit });
      }
      for (const [id, badge] of view?.badges ?? []) {
        const center = geometry.markets[id]?.center;
        if (!center) continue;
        markers
          .circle(...center, BADGE.radius * unit)
          .fill(0xffffff)
          .stroke({ color: color(badge.color), width: BADGE.stroke * unit });
        let text = badgeLabels[used];
        if (!text) {
          text = new Text({
            text: "",
            style: {
              fontFamily: "Segoe UI",
              fontSize: 12,
              fontWeight: "800",
              fill: color("--ink"),
            },
            resolution: 3,
          });
          text.anchor.set(0.5);
          badgeLabels.push(text);
          badgeTexts.addChild(text);
        }
        used += 1;
        text.text = badge.glyph;
        text.visible = true;
        text.scale.set(unit);
        text.position.set(...center);
      }
      for (const text of badgeLabels.slice(used)) text.visible = false;
      host.dataset.badges = String(used);
      host.dataset.watched = String(view?.rings.size ?? 0);
    };
    const drawRoutes = (unit: number) => {
      routes.clear();
      const { lens, pointed, selected, snapshot } = latest.current;
      const from = lens === "spread" ? (pointed ?? selected) : null;
      const country = snapshot.countries.find((entry) => entry.countryId === from);
      const center = from ? geometry.markets[from]?.center : undefined;
      let drawn = 0;
      if (country && center) {
        for (const target of country.spread.targets) {
          const end = geometry.markets[target.countryId]?.center;
          if (!end) continue;
          drawRoute(routes, center, end, color(routeColor(target.route)), 1.6, unit, true);
          drawn += 1;
        }
        for (const source of namedSources(country)) {
          const start = geometry.markets[source.countryId]?.center;
          if (!start) continue;
          const width = 1.4 + source.share * 4;
          drawRoute(routes, start, center, color(routeColor(source.route)), width, unit, false);
          drawn += 1;
        }
      }
      host.dataset.routes = String(drawn);
      host.dataset.routesFrom = drawn > 0 ? (from ?? "") : "";
    };
    const syncCamera = () => {
      const { view } = latest.current;
      const classColor = new Map(view?.classes.map((row) => [row.id, color(row.color)]));
      markers.clear();
      for (const [id, market] of Object.entries(geometry.markets)) {
        const [left, top, right, bottom] = market.bounds;
        if (
          market.point ||
          (right - left) * (bottom - top) * viewport.scale.x ** 2 < settings.smallMarketArea
        ) {
          markers
            .circle(...market.center, 3 / viewport.scale.x)
            .fill(
              classColor.get(view?.fills.get(id) ?? "") ??
                (id === latest.current.selected ? color("--accent") : color("--second")),
            )
            .stroke({ width: 1 / viewport.scale.x, color: 0xf4ffff });
        }
      }
      // A pennant where the player's fans keep traditions (GDD v1.22) or Hall of Fame legends
      // add shrine weight (GDD v1.31); the country card names them. The lenses with a
      // key show their own marks only (GDD v1.48).
      const keepers = [
        ...latest.current.snapshot.culture.traditions.flatMap((tradition) =>
          tradition.lost === null && STORY_KINDS.includes(tradition.type)
            ? tradition.followers
            : [],
        ),
        ...latest.current.snapshot.hallOfFame.inductees.map((inductee) => inductee.countryId),
      ];
      const held = new Set(view ? [] : keepers);
      const unit = 1 / viewport.scale.x;
      for (const id of held) {
        const market = geometry.markets[id];
        if (!market) continue;
        const [x, y] = market.center;
        markers
          .moveTo(x + 5 * unit, y - 3 * unit)
          .lineTo(x + 5 * unit, y - 17 * unit)
          .stroke({ width: 1.5 * unit, color: 0x3a2a10 })
          .poly([
            x + 5 * unit,
            y - 17 * unit,
            x + 14 * unit,
            y - 14 * unit,
            x + 5 * unit,
            y - 11 * unit,
          ])
          .fill(PENNANT);
      }
      host.dataset.traditionMarkers = String(held.size);
      reversalMarks.clear();
      for (const [id, role] of falling) {
        const center = geometry.markets[id]?.center;
        if (!center || markedReversals.has(id)) continue;
        const size = REVERSAL[role] * unit;
        const x = center[0] - 13 * unit;
        const y = center[1];
        reversalMarks
          .poly([x - size, y - size * 0.8, x + size, y - size * 0.8, x, y + size])
          .fill(color("--reversal"))
          .stroke({ color: 0xffffff, width: 1.6 * unit });
      }
      host.dataset.reversals = String(falling.size);
      drawLensMarks(view, unit);
      drawRoutes(unit);
      // Glyphs keep their size on screen and show where the market has room for one.
      let shownGlyphs = 0;
      const glyphAt = new Set<string>();
      for (const [id, { sprite, leader }] of glyphSprites) {
        const market = geometry.markets[id];
        if (!market) continue;
        const [left, top, right, bottom] = market.bounds;
        const room = (right - left) * (bottom - top) * viewport.scale.x ** 2 >= GLYPH.area;
        sprite.visible = !!leader && !market.point && room;
        if (!sprite.visible) continue;
        sprite.scale.set((GLYPH.size / CHIP_PIXELS) * unit);
        glyphAt.add(id);
        shownGlyphs += 1;
      }
      host.dataset.glyphs = String(shownGlyphs);
      rivalMarks.clear();
      let counted = 0;
      for (const [id, escalation] of escalations) {
        const market = geometry.markets[id];
        if (!market) continue;
        const radius = (glyphAt.has(id) ? RING.glyphRadius : RING.radius) * unit;
        const width = (escalation.entrenched ? RING.thick : RING.thin) * unit;
        rivalMarks
          .circle(...market.center, radius)
          .stroke({ color: 0xffffff, width: width + 2 * unit, alpha: 0.85 })
          .circle(...market.center, radius)
          .stroke({ color: color("--warning"), width });
        if (escalation.count < 2) continue;
        let text = countLabels[counted];
        if (!text) {
          text = new Text({
            text: "",
            style: {
              fontFamily: "Segoe UI",
              fontSize: 9,
              fontWeight: "800",
              fill: 0xffffff,
            },
            resolution: 3,
          });
          text.anchor.set(0.5);
          countLabels.push(text);
          ringCounts.addChild(text);
        }
        counted += 1;
        const x = market.center[0] + radius * 0.75;
        const y = market.center[1] - radius * 0.75;
        rivalMarks
          .circle(x, y, 6 * unit)
          .fill(color("--warning"))
          .stroke({ color: 0xffffff, width: 1.2 * unit });
        text.text = String(escalation.count);
        text.visible = true;
        text.scale.set(unit);
        text.position.set(x, y);
      }
      for (const text of countLabels.slice(counted)) text.visible = false;
      host.dataset.escalationRings = String(escalations.size);
      host.dataset.escalationCounts = String(counted);
      const selected = latest.current.selected ? geometry.markets[latest.current.selected] : null;
      for (const { id, label } of countryLabels) {
        const market = geometry.markets[id];
        if (!market) continue;
        label.scale.set(1 / viewport.scale.x);
        label.position.set(market.center[0], market.center[1] + 13 / viewport.scale.x);
        label.visible = id !== latest.current.selected;
      }
      selectedBubble.visible = !!selected;
      if (selected) {
        markers
          .circle(...selected.center, (view ? 15 : 8) / viewport.scale.x)
          .stroke({ color: color("--accent"), width: 2 / viewport.scale.x });
        const screen = viewport.toScreen(...selected.center);
        selectedText.text = latest.current.countryNames[latest.current.selected ?? ""] ?? "";
        const offset =
          screen.x + selectedText.width + 35 > mapWidth() ? -selectedText.width - 35 : 14;
        selectedText.x = offset + 9;
        selectedBubble.position.set(...selected.center);
        selectedBubble.scale.set(1 / viewport.scale.x);
        bubble
          .clear()
          .roundRect(offset, -12, selectedText.width + 18, 24, 6)
          .fill(color("--accent"));
        host.dataset.selectedX = String(screen.x);
        host.dataset.selectedY = String(screen.y);
      }
      // A bubble's market on screen: hidden once it is off the map or behind the country card.
      const pin = latest.current.pinned ? geometry.markets[latest.current.pinned]?.center : null;
      const at = pin && viewport.toScreen(...pin);
      if (at) {
        host.style.setProperty("--pin-x", `${at.x.toFixed(1)}px`);
        host.style.setProperty("--pin-y", `${at.y.toFixed(1)}px`);
        host.style.setProperty("--pin-room", `${mapWidth()}px`);
      }
      const { pinned } = latest.current;
      const bubbleAbove = !!at && at.y >= host.clientHeight / 2;
      const markSize = host.clientWidth < MARK.narrow ? MARK.small : MARK.size;
      recapMarks.layout(viewport.scale.x, markSize, (id) => ({
        busy:
          escalations.has(id) ||
          held.has(id) ||
          falling.has(id) ||
          glyphAt.has(id) ||
          !!view?.badges.has(id) ||
          !!view?.rings.has(id) ||
          id === latest.current.selected ||
          id === pinned,
        below: id === pinned && bubbleAbove,
      }));
      const spot = recapMarks.spot(viewport.scale.x);
      const spotAt = spot && viewport.toScreen(...spot);
      host.dataset.recapSpot = spotAt ? `${spotAt.x},${spotAt.y}` : "";
      const gold = recapMarks.spot(viewport.scale.x, true);
      const goldAt = gold && viewport.toScreen(...gold);
      host.dataset.recapGold = goldAt ? `${goldAt.x},${goldAt.y}` : "";
      const seen = at && at.x > 0 && at.x < mapWidth() && at.y > 0 && at.y < host.clientHeight;
      host.dataset.pin = !at || !seen ? "off" : bubbleAbove ? "above" : "below";
      host.dataset.camera = `${viewport.x.toFixed(2)},${viewport.y.toFixed(2)},${viewport.scale.x.toFixed(3)}`;
      host.dataset.zoom = String(viewport.scale.x / baseScale);
      host.dataset.hitTargetPixels = String(settings.hitTargetPixels);
    };
    const invalidate = () => {
      if (!frame && !disposed)
        frame = requestAnimationFrame(() => {
          frame = 0;
          viewport.update(16);
          syncCamera();
          app.render();
          host.dataset.frames = String(++renderedFrames);
          host.dataset.drawnTurn = host.dataset.turn ?? "";
        });
    };
    const mapWidth = () => host.clientWidth - (host.clientWidth > 850 ? 330 : 0);
    const home = () => {
      // Camera bounds keep island targets clear of the country card, even at the dateline.
      baseScale = Math.min(mapWidth() / geometry.width, (host.clientHeight - 70) / geometry.height);
      viewport.clampZoom({
        minScale: baseScale * settings.minZoom,
        maxScale: baseScale * settings.maxZoom,
      });
      viewport.setZoom(baseScale);
      viewport.moveCenter(geometry.width / 2, geometry.height / 2 - 20 / baseScale);
      invalidate();
    };
    const resize = () => {
      // Growth shares the main screen. Preserve the camera while the map is hidden.
      if (host.clientWidth === 0 || host.clientHeight === 0) return;
      const oldScale = viewport.scale.x / baseScale;
      const center = viewport.center;
      app.renderer.resize(host.clientWidth, host.clientHeight);
      viewport.resize(mapWidth(), host.clientHeight);
      home();
      if (host.dataset.ready === "true") {
        viewport.setZoom(baseScale * oldScale);
        viewport.moveCenter(center);
      }
      invalidate();
    };
    const hit = (x: number, y: number) =>
      pickMarket(
        geometry,
        x,
        y,
        viewport.scale.x,
        settings.hitTargetPixels,
        settings.smallMarketArea,
      );
    const leave = () => {
      latest.current.onHover(null);
      latest.current.onMark(null);
    };
    const onMove = (event: FederatedPointerEvent) => {
      if (event.buttons) {
        leave();
        return;
      }
      const point = viewport.toWorld(event.global);
      const mark = recapMarks.hit(point.x, point.y, viewport.scale.x);
      if (mark) {
        const { x, y } = viewport.toScreen(mark.x, mark.y);
        latest.current.onMark({ index: mark.index, x, y });
        latest.current.onHover(null);
        app.canvas.style.cursor = "pointer";
        return;
      }
      latest.current.onMark(null);
      const id = hit(point.x, point.y);
      latest.current.onHover(id ? { id, x: event.global.x, y: event.global.y } : null);
      app.canvas.style.cursor = id ? "pointer" : "grab";
    };
    viewport.on("pointermove", onMove);
    viewport.on("pointerleave", leave);
    viewport.on("clicked", (event: { world: { x: number; y: number } }) => {
      const { x, y } = event.world;
      const mark = recapMarks.hit(x, y, viewport.scale.x);
      if (mark?.storyId != null) {
        latest.current.onStory(mark.storyId);
        latest.current.onMark(null);
        return;
      }
      const id = mark?.countryId ?? hit(x, y);
      if (id) {
        latest.current.onSelect(id);
        latest.current.onHover(null);
      }
    });
    viewport.on("moved", invalidate);
    viewport.on("zoomed", () => {
      latest.current.onMark(null);
      invalidate();
    });
    viewport.on("drag-start", leave);
    const update: MapController["update"] = (current) => {
      const countries = new Map(
        current.snapshot.countries.map((country) => [country.countryId, country]),
      );
      for (const { id, label } of countryLabels) label.text = current.countryNames[id] ?? id;
      selectedLand.clear();
      highlightedLand.clear();
      reversalLand.clear();
      falling = new Map();
      for (const reversal of current.snapshot.reversals)
        for (const id of reversal.reached) falling.set(id, "reached");
      for (const reversal of current.snapshot.reversals) falling.set(reversal.countryId, "start");
      // A turn has just ended in view: the land fades from the colors it had, and the marks land.
      const began = current.recapPlays !== plays;
      plays = current.recapPlays;
      // Only fandom fades; the other views take their new colors at once.
      const fades = current.lens === "fandom" && shownLens === "fandom";
      shownLens = current.lens;
      const marks = current.snapshot.recap?.marks ?? [];
      markedReversals = new Set(
        marks
          .filter(({ reason }) => reason === "reversalStarted" || reason === "reversalSpread")
          .map(({ countryId }) => countryId),
      );
      let hatched = 0;
      const topSport = current.lens === "topSport";
      const classes = new Map(
        current.view?.classes.map((row) => [row.id, { ...row, fill: color(row.color) }]),
      );
      for (const entry of entries) {
        if (!entry.shape.market) continue;
        const country = countries.get(entry.shape.market);
        const bin = fandomLevel(country?.share ?? 0, heatBands);
        const leader = topSport ? (country?.leaderSportId ?? null) : null;
        const lensClass = classes.get(current.view?.fills.get(entry.shape.market) ?? "");
        // With patterns on, the "#1 sport" view hatches each sport (GDD v1.45 topic 9) and the
        // strength view hatches its bands.
        const pattern = !current.patterns
          ? ""
          : lensClass
            ? lensClass.pattern > 0
              ? `band/${lensClass.pattern}`
              : ""
            : topSport
              ? leader && hatches.has(leader)
                ? `sport/${leader}`
                : ""
              : bin > 0
                ? `band/${bin}`
                : "";
        if (entry.pattern !== pattern) {
          drawShape(
            entry.face,
            entry.shape.polygons,
            pattern === ""
              ? undefined
              : leader
                ? hatches.get(leader)
                : textures.get(lensClass?.pattern ?? bin),
          );
          entry.pattern = pattern;
        }
        if (pattern.startsWith("sport/")) hatched += 1;
        const glyph = glyphSprites.get(entry.shape.market);
        if (glyph) {
          glyph.leader = leader;
          if (leader) glyph.sprite.texture = chipFor(leader);
        }
        if (began) entry.from = entry.face.tint;
        entry.to = Color.shared
          .setValue(
            lensClass
              ? lensClass.fill
              : leader
                ? color(`--sport-${leader}`)
                : topSport
                  ? color("--neutral-land")
                  : (palette[bin] ?? palette[0] ?? "#b8d89c"),
          )
          .toNumber();
        if (!fades || (!began && recapStart === null)) entry.from = entry.to;
        if (entry.from === entry.to) entry.face.tint = entry.to;
        const role = falling.get(entry.shape.market);
        if (role) outline(entry.shape.polygons, role === "start");
        if (entry.shape.market === current.selected) {
          for (const polygon of entry.shape.polygons)
            selectedLand.poly(polygon.outer).stroke({ color: color("--accent"), width: 2 });
        }
        if (entry.shape.market === current.highlighted) {
          for (const polygon of entry.shape.polygons)
            highlightedLand
              .poly(polygon.outer)
              .fill({ color: color("--highlight"), alpha: 0.25 })
              .stroke({ color: color("--highlight"), width: 3 });
        }
      }
      escalations = new Map();
      if (current.rivals && !current.view)
        for (const country of current.snapshot.countries) {
          const escalated = country.rivals.filter(
            (rival) => rival.level === "defending" || rival.level === "entrenched",
          );
          if (escalated.length === 0) continue;
          escalations.set(country.countryId, {
            entrenched: escalated.some((rival) => rival.level === "entrenched"),
            count: escalated.length,
          });
        }
      if (began) recapStart = performance.now();
      // Finished early, by a click, a key or Next Turn: everything lands now.
      else if (playing && !current.recapPlaying) recapStart = null;
      playing = current.recapPlaying;
      const key = JSON.stringify([current.snapshot.recap?.quarter, marks]);
      if (key !== markKey) {
        markKey = key;
        recapMarks.set(marks, (mark) => hasStory(current.snapshot, mark));
        latest.current.onMark(null);
      }
      drawRecap();
      host.dataset.recapMarks = String(marks.length);
      host.dataset.hatched = String(hatched);
      host.dataset.lens = current.lens;
      host.dataset.turn = String(current.snapshot.turn);
      host.dataset.patterns = String(current.patterns);
      host.dataset.rivals = String(current.rivals);
      host.dataset.selected = current.selected ?? "";
      host.dataset.highlighted = current.highlighted ?? "";
      if (current.highlighted && !pulseFrame) pulse();
      invalidate();
      if (recapStart !== null && !recapFrame) recapFrame = requestAnimationFrame(stepRecap);
    };
    controller.current = {
      update,
      point: invalidate,
      command(command) {
        leave();
        if (command.kind === "burst") {
          if (command.market) burst(command.market);
          return;
        }
        if (command.kind === "home") home();
        else if (command.kind === "locate" && command.market) {
          const market = geometry.markets[command.market];
          if (market) {
            viewport.setZoom(baseScale * settings.locateZoom);
            viewport.moveCenter(...market.center);
          }
        } else
          viewport.setZoom(
            viewport.scale.x * (command.kind === "in" ? settings.zoomStep : 1 / settings.zoomStep),
          );
        invalidate();
      },
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
    update(latest.current);
    host.dataset.ready = "true";
    host.dataset.markets = String(Object.keys(geometry.markets).length);
    host.dataset.renderer = app.renderer.name;
    latest.current.onReady();
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      cancelAnimationFrame(pulseFrame);
      cancelAnimationFrame(burstFrame);
      cancelAnimationFrame(recapFrame);
      observer.disconnect();
      controller.current = null;
      delete host.dataset.ready;
      viewport.destroy({ children: true });
      recapMarks.destroy();
      for (const texture of [...textures.values(), ...hatches.values(), ...chips.values()])
        texture.destroy(true);
    };
  }, [app, host, isInitialised]);

  useEffect(() => {
    controller.current?.update({
      snapshot: props.snapshot,
      countryNames: props.countryNames,
      selected: props.selected,
      highlighted: props.highlighted,
      patterns: props.patterns,
      lens: props.lens,
      view: props.view,
      rivals: props.rivals,
      recapPlaying: props.recapPlaying,
      recapPlays: props.recapPlays,
    });
  }, [
    props.snapshot,
    props.selected,
    props.highlighted,
    props.patterns,
    props.lens,
    props.view,
    props.rivals,
    props.countryNames,
    props.recapPlaying,
    props.recapPlays,
  ]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the scene reads the latest pointed country
  useEffect(() => {
    controller.current?.point();
  }, [props.pointed, props.pinned]);
  useEffect(() => {
    controller.current?.command(props.command);
  }, [props.command]);
  return null;
}

export function WorldMap(props: Props) {
  const { t } = useTranslation();
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const readyRef = useRef(false);
  useEffect(() => {
    const onFailure = () => {
      if (!readyRef.current) setFailed(true);
    };
    window.addEventListener("unhandledrejection", onFailure);
    return () => window.removeEventListener("unhandledrejection", onFailure);
  }, []);
  return (
    <section
      ref={setHost}
      className="map-host"
      data-testid="world-map"
      aria-label={t("map.description")}
    >
      {host && (
        <Application
          resizeTo={host}
          autoStart={false}
          autoDensity
          resolution={Math.min(window.devicePixelRatio, 2)}
          preference="webgl"
          backgroundAlpha={0}
          antialias
          onInit={(app) => {
            app.canvas.addEventListener("webglcontextlost", () => setFailed(true));
          }}
        >
          <MapScene
            {...props}
            host={host}
            onReady={() => {
              readyRef.current = true;
              setReady(true);
            }}
          />
        </Application>
      )}
      {ready && !failed && props.children}
      {(!ready || failed) && (
        <div className="map-loading" role="status">
          {t(failed ? "map.failed" : "map.loading")}
          {failed && (
            <button type="button" onClick={() => location.reload()}>
              {t("map.retry")}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
