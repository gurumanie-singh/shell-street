// A row of folders with stairs in between, for anything that goes from one folder to another.
// Deeper folders are further down, so the way to .. is always a climb.

import { arrange, frame, nameOf, type Ctx } from './box';
import { roomFor, type Room } from './rooms';
import { eyesInTheDark } from './sprites';
import { CELL_W, INK, PX, clamp, seg, type Stage } from './stage';

export const BOX_W = 250;
const HALL_W = 100;
const BOX_H = 140;
const STEP = 10;

const partsOf = (path: string): string[] => path.split('/').filter(Boolean);
const joined = (parts: string[]): string => '/' + parts.join('/');

/** Every folder you pass through, both ends included. */
export function route(from: string, to: string): string[] {
  const a = partsOf(from);
  const b = partsOf(to);
  let shared = 0;
  while (shared < a.length && shared < b.length && a[shared] === b[shared]) shared++;
  const out: string[] = [];
  for (let n = a.length; n >= shared; n--) out.push(joined(a.slice(0, n)));
  for (let n = shared + 1; n <= b.length; n++) out.push(joined(b.slice(0, n)));
  return out;
}

export interface Stop {
  path: string;
  x: number;
  /** Height of the floor. */
  floor: number;
  room: Room;
  lit: boolean;
}

export interface Passing {
  t: number;
  now: number;
  /** How much of the picture has been unrolled. */
  shown: number;
  /** Whoever is on the move: where they are, and whether the floor feels it yet. */
  x: number;
  on: boolean;
  /** When each folder first comes into sight. */
  seenAt: ReadonlyMap<string, number>;
  /** Leaves the files out, so there's space to work. */
  bare?: boolean;
}

export class Corridor {
  readonly stops: Stop[];
  /** Climbing goes left, everything else goes right. */
  readonly climbing: boolean;
  readonly total: number;
  readonly view: number;
  readonly start: Stop;
  readonly finish: Stop;
  readonly rows: number;

  constructor(
    readonly ctx: Ctx,
    readonly way: string[],
  ) {
    const depths = way.map((p) => partsOf(p).length);
    const shallow = Math.min(...depths);
    const drop = Math.max(...depths) - shallow > 2 ? 20 : 30;
    this.climbing = way.length > 1 && depths[depths.length - 1] < depths[0] && depths[depths.length - 1] === shallow;
    const top = 10;
    this.stops = (this.climbing ? [...way].reverse() : way).map((path, i) => ({
      path,
      x: 5 + i * (BOX_W + HALL_W),
      floor: top + BOX_H + (partsOf(path).length - shallow) * drop,
      room: roomFor(path, BOX_W / PX, 26, 'none'),
      lit: ctx.lit.has(path),
    }));
    this.total = this.stops[this.stops.length - 1].x + BOX_W + 5;
    this.view = ctx.cols * CELL_W;
    this.start = this.climbing ? this.stops[this.stops.length - 1] : this.stops[0];
    this.finish = this.climbing ? this.stops[0] : this.stops[this.stops.length - 1];
    this.rows = Math.ceil((Math.max(...this.stops.map((s) => s.floor)) + 10) / 20);
  }

  /** The floor under any x, stairs included. */
  floorAt(x: number): number {
    const { stops } = this;
    for (let i = 0; i < stops.length; i++) {
      const s = stops[i];
      if (x <= s.x + BOX_W && (x >= s.x || i === 0)) return s.floor;
      const n = stops[i + 1];
      if (n && x < n.x) {
        const rise = n.floor - s.floor;
        const count = Math.abs(rise) / STEP;
        const k = Math.floor(((x - s.x - BOX_W) / HALL_W) * (count + 1));
        return s.floor + Math.sign(rise) * STEP * clamp(k, 0, count);
      }
    }
    return stops[stops.length - 1].floor;
  }

  /** How far to scroll, to keep someone at x in the picture. */
  camera(x: number): number {
    return this.total <= this.view ? 0 : clamp(x - this.view / 2, 0, this.total - this.view);
  }

  /** When each folder comes into sight, for someone who walks from x0 to x1 during `walk`. */
  sights(x0: number, x1: number, walk: { from: number; to: number }): Map<string, number> {
    const pace = (walk.to - walk.from) / Math.max(1, Math.abs(x1 - x0));
    return new Map(this.stops.map((s) => [s.path, s === this.start ? 0 : walk.from + (Math.abs(s.x + (this.climbing ? BOX_W : 0) - x0) + 30) * pace]));
  }

