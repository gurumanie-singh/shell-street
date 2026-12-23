// The outlined box a folder is drawn in, and the things that stand around inside it.

import type { Node } from '../linux/fs';
import { cat, paper, picture, program, type Art, type Resident } from './sprites';
import { doorArt, type Room } from './rooms';
import { CELL_H, CELL_W, INK, PX, sheet, type Stage } from './stage';
import type { Seen } from './town';

export interface Ctx extends Seen {
  /** How many letters wide the terminal is. */
  cols: number;
  cwd: string;
  user: string;
  hat: boolean;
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

export function artFor(name: string, node: Node): Art {
  if (name === '..') return doorArt(11, 13, true);
  if (node.kind === 'dir') return doorArt();
  if (node.owner === 'root' && node.mode & 0o100) return name === 'cat' ? cat('sit') : program();
  if (name.startsWith('.')) return paper.shy();
  if (/\.(gif|png|jpg)$/.test(name)) return picture();
  if (name.startsWith('blueprint')) return paper.blueprint();
  if (name.startsWith('notes')) return paper.notes();
  if (name.startsWith('loans') || name.startsWith('passwd')) return paper.ledger();
  if (name.startsWith('thank')) return paper.letter();
  return paper.plain();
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

/** Draws a room spreading out from its lamp, in rough-edged pixels. `lit` runs from 0 to 1. */
export function lightUp(stage: Stage, room: Room, paint: (g: CanvasRenderingContext2D) => void, x: number, y: number, lit: number): void {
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
  if (lit < 1) {
    if (!speckle.length) for (let i = 0, n = 5; i < 997; i++) speckle.push(((n = (n * 73 + 41) % 997) % 100) / 11);
    const far = Math.max(room.lamp[0], room.w - room.lamp[0]) + 14;
    const reach = lit * far;
    const data = mask.createImageData(room.w, room.h);
    for (let py = 0; py < room.h; py++) {
      for (let px = 0; px < room.w; px++) {
        const d = Math.hypot(px - room.lamp[0], (py - room.lamp[1]) * 1.3) + speckle[(px * 31 + py * 17) % 997];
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
