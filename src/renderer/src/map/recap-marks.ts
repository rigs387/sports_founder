import { Container, Graphics, Sprite, Texture } from "pixi.js";
import type { RecapTiming } from "../../../content/map";
import type { RecapMark } from "../../../sim";
import { ICON_GRID, type IconPart, RECAP_ICONS, STORY_EDGE } from "../recap/icons";
import { MARK, type MarkRow, placeRows } from "../recap/layout";
import { landings, markAt } from "../recap/schedule";
import { geometry } from "./model";

// The turn recap's marks on the map (GDD v1.51): sprites that keep their size on screen, a row for
// each country, on a stem where the row is lifted off it. `schedule.ts` says when each lands and
// `layout.ts` where it sits; this draws them.

/** Texture pixels per unit of the icon grid, and the room its gold edge and shadow need. */
const DETAIL = 2;
const MARGIN = 6;

function iconTexture(draw: (ctx: CanvasRenderingContext2D) => void, gold: boolean): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = (ICON_GRID + MARGIN * 2) * DETAIL;
  canvas.height = canvas.width;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not draw a recap mark.");
  ctx.scale(DETAIL, DETAIL);
  ctx.translate(MARGIN, MARGIN);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (gold) {
    const { color, width, out, radius } = STORY_EDGE;
    ctx.beginPath();
    ctx.roundRect(-out, -out, ICON_GRID + out * 2, ICON_GRID + out * 2, radius);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  ctx.shadowColor = "#0b2b4b99";
  ctx.shadowBlur = 2 * DETAIL;
  ctx.shadowOffsetY = DETAIL;
  draw(ctx);
  return Texture.from(canvas);
}

const drawParts = (parts: readonly IconPart[]) => (ctx: CanvasRenderingContext2D) => {
  for (const part of parts) {
    const path = new Path2D(part.d);
    if (part.fill) {
      ctx.fillStyle = part.fill;
      ctx.fill(path);
    }
    // One shadow, under the whole mark.
    ctx.shadowColor = "transparent";
    ctx.strokeStyle = part.stroke ?? "none";
    ctx.lineWidth = part.width ?? 1;
    ctx.stroke(path);
  }
};

const drawChip = (chip: HTMLCanvasElement) => (ctx: CanvasRenderingContext2D) => {
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.roundRect(0.5, 0.5, ICON_GRID - 1, ICON_GRID - 1, 7);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.drawImage(chip, 2.5, 2.5, ICON_GRID - 5, ICON_GRID - 5);
};

interface Placed {
  mark: RecapMark;
  /** It has a story to read: a gold edge. */
  gold: boolean;
  index: number;
  sprite: Sprite;
  landsAt: number;
  /** Its own middle, in screen pixels from the country's center. */
  x: number;
  y: number;
}
interface Row {
  countryId: string;
  center: [number, number];
  box: Container;
  stem: Graphics;
  marks: Placed[];
}