  /** The rooms and the stairs. The caller has already scrolled the stage. */
  draw(stage: Stage, o: Passing): void {
    const { g } = stage;
    const { stops, climbing, view, way } = this;
    const near = (at: number, reach: number) => (o.on ? Math.exp(-(((at - o.x) / reach) ** 2)) : 0);
    const from = this.camera(o.x);

    stops.forEach((s, i) => {
      // Unroll the picture from the end you start at.
      const local = way.length === 1 ? o.shown : climbing || o.shown >= 1 ? 1 : clamp((o.shown * view - (s.x - from)) / BOX_W);
      const fade = climbing ? o.shown : 1;
      if (local <= 0) return;
      const y = s.floor - BOX_H;
      const here = o.x >= s.x - 20 && o.x <= s.x + BOX_W + 20;
      const alpha = (s.lit ? 0.9 : here ? 0.85 : 0.5) * fade;

      if (s.lit) {
        g.save();
        g.beginPath();
        g.rect(s.x, y, Math.ceil((local * BOX_W) / CELL_W) * CELL_W, BOX_H + 5);
        g.clip();
        stage.image(s.room.art, s.x, y + 10, PX, fade);
        const next = [stops[i - 1]?.path, stops[i + 1]?.path];
        const dir = this.ctx.fs.at(s.path);
        const inside = (dir?.kind === 'dir' && !o.bare ? [...dir.children.values()] : [])
          .filter((n) => !n.name.startsWith('.') && !next.includes((s.path === '/' ? '' : s.path) + '/' + n.name))
          .map((node) => ({ name: node.name, node }))
          .sort((a, b) => (a.node.kind === b.node.kind ? a.name.localeCompare(b.name) : a.node.kind === 'dir' ? -1 : 1));
        const { things } = arrange(inside, 2, BOX_W / PX - 2, 2);
        for (const thing of things) {
          const middle = s.x + thing.x * PX;
          const base = thing.folder ? y + 10 + s.room.floor * PX : s.floor - 5;
          const wave = thing.folder ? 0 : near(middle, 26) * 12;
          stage.image(thing.art, middle - (thing.art.width * PX) / 2, base - thing.art.height * PX - wave, PX, fade);
          stage.centred(thing.name, middle, y + 30 - thing.row * 18, {
            color: thing.folder ? INK.folder : INK.cream,
            solid: true,
            alpha: fade,
            bounce: (at) => -near(at, 24) * 7,
          });
        }
        g.restore();
      } else {
        [[0.3, 62], [0.56, 36], [0.82, 66]].forEach(([k0, dy]) =>
          stage.centred('?', s.x + BOX_W * k0, y + dy, { color: INK.line, alpha: 0.5 * local * fade, bounce: (at) => -near(at, 24) * 7 }),
        );
        const since = o.t - (o.seenAt.get(s.path) ?? 0);
        if (since > 0.2 && o.t % 2.3 > 0.13) eyesInTheDark(stage, s.room.resident, s.x + 15, y + 22, PX, seg(since, 0.2, 0.35) * fade);
      }

      const gap = (other: Stop | undefined, side: 'left' | 'right') =>
        other && { from: (side === 'left' ? this.floorAt(s.x - 1) : this.floorAt(s.x + BOX_W + 1)) - 80, to: s.floor };
      frame(stage, s.x, y, BOX_W, BOX_H, {
        title: nameOf(s.path),
        shown: local,
        alpha,
        titleAlpha: (here ? 1 : 0.6) * fade,
        left: gap(stops[i - 1], 'left'),
        right: gap(stops[i + 1], 'right'),
        floor: false,
      });
      stage.floor(s.x, s.x + local * BOX_W, (at) => s.floor + near(at, 14) * 4, () => alpha);
    });

    // The stairs in between.
    for (let i = 0; i < stops.length - 1; i++) {
      const a = stops[i];
      const x2 = a.x + BOX_W;
      const reveal = climbing || o.shown >= 1 ? 1 : clamp((o.shown * view - (x2 - from)) / HALL_W);
      const fade = (climbing ? o.shown : 1) * 0.55;
      if (reveal <= 0) continue;
      const points: [number, number][] = [];
      const count = Math.abs(stops[i + 1].floor - a.floor) / STEP;
      for (let n = 0; n <= count; n++) {
        const xa = x2 + (HALL_W * n) / (count + 1);
        const xb = x2 + (HALL_W * (n + 1)) / (count + 1);
        const y = a.floor + Math.sign(stops[i + 1].floor - a.floor) * STEP * n;
        if (xa > x2 + reveal * HALL_W) break;
        points.push([xa, y], [Math.min(xb, x2 + reveal * HALL_W), y]);
      }
      if (reveal >= 1) points.push([stops[i + 1].x, stops[i + 1].floor]);
      stage.path(points.map(([px, py]) => [px, py + near(px, 16) * 3]), fade);
      stage.path(points.map(([px, py]) => [px, py - 80]), fade);
    }
  }
}
