// The outlined box a folder is drawn in, and the things that stand around inside it.

import type { Node } from '../linux/fs';
import { cat, eyesInTheDark, hero, paper, picture, plane, program, shutEyes, type Art, type Hat, type Pose, type Resident } from './sprites';
import { doorArt, roomFor, type Room } from './rooms';
import { CELL_H, CELL_W, INK, PX, hump, seg, sheet, type Stage } from './stage';
import type { Seen } from './town';

export interface Ctx extends Seen {
  /** How many letters wide the terminal is. */
  cols: number;
  cwd: string;
  user: string;
  hat: Hat | null;
  /** True the first time this command is acted out, when it gets the full performance. */
  first: boolean;
}

export const nameOf = (path: string): string => (path === '/' ? '/' : path.slice(path.lastIndexOf('/') + 1));

interface Gap {
  from: number;
  to: number;
}

/**
 * An outline with a title in its top edge. x, y is the middle of the top left corner.
 * `shown` draws it in from the left, one letter at a time, like something being typed.
 */
export function frame(
  stage: Stage,
  x: number,
  y: number,
  w: number,
  h: number,
  o: { title: string; shown?: number; alpha?: number; titleAlpha?: number; left?: Gap; right?: Gap; floor?: boolean },
): void {
  const shown = o.shown ?? 1;
  if (shown <= 0) return;
  const { g } = stage;
  const alpha = o.alpha ?? 0.9;
  g.save();
  g.beginPath();
  g.rect(x - 6, y - CELL_H, Math.ceil(((w + 12) * shown) / CELL_W) * CELL_W, h + CELL_H * 3);
  g.clip();
  stage.path([[x, y], [x + w, y]], alpha);
  const side = (sx: number, gap?: Gap) => {
    if (!gap) return stage.path([[sx, y], [sx, y + h]], alpha);
    stage.path([[sx, y], [sx, gap.from]], alpha);
    if (gap.to < y + h - 1) stage.path([[sx, gap.to], [sx, y + h]], alpha);
  };
  side(x, o.left);
  side(x + w, o.right);
  if (o.floor !== false) stage.path([[x, y + h], [x + w, y + h]], alpha);
  stage.text(` ${o.title} `, x + 15, y - 10, { color: INK.folder, solid: true, alpha: o.titleAlpha ?? 1 });
  g.restore();
}

export interface Thing {
  name: string;
  art: Art;
  folder: boolean;
  shy: boolean;
  /** Middle, in fat pixels from the left wall. */
  x: number;
  /** Which row its name hangs on, 0 being the lowest. */
  row: number;
}

/** Files that look like what they are. Anything else is a plain sheet of paper. */
const PORTRAITS: [string, () => Art][] = [
  ['blueprint', paper.blueprint],
  ['notes', paper.notes],
  ['plans', paper.notes],
  ['to-do', paper.notes],
  ['clear-out', paper.notes],
  ['manual', paper.notes],
  ['loans', paper.ledger],
  ['passwd', paper.ledger],
  ['guest-list', paper.ledger],
  ['thank', paper.letter],
  ['letter', paper.letter],
  ['star-map', paper.stars],
  ['spare-map', paper.stars],
  ['comet', paper.photo],
  ['untitled', paper.photo],
  ['moon', paper.photo],
  ['blurry', paper.photo],
  ['plane', () => plane('#F6D3C4', '#D1495B')],
  ['glider', () => plane('#BFD4F2', '#5B6FA8')],
  ['arrow', () => plane('#F7DC7C', '#C99A3B')],
  ['receipt', paper.receipt],
  ['crumbs', paper.crumbs],
  ['cobweb', paper.cobweb],
  ['lens', paper.lens],
  ['oil', paper.oil],
  ['wick', paper.wick],
];
/** These are things, so they look the same with nothing written on them. */
const THINGS = ['wick', 'lens', 'oil', 'cobweb', 'crumbs'];

export function artFor(name: string, node: Node): Art {
  if (name === '..') return doorArt(11, 13, true);
  if (node.kind === 'dir') return doorArt();
  if (node.owner === 'root' && node.mode & 0o100) return name === 'cat' ? cat('sit') : program();
  if (name.startsWith('.')) return paper.shy();
  if (/\.(gif|png|jpg)$/.test(name)) return picture();
  if (!node.text && !THINGS.some((n) => name.startsWith(n))) return paper.blank();
  return PORTRAITS.find(([start]) => name.startsWith(start))?.[1]() ?? paper.plain();
}

/**
 * Spreads things along the floor so their names don't collide. Names go on up to three
 * rows when it's tight. Returns how many had to be left out.
 */