export function createRecapMarks(
  timing: RecapTiming,
  chip: (sportId: string, icon: string) => HTMLCanvasElement,
  /** The player's emblem, which a loaded campaign can change. */
  emblem: () => string,
) {
  const container = new Container();
  container.eventMode = "none";
  const textures = new Map<string, Texture>();
  const texture = (
    name: string,
    gold: boolean,
    draw: () => (ctx: CanvasRenderingContext2D) => void,
  ) => {
    const key = `${name}/${gold}`;
    let made = textures.get(key);
    if (!made) {
      made = iconTexture(draw(), gold);
      textures.set(key, made);
    }
    return made;
  };
  const chipOf = (sportId: string, gold: boolean) => {
    const icon = emblem();
    const key = sportId === "player" ? `player/${icon}` : sportId;
    return texture(`chip/${key}`, gold, () => drawChip(chip(sportId, icon)));
  };
  let rows: Row[] = [];
  let shown = 1;
  let side = MARK.size;

  /** Everything at time `t` of the recap: 1 is how the marks stay until the next turn. */
  const draw = (t: number) => {
    shown = t;
    for (const row of rows) {
      let landed = 0;
      for (const { mark, gold, sprite, landsAt } of row.marks) {
        const { scale, turned } = markAt(t, landsAt, timing);
        landed = Math.max(landed, Math.min(1, scale));
        const size = (side / (ICON_GRID * DETAIL)) * scale;
        sprite.visible = scale > 0;
        sprite.scale.set(size);
        if (mark.kind === "leader") {
          // The old leader's chip narrows to its edge, and the new one opens from it.
          sprite.texture = chipOf((turned < 0.5 ? mark.fromId : mark.toId) ?? "player", gold);
          sprite.scale.x = size * Math.max(0.04, Math.abs(1 - 2 * turned));
        }
      }
      row.stem.alpha = landed;
    }
  };

  return {
    container,
    draw,
    /** The turn's marks, replacing the last turn's; `told` says which have a story to read. */
    set(marks: readonly RecapMark[], told: (mark: RecapMark) => boolean) {
      for (const child of container.removeChildren()) child.destroy({ children: true });
      const times = landings(marks, timing);
      const byCountry = new Map<string, Row>();
      marks.forEach((mark, index) => {
        const center = geometry.markets[mark.countryId]?.center;
        if (!center) return;
        let row = byCountry.get(mark.countryId);
        if (!row) {
          const box = new Container();
          const stem = new Graphics();
          box.position.set(...center);
          box.addChild(stem);
          container.addChild(box);
          row = { countryId: mark.countryId, center, box, stem, marks: [] };
          byCountry.set(mark.countryId, row);
        }
        const { kind } = mark;
        const gold = told(mark);
        const sprite = new Sprite(
          kind === "leader"
            ? chipOf(mark.toId ?? "player", gold)
            : texture(kind, gold, () => drawParts(RECAP_ICONS[kind])),
        );
        sprite.anchor.set(0.5);
        row.box.addChild(sprite);
        row.marks.push({ mark, gold, index, sprite, landsAt: times[index] ?? 0, x: 0, y: 0 });
      });
      rows = [...byCountry.values()];
      draw(shown);
    },
    /** Places every row at this scale and mark size; `about` says what else is on a country. */
    layout(
      scale: number,
      size: number,
      about: (countryId: string) => Pick<MarkRow, "busy" | "below">,
    ) {
      if (size !== side) {
        side = size;
        draw(shown);
      }
      const places = placeRows(
        rows.map(({ countryId, center, marks }) => ({
          countryId,
          x: center[0] * scale,
          y: center[1] * scale,
          count: marks.length,
          ...about(countryId),
        })),
        side,
      );
      for (const row of rows) {
        const { dx, dy } = places.get(row.countryId) ?? { dx: 0, dy: 0 };
        row.box.scale.set(1 / scale);
        row.marks.forEach((placed, i) => {
          placed.x = dx + (i - (row.marks.length - 1) / 2) * (side + MARK.gap);
          placed.y = dy;
          placed.sprite.position.set(placed.x, placed.y);
        });
        row.stem.clear();
        if (dx === 0 && dy === 0) continue;
        for (const stroke of [
          { color: 0xffffff, width: 4 },
          { color: 0x213e6a, width: 1.8 },
        ])
          row.stem.moveTo(0, 0).lineTo(dx, dy).stroke(stroke);
        row.stem.circle(0, 0, 2.6).fill(0x213e6a).stroke({ color: 0xffffff, width: 1.2 });
      }
    },
    /** The landed mark at a point of the map, with its middle there. */
    hit(x: number, y: number, scale: number) {
      for (const { center, marks } of rows)
        for (const placed of marks) {
          if (placed.sprite.scale.y <= 0) continue;
          const left = (x - center[0]) * scale - placed.x;
          const top = (y - center[1]) * scale - placed.y;
          if (Math.max(Math.abs(left), Math.abs(top)) > side / 2) continue;
          return {
            index: placed.index,
            countryId: placed.mark.countryId,
            storyId: placed.gold ? placed.mark.eventId : null,
            x: center[0] + placed.x / scale,
            y: center[1] + placed.y / scale,
          };
        }
      return null;
    },
    /** Where the last mark is on the map, or the last with a story, for the smoke test. */
    spot(scale: number, gold = false): [number, number] | null {
      const all = rows.flatMap((row) => row.marks.map((placed) => ({ ...placed, row })));
      const last = all.filter((placed) => placed.gold || !gold).at(-1);
      if (!last) return null;
      const [x, y] = last.row.center;
      return [x + last.x / scale, y + last.y / scale];
    },
    /** How many marks have landed, for the smoke test. */
    landed: () =>
      rows.reduce((sum, row) => sum + row.marks.filter(({ sprite }) => sprite.visible).length, 0),
    destroy() {
      for (const made of textures.values()) made.destroy(true);
    },
  };
}
