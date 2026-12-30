import { Texture } from "pixi.js";
import { EMBLEM_ICONS } from "../identity/Emblem";
import { type HatchKind, SPORT_GLYPHS } from "../sports/palette";

// The "#1 sport" view's marks on the map (GDD v1.45 topic 9): a sport's chip (its glyph on its
// color) and its hatch, drawn once onto canvases and reused as Pixi textures.

/** Pixels a chip texture is drawn at; sprites scale it to their size on screen. */
export const CHIP_PIXELS = 48;

/** A sport's chip on a canvas, the same drawing as `SportChip`. */
export function chipCanvas(
  sportId: string,
  fill: string,
  ink: string,
  icon: string,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = CHIP_PIXELS;
  canvas.height = CHIP_PIXELS;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not draw a sport glyph.");
  const unit = CHIP_PIXELS / 24;
  ctx.scale(unit, unit);
  ctx.fillStyle = fill;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(0.6, 0.6, 22.8, 22.8, 6);
  ctx.fill();
  ctx.stroke();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (sportId === "player") {
    const mark = EMBLEM_ICONS[icon] ?? EMBLEM_ICONS.star;
    ctx.translate(12, 12);
    ctx.scale(0.32, 0.32);
    ctx.translate(-50, -51);
    const path = new Path2D(mark?.d);
    ctx.strokeStyle = ink;
    ctx.fillStyle = ink;
    ctx.lineWidth = mark?.stroke ? 6 : 2;
    if (!mark?.stroke) ctx.fill(path);
    ctx.stroke(path);
  } else {
    for (const part of SPORT_GLYPHS[sportId] ?? []) {
      const path = new Path2D(part.d);
      ctx.strokeStyle = part.cut ? fill : ink;
      ctx.lineWidth = part.cut ? 1.5 : part.fill ? 0.6 : 1.8;
      if (part.fill) {
        ctx.fillStyle = ink;
        ctx.fill(path);
      }
      ctx.stroke(path);
    }
  }
  return canvas;
}

/** A sport's chip as a texture. */
export const chipTexture = (...chip: Parameters<typeof chipCanvas>) =>
  Texture.from(chipCanvas(...chip));

/**
 * A sport's hatch: dark marks on white, tinted by the sport's color where it is drawn, so the
 * marks read as a darker step of the same color.
 */
export function hatchTexture(kind: HatchKind): Texture {
  const size = 16;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not draw a map hatch.");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = "#4a4a4a";
  ctx.fillStyle = "#4a4a4a";
  ctx.lineWidth = 1.3;
  const line = (x1: number, y1: number, x2: number, y2: number) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  const diagonal = (flip: boolean) => {
    for (let x = -size; x <= size * 2; x += 8)
      flip ? line(x, size, x + size, 0) : line(x, 0, x + size, size);
  };
  switch (kind) {
    case "dots":
      for (const [x, y] of [
        [4, 4],
        [12, 12],
      ] as const) {
        ctx.beginPath();
        ctx.arc(x, y, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case "diagonal":
      diagonal(false);
      break;
    case "antidiagonal":
      diagonal(true);
      break;
    case "crosshatch":
      diagonal(false);
      diagonal(true);
      break;
    case "horizontal":
      line(0, 4, size, 4);
      line(0, 12, size, 12);
      break;
    case "vertical":
      line(4, 0, 4, size);
      line(12, 0, 12, size);
      break;
    case "grid":
      line(0, 8, size, 8);
      line(8, 0, 8, size);
      break;
    case "plus":
      line(2, 4, 6, 4);
      line(4, 2, 4, 6);
      line(10, 12, 14, 12);
      line(12, 10, 12, 14);
      break;
    case "rings":
      ctx.beginPath();
      ctx.arc(8, 8, 3.5, 0, Math.PI * 2);
      ctx.stroke();
      break;
  }
  const texture = Texture.from(canvas);
  texture.source.style.addressMode = "repeat";
  return texture;
}