export function arrange(items: { name: string; node: Node }[], from: number, to: number, rows = 3): { things: Thing[]; hidden: number } {
  const space = to - from;
  const widths = (list: typeof items) => list.map((i) => ({ name: [...i.name].length * 2, art: artFor(i.name, i.node).width }));
  for (let count = Math.min(items.length, Math.floor(space / 9)); count > 0; count--) {
    const list = items.slice(0, count);
    const w = widths(list);
    for (let levels = 1; levels <= Math.min(rows, count); levels++) {
      const centres: number[] = [];
      if (levels === 1) {
        const total = w.reduce((sum, i) => sum + Math.max(i.name, i.art), 0);
        const gap = (space - total) / count;
        if (gap < 2) continue;
        let x = from + gap / 2;
        for (const i of w) {
          const own = Math.max(i.name, i.art);
          centres.push(x + own / 2);
          x += own + gap;
        }
      } else {
        for (let i = 0; i < count; i++) centres.push(from + (space * (i + 0.5)) / count);
      }
      const clamped = centres.map((c, i) => Math.max(from + w[i].name / 2 - 3, Math.min(to - w[i].name / 2 + 3, c)));
      const clear = clamped.every((c, i) => {
        const j = i - levels;
        return j < 0 || c - clamped[j] >= (w[i].name + w[j].name) / 2 + 1;
      });
      if (!clear) continue;
      return {
        things: list.map((item, i) => ({
          name: item.name,
          art: artFor(item.name, item.node),
          folder: item.node.kind === 'dir',
          shy: item.name.startsWith('.') && item.name !== '.' && item.name !== '..',
          x: Math.round(centres[i]),
          row: i % levels,
        })),
        hidden: items.length - count,
      };
    }
  }
  return { things: [], hidden: items.length };
}

const scratch = new Map<string, { page: CanvasRenderingContext2D; mask: CanvasRenderingContext2D }>();
const speckle: number[] = [];

/** A pool of light in a dark room, in fat pixels. */
export interface Glow {
  x: number;
  y: number;
  r: number;
}

/** Draws a room spreading out from its lamp, in rough-edged pixels. `lit` runs from 0 to 1. With a `glow`, only that part shows. */
export function lightUp(stage: Stage, room: Room, paint: (g: CanvasRenderingContext2D) => void, x: number, y: number, lit: number, glow: Glow | null = null): void {
  if (lit <= 0) return;
  const key = `${room.w}x${room.h}`;
  let pads = scratch.get(key);
  if (!pads) {
    pads = { page: sheet(room.w, room.h), mask: sheet(room.w, room.h) };
    scratch.set(key, pads);
  }
  const { page, mask } = pads;
  page.globalCompositeOperation = 'source-over';
  page.clearRect(0, 0, room.w, room.h);
  page.drawImage(room.art, 0, 0);
  paint(page);
  if (lit < 1 || glow) {
    if (!speckle.length) for (let i = 0, n = 5; i < 997; i++) speckle.push(((n = (n * 73 + 41) % 997) % 100) / 11);
    const from = glow ? [glow.x, glow.y] : room.lamp;
    const far = Math.max(room.lamp[0], room.w - room.lamp[0]) + 14;
    const reach = glow ? glow.r : lit * far;
    const data = mask.createImageData(room.w, room.h);
    for (let py = 0; py < room.h; py++) {
      for (let px = 0; px < room.w; px++) {
        const d = Math.hypot(px - from[0], (py - from[1]) * 1.3) + speckle[(px * 31 + py * 17) % 997] * (glow ? 0.35 : 1);
        if (d < reach) data.data[(py * room.w + px) * 4 + 3] = 255;
      }
    }
    mask.putImageData(data, 0, 0);
    page.globalCompositeOperation = 'destination-in';
    page.drawImage(mask.canvas, 0, 0);
    page.globalCompositeOperation = 'source-over';
  }
  stage.image(page.canvas, x, y, PX);
}

/** Someone talking. Letters arrive one at a time. */
export function say(stage: Stage, words: string, middle: number, y: number, shown: number, color: string = INK.cream): void {
  if (shown <= 0) return;
  const w = [...words].length * CELL_W;
  const x = Math.max(8, Math.min(stage.width - w - 8, middle - w / 2));
  stage.text([...words].slice(0, Math.ceil(shown * [...words].length)).join(''), x, y, { color, solid: true });
}

/** A resident's line goes over their head, or beside it when they're up near the ceiling. */
export function answerFrom(stage: Stage, r: Resident, x: number, y: number, words: string, shown: number): void {
  const w = r.art.width * PX;
  const half = ([...words].length * CELL_W) / 2;
  if (y - 24 >= 22) say(stage, words, x + w / 2, y - 24, shown, INK.lamp);
  else say(stage, words, x + w + 10 + half, y + r.eyes.at[0][1] * PX - 2, shown, INK.lamp);
}

export const talk = (words: string): number => Math.max(0.4, [...words].length / 26);

/** A room seen from the side, with you on the left and whoever lives there. Most commands are acted out in one. */
export class RoomView {
  readonly cols: number;
  /** Width of the room in fat pixels. */
  readonly wide: number;
  readonly room: Room;
  readonly lit: boolean;
  readonly left = CELL_W / 2;
  readonly top = 10;
  readonly inside = 20;
  /** Where feet go, in units. */
  readonly ground: number;
  /** Where you stand, in fat pixels. */
  readonly you: number;
  readonly enter: { from: number; to: number; land: { x: number; y: number } };
  /** Is it the worker who lives here? Then there's one less neighbour in the corner. */
  readonly host: boolean;

  constructor(
    readonly ctx: Ctx,
    readonly folder: string,
    worker: Art | null = null,
  ) {
    this.cols = Math.min(ctx.cols, 76);
    this.wide = (this.cols - 1) * 2;
    this.room = roomFor(folder, this.wide, 34, this.wide > 104 ? 'full' : 'narrow');
    this.lit = ctx.lit.has(folder);
    this.ground = this.inside + this.room.feet * PX;
    this.host = this.room.resident.art === worker;
    this.you = (this.host ? this.room.clear : this.room.free[0]) + 5;
    this.enter = { from: 0.2, to: 0.65, land: { x: this.x(this.you), y: this.ground } };
  }

  /** From fat pixels to units. */
  x(px: number): number {
    return this.left + px * PX;
  }
  y(px: number): number {
    return this.inside + px * PX;
  }

  /** `n` places on the floor, spread out between two others. */
  spots(n: number, from: number, to: number): number[] {
    return Array.from({ length: n }, (_, i) => Math.round(from + ((to - from) * (i + 0.5)) / n));
  }

  /**
   * The room itself. `behind` paints on the back wall, in fat pixels. In a dark room only a pool of light
   * shows, wherever the work is being done.
   */
  draw(stage: Stage, now: number, shown: number, o: { glow?: Glow | null; behind?: (g: CanvasRenderingContext2D) => void } = {}): void {
    const { room, left, inside } = this;
    const { g } = stage;
    const home = !this.host;
    const [px, py] = [this.x(room.perch[0]), this.y(room.perch[1])];
    const blinking = now % 2.6 < 0.13;
    if (this.lit || o.glow) {
      g.save();
      g.beginPath();
      g.rect(0, 0, left + Math.ceil(shown * this.cols) * CELL_W, stage.height);
      g.clip();
      const paint = (c: CanvasRenderingContext2D) => {
        o.behind?.(c);
        if (home) c.drawImage(room.resident.art, room.perch[0], room.perch[1]);
      };
      lightUp(stage, room, paint, left, inside, 1, this.lit ? null : o.glow);
      g.restore();
    }
    if (home && shown >= 1) {
      if (this.lit && blinking) shutEyes(stage, room.resident, px, py);
      else if (!this.lit && !blinking) eyesInTheDark(stage, room.resident, px, py);
    }
    frame(stage, left, this.top, this.wide * PX, inside + room.h * PX - this.top, { title: nameOf(this.folder), shown, alpha: this.lit ? 0.95 : 0.6 });
  }

  /** You, watching. */
  hero(stage: Stage, t: number, now: number, pose: Pose & { x?: number; up?: number } = {}): void {
    if (t < this.enter.to) return;
    hero(stage.g, pose.x ?? this.enter.land.x, this.ground - (pose.up ?? 0), {
      hat: this.ctx.hat,
      look: 1,
      squash: hump(seg(t, this.enter.to, this.enter.to + 0.15)) * 0.16,
      blink: now % 3.1 > 2.98,
      ...pose,
    });
  }

  /** Keeps whatever `paint` draws inside the walls. */
  clipped(stage: Stage, paint: () => void): void {
    const { g } = stage;
    g.save();
    g.beginPath();
    g.rect(this.left, this.inside - 9, this.wide * PX, this.room.h * PX + 9);
    g.clip();
    paint();
    g.restore();
  }
}

/** The outline of a door, for rooms where the light is still off. */
export function doorway(stage: Stage, view: RoomView, middle: number, alpha = 0.6): void {
  const [x, y] = [view.x(Math.round(middle - 5.5)), view.y(view.room.floor - 13)];
  const [w, h] = [11 * PX, 13 * PX];
  stage.path([[x, y + h], [x, y], [x + w, y], [x + w, y + h]], alpha);
  stage.rect(x + w - 10, y + h * 0.55, 3, 3, INK.lamp, alpha + 0.2);
}

/** A name, typed out letter by letter over the middle of something. */
export function label(stage: Stage, name: string, x: number, y: number, k: number, folder = false, room = 22): void {
  if (k <= 0) return;
  const letters = [...(([...name].length > room) ? [...name].slice(0, room - 1).join('') + '…' : name)];
  const half = letters.length * 5;
  const at = Math.max(half + 4, Math.min(stage.width - half - 4, x));
  stage.text(letters.slice(0, Math.ceil(k * letters.length)).join(''), at - half, y, { color: folder ? INK.folder : INK.cream, solid: true });
}
