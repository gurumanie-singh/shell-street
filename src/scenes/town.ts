// The whole street, seen from far enough away to fit. It is drawn straight from the
// filesystem: houses are users, rooms are folders, and deeper folders are further down.
// One unit here is one fat pixel of a room, so zooming in on a house lands on real rooms.

import { subfolders, type Dir, type FileSystem } from '../linux/fs';
import { pathOf } from '../linux/fs';
import { roomFor, doorArt } from './rooms';
import { eyesInTheDark } from './sprites';
import { artFor } from './box';
import { INK, clamp, fill, mix, sheet, type Point, type Stage } from './stage';

export interface Seen {
  fs: FileSystem;
  /** Folders whose light is on. */
  lit: ReadonlySet<string>;
  /** Folders the player has heard of. */
  known: ReadonlySet<string>;
  /** Is the lighthouse working again? */
  lamp: boolean;
  /** Where you are, so your own folder is never left out. */
  cwd?: string;
}

export interface Camera {
  cx: number;
  cy: number;
  s: number;
}

/** Anything with a size to fit the street into. */
export interface Frame {
  width: number;
  height: number;
}

export interface Plot {
  path: string;
  x: number;
  y: number;
  w: number;
  h: number;
  depth: number;
}

export interface House {
  name: string;
  path: string;
  x: number;
  w: number;
  /** Outline of the house while it's dark, relative to its left edge and the ground. */
  outline: [number, number][][];
  marks: [number, number][];
  top: number;
  /** Where the front door is, from the left wall. */
  door: number;
}

const ROOM_H = 33;
const LEVEL = 41;

export const HOUSES: House[] = [
  {
    name: 'player',
    path: '/home/player',
    x: 0,
    w: 132,
    outline: [
      [[0, 0], [0, -37], [132, -37], [132, 0]],
      [[-4, -37], [30, -69], [102, -69], [136, -37]],
      [[104, -69], [104, -74], [113, -74], [113, -61]],
    ],
    marks: [[98, -13]],
    top: -74,
    door: 124,
  },
  {
    name: 'alex',
    path: '/home/alex',
    x: 168,
    w: 98,
    outline: [
      [[0, 0], [0, -37], [98, -37], [98, 0]],
      [[-6, -37], [49, -82], [104, -37]],
      [[70, 0], [70, -24], [86, -24], [86, 0]],
    ],
    marks: [[28, -13]],
    top: -82,
    door: 78,
  },
  {
    name: 'nova',
    path: '/home/nova',
    x: 300,
    w: 60,
    outline: [
      [[0, 0], [0, -102], [60, -102], [60, 0]],
      [[-5, -102], [65, -102]],
      [[0, -35], [60, -35]],
      [[0, -69], [60, -69]],
      [[36, 0], [36, -22], [50, -22], [50, 0]],
    ],
    marks: [[18, -12], [40, -46], [20, -80]],
    top: -102,
    door: 43,
  },
  {
    name: 'remy',
    path: '/home/remy',
    x: 394,
    w: 124,
    outline: [
      [[0, 0], [0, -46], [124, -46], [124, 0]],
      [[-10, -46], [10, -76], [114, -76], [134, -46]],
      [[84, 0], [84, -24], [101, -24], [101, 0]],
    ],
    marks: [[40, -16]],
    top: -76,
    door: 92,
  },
];

export const LIGHTHOUSE: House = {
  name: 'root',
  path: '/root',
  x: 562,
  w: 82,
  outline: [
    [[0, 0], [0, -37], [82, -37], [82, 0]],
    [[29, -37], [32, -88]],
    [[50, -88], [53, -37]],
    [[24, -88], [58, -88]],
    [[32, -88], [32, -104], [50, -104], [50, -88]],
    [[28, -104], [41, -116], [54, -104]],
    [[58, 0], [58, -24], [74, -24], [74, 0]],
  ],
  marks: [[28, -13], [41, -56]],
  top: -116,
  door: 66,
};
/** Where the light is, up in the lighthouse. */
export const LANTERN = { x: LIGHTHOUSE.x + 41, y: -96 };

export const EVERYONE: House[] = [...HOUSES, LIGHTHOUSE];

export const STREET = { left: -10, right: 648 };
/** The narrowest a room can be drawn, and how many can be stacked. */
const NARROW = 22;
const DEEP = 7;

export class Town {
  constructor(readonly seen: Seen) {}

  /** Where every known folder of a house is. The home folder is at street level, the rest is below it. */
  plots(house: House): Plot[] {
    const out: Plot[] = [];
    const place = (dir: Dir, x: number, w: number, depth: number) => {
      const path = pathOf(dir);
      out.push({ path, x: x + 2, y: depth === 0 ? -ROOM_H - 2 : 6 + (depth - 1) * LEVEL, w: w - 4, h: ROOM_H, depth });
      if (depth >= DEEP) return;
      let kids = subfolders(dir)
        .filter((d) => this.seen.known.has(pathOf(d)))
        .sort((a, b) => a.name.localeCompare(b.name));
      // Players can make as many folders as they like. When they don't all fit, the way to where you are goes first.
      const fits = Math.max(1, Math.floor(w / NARROW));
      if (kids.length > fits) {
        const mine = kids.find((d) => `${this.seen.cwd ?? ''}/`.startsWith(`${pathOf(d)}/`));
        kids = kids.filter((d) => d !== mine).slice(0, mine ? fits - 1 : fits);
        if (mine) kids.push(mine);
      }
      kids.forEach((kid, i) => {
        const [a, b] = [Math.round((w * i) / kids.length), Math.round((w * (i + 1)) / kids.length)];
        place(kid, x + a, b - a, depth + 1);
      });
    };
    const home = this.seen.fs.at(house.path);
    if (home?.kind === 'dir') place(home, house.x, house.w, 0);
    return out;
  }

  plotOf(path: string): Plot | null {
    const house = this.houseOf(path);
    return house ? (this.plots(house).find((p) => p.path === path) ?? null) : null;
  }

  houseOf(path: string): House | null {
    return EVERYONE.find((h) => path === h.path || path.startsWith(h.path + '/')) ?? null;
  }

  /** How far a house reaches, from chimney to cellar. */
  extent(house: House): { top: number; bottom: number } {
    const bottom = Math.max(0, ...this.plots(house).filter((p) => p.depth > 0).map((p) => p.y + p.h + 2));
    return { top: house.top, bottom };
  }

  private painted = new Map<string, { art: HTMLCanvasElement; x: number; y: number }>();

  /** The lit parts of a house, painted once and reused until another light comes on. */
  private paint(house: House): { art: HTMLCanvasElement; x: number; y: number } {
    const plots = this.plots(house);
    const key = house.name + (this.seen.lamp ? '!' : '') + plots.map((p) => p.path + (this.seen.lit.has(p.path) ? '*' : '')).join();
    const hit = this.painted.get(key);
    if (hit) return hit;

    const { bottom } = this.extent(house);
    const pad = 12;
    const ox = house.x - pad;
    const oy = house.top - 20;
    const g = sheet(house.w + pad * 2, bottom - oy + 6);
    g.translate(-ox, -oy);
    const lit = (p: string) => this.seen.lit.has(p);

    if (lit(house.path)) {
      if (bottom > 0) {
        fill(g, house.x - 4, 1, house.w + 8, bottom + 3, '#17100C');
        let n = 17;
        for (let i = 0; i < house.w * 0.9; i++) {
          n = (n * 73 + 41) % 997;
          const m = (n * 57 + 13) % 997;
          fill(g, house.x - 3 + (n % (house.w + 6)), 2 + (m % (bottom + 1)), 1 + (n % 2), 1, i % 4 ? '#2B1D14' : '#3E2A1C');
        }
      }
      this.roof(g, house);
      fill(g, house.x, -37, house.w, 37, house === LIGHTHOUSE ? '#8D97A5' : '#7A5238');
    }
    for (const p of plots) {
      if (!lit(p.path)) {
        fill(g, p.x - 2, p.y - 2, p.w + 4, p.h + 4, INK.night);
        continue;
      }
      if (p.depth > 0) fill(g, p.x - 2, p.y - 2, p.w + 4, p.h + 4, '#5F3F2B');
      const room = roomFor(p.path, p.w, p.h, p.w > 50 ? 'narrow' : 'none');
      g.drawImage(room.art, p.x, p.y);
      g.drawImage(room.resident.art, p.x + room.perch[0], p.y + room.perch[1]);
      const items = [...this.seen.fs.dir(p.path).children.values()].filter((n) => !n.name.startsWith('.'));
      const from = p.x + room.free[0] + 1;
      // Small rooms keep a clear spot by the ladder, for whoever is standing there.
      const space = room.free[1] - room.free[0] - (p.w < 90 ? 22 : 2);
      const show = items.slice(0, Math.floor(space / 11));
      show.forEach((n, i) => {
        const cx = from + ((i + 0.5) * space) / show.length;
        if (n.kind === 'dir') g.drawImage(doorArt(9, 12), Math.round(cx - 4.5), p.y + room.floor - 12);
        else {
          const art = artFor(n.name, n);
          g.drawImage(art, Math.round(cx - art.width / 2), p.y + room.feet - art.height);
        }
      });
    }
    // Ladders, from each room down to the ones below it.
    for (const p of plots) {
      if (p.depth === 0 || !lit(house.path)) continue;
      const x = Math.round(p.x + p.w - 9);
      const top = p.y - 8;
      const down = lit(p.path) ? p.y + 29 : p.y + 6;
      for (let y = top; y < down; y++) {
        fill(g, x, y, 1, 1, INK.tan);
        fill(g, x + 5, y, 1, 1, INK.tan);
        if ((y - top) % 3 === 1) fill(g, x, y, 6, 1, '#B98A5A');
      }
    }
    const made = { art: g.canvas, x: ox, y: oy };
    this.painted.set(key, made);
    return made;
  }

  private roof(g: CanvasRenderingContext2D, house: House): void {
    const tiles = (x: number, y: number, w: number, row: number, main: string, dark: string) => {
      const seam = row % 5 === 4;
      fill(g, x, y, w, 1, seam ? dark : main);
      if (!seam) for (let i = x + (Math.floor(row / 5) % 2 ? 4 : 9); i < x + w; i += 10) fill(g, i, y, 1, 1, dark);
    };
    if (house.name === 'nova') {
      // A tall tower with a telescope on top.
      const { x } = house;
      fill(g, x, -102, 60, 66, '#5A5F8C');
      for (let y = -98, row = 0; y < -38; y += 5, row++) for (let bx = row % 2 ? 6 : 1; bx < 58; bx += 11) fill(g, x + bx, y, 5, 1, '#4C5179');
      for (const y of [-69, -36]) fill(g, x, y, 60, 2, '#454A70');
      for (const [wx, wy] of [[14, -92], [38, -92], [26, -59]]) {
        fill(g, x + wx, wy, 9, 13, '#3A3F63');
        fill(g, x + wx + 1, wy + 1, 7, 11, INK.lamp);
        fill(g, x + wx + 2, wy + 2, 5, 5, INK.glow);
        fill(g, x + wx + 4, wy + 1, 1, 11, '#3A3F63');
        fill(g, x + wx + 1, wy + 6, 7, 1, '#3A3F63');
      }
      fill(g, x - 5, -104, 70, 3, '#7A80B5');
      for (let i = 0; i < 6; i++) fill(g, x - 4 + i * 13, -108, 4, 4, '#7A80B5');
      for (let i = 0; i < 16; i++) fill(g, x + 22 + i, -109 - Math.round(i * 0.4), 3, 4, i > 12 ? '#F6DE8C' : i < 4 ? '#8F5B2C' : '#D9B24C');
      fill(g, x + 28, -108, 2, 5, '#8F5B2C');
    } else if (house.name === 'remy') {
      // Wide and low, with a round window and a windsock.
      const { x } = house;
      for (let y = 0; y < 30; y++) {
        const inset = 10 - Math.round(y * 0.67);
        tiles(x + inset, -76 + y, house.w - inset * 2, y, '#5C8FA8', '#48748A');
      }
      fill(g, x, -46, house.w, 10, '#A9774A');
      for (let bx = 3; bx < house.w; bx += 9) fill(g, x + bx, -46, 1, 10, '#96683F');
      for (let dy = -8; dy <= 8; dy++) {
        const half = Math.round(Math.sqrt(64 - dy * dy));
        fill(g, x + 62 - half - 1, -61 + dy, half * 2 + 2, 1, '#F4E9CD');
        if (Math.abs(dy) < 7) fill(g, x + 62 - half + 1, -61 + dy, Math.max(1, half * 2 - 2), 1, INK.lamp);
      }
      fill(g, x + 62, -67, 1, 13, '#F4E9CD');
      fill(g, x + 56, -61, 13, 1, '#F4E9CD');
      fill(g, x + 104, -92, 2, 18, '#C9CDD6');
      for (let i = 0; i < 4; i++) fill(g, x + 106 + i * 5, -92 + i, 5, 7 - i, i % 2 ? '#F4F0E4' : '#E8893A');
    } else if (house === LIGHTHOUSE) {
      const { x } = house;
      for (let y = -88; y < -36; y++) {
        const half = 9 + ((y + 88) / 51) * 3;
        fill(g, x + Math.round(41 - half), y, Math.round(half * 2), 1, Math.floor((y + 88) / 13) % 2 ? '#F4F0E4' : '#C8443F');
        fill(g, x + Math.round(41 + half) - 3, y, 3, 1, Math.floor((y + 88) / 13) % 2 ? '#D8D2C0' : '#A83531');
      }
      for (const y of [-70, -52]) {
        fill(g, x + 39, y, 5, 7, '#3A4358');
        fill(g, x + 40, y + 1, 3, 5, this.seen.lamp ? INK.lamp : '#5A6478');
      }
      fill(g, x + 24, -89, 34, 3, '#3A4358');
      for (let i = 0; i < 5; i++) fill(g, x + 25 + i * 8, -94, 1, 5, '#3A4358');
      fill(g, x + 25, -94, 33, 1, '#3A4358');
      fill(g, x + 32, -104, 18, 15, this.seen.lamp ? INK.lamp : '#1C2438');
      if (this.seen.lamp) fill(g, x + 36, -101, 10, 9, INK.glow);
      for (const bx of [32, 41, 49]) fill(g, x + bx, -104, 1, 15, '#3A4358');
      for (let y = 0; y < 12; y++) fill(g, x + 41 - Math.round((y + 1) * 1.1), -116 + y, Math.round((y + 1) * 2.2), 1, y > 9 ? '#8F2F2B' : '#C8443F');
      fill(g, x + 40, -119, 2, 4, '#D9B24C');
      fill(g, x - 3, -40, house.w + 6, 4, '#C8443F');
    } else if (house.name === 'alex') {
      fill(g, house.x + 18, -76, 9, 24, '#7C5F4A');
      fill(g, house.x + 16, -78, 13, 3, '#9A7A60');
      for (let y = 0; y < 45; y++) {
        const half = Math.round((y + 1) * 1.23);
        tiles(house.x + 49 - half, -82 + y, half * 2, y, '#4B7F6A', '#3A6554');
      }
    } else {
      fill(g, house.x + 104, -74, 9, 20, '#8A4A3A');
      fill(g, house.x + 102, -76, 13, 3, '#A85C48');
      for (let y = 0; y < 32; y++) {
        const inset = Math.round(30 - y * 1.08);
        tiles(house.x + inset, -69 + y, house.w - inset * 2, y, '#B5533F', '#8F3F30');
      }
    }
  }

  /** Draws the street through a camera. `others` fades in every house but one. */
  draw(stage: Stage, cam: Camera, o: { t: number; only?: House | null; others?: number; stars?: number; ground?: number }): void {
    const { g } = stage;
    const at = (x: number, y: number): [number, number] => this.toStage(stage, cam, x, y);
    const others = o.others ?? 1;

    const stars = o.stars ?? 1;
    if (stars > 0) {
      let n = 7;
      for (let i = 0; i < 46; i++) {
        n = (n * 73 + 41) % 997;
        const m = (n * 57 + 13) % 997;
        const x = ((n / 997) * stage.width * 1.2 - cam.cx * 0.06 + stage.width) % (stage.width * 1.1);
        const y = 4 + (m / 997) * stage.height * 0.62;
        stage.rect(Math.round(x), Math.round(y), 2, 2, '#FFFFFF', stars * (0.3 + 0.3 * Math.sin(o.t * 1.3 + i * 1.9)));
      }
    }

    const [, ground] = at(0, 0);
    stage.path([[-5, ground], [stage.width + 5, ground]], 0.5 * (o.ground ?? 1));

    if (this.seen.lamp && others > 0) this.beam(stage, cam, o.t, !o.only || o.only === LIGHTHOUSE ? 1 : others);

    for (const house of EVERYONE) {
      const alpha = !o.only || house === o.only ? 1 : others;
      if (alpha <= 0) continue;
      const homeLit = this.seen.lit.has(house.path);
      if (homeLit) {
        const { art, x, y } = this.paint(house);
        const [sx, sy] = at(x, y);
        g.globalAlpha = alpha;
        g.imageSmoothingEnabled = false;
        g.drawImage(art, sx, sy, art.width * cam.s, art.height * cam.s);
        g.globalAlpha = 1;
      } else {
        for (const line of house.outline) stage.path(line.map(([x, y]) => at(house.x + x, y)), 0.6 * alpha);
        for (const [x, y] of house.marks) {
          const [sx, sy] = at(house.x + x, y);
          stage.centred('?', sx, sy - 10, { color: INK.line, alpha: 0.5 * alpha });
        }
      }
      for (const p of this.plots(house)) {
        if (p.depth === 0 || this.seen.lit.has(p.path)) continue;
        const [x0, y0] = at(p.x - 2, p.y - 2);
        const [x1, y1] = at(p.x + p.w + 2, p.y + p.h + 2);
        stage.path([[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], 0.7 * alpha);
        const [mx, my] = at(p.x + p.w * 0.62, p.y + p.h * 0.55);
        stage.centred('?', mx, my - 10, { color: INK.line, alpha: 0.5 * alpha });
        const r = roomFor(p.path, 60, ROOM_H, 'narrow').resident;
        if (o.t % 2.7 > 0.13) {
          const [ex, ey] = at(p.x + 5, p.y + 4);
          eyesInTheDark(stage, r, ex, ey, cam.s, alpha);
        }
      }
    }
  }

  /** The light of the lighthouse, going round and round over the roofs. */
  beam(stage: Stage, cam: Camera, t: number, alpha = 1): void {
    const [lx, ly] = this.toStage(stage, cam, LANTERN.x, LANTERN.y);
    const { g } = stage;
    g.fillStyle = INK.lamp;
    for (const r of [16, 30, 50]) {
      g.globalAlpha = 0.09 * alpha;
      g.beginPath();
      g.arc(lx, ly, r * Math.max(0.6, cam.s), 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
    for (const side of [0, Math.PI]) {
      const turn = Math.cos(t * 0.7 + side);
      const reach = turn * 640 * cam.s;
      const steps = Math.ceil(Math.abs(reach) / 10);
      for (let i = 0; i < steps; i++) {
        const h = Math.round((8 + i * 10 * 0.13 * (1.4 - Math.abs(turn) * 0.6)) / 5) * 5;
        stage.rect(lx + Math.sign(turn) * i * 10 - (turn < 0 ? 10 : 0), ly - h / 2 + i * 0.5, 10, h, INK.glow, 0.2 * alpha * (1 - i / steps) * Math.min(1, Math.abs(turn) * 2));
      }
    }
  }

  toStage(stage: Frame, cam: Camera, x: number, y: number): [number, number] {
    return [(x - cam.cx) * cam.s + stage.width / 2, (y - cam.cy) * cam.s + stage.height / 2];
  }

  /** Where someone standing in a folder has their feet. */
  footing(path: string): Point {
    let p = this.plotOf(path);
    // Too deep down to draw? Then stand in the nearest room above it.
    for (let up = path; !p && up.lastIndexOf('/') > 0; p = this.plotOf(up)) up = up.slice(0, up.lastIndexOf('/'));
    if (p) return { x: p.w < 90 ? p.x + p.w - 17 : p.x + p.w / 2, y: p.y + p.h - (this.seen.lit.has(path) ? 3 : 0) };
    return { x: path === '/' ? 540 : 150, y: 0 };
  }

  /** A camera that fits the whole street, leaving room for labels at the top. */
  wide(stage: Frame, labels: number): Camera {
    const below = Math.max(...EVERYONE.map((h) => this.extent(h).bottom));
    const tallest = -LIGHTHOUSE.top;
    const s = Math.min(1.12, stage.width / (STREET.right - STREET.left + 6), (stage.height - labels - 10) / (tallest + below));
    const cx = (STREET.left + STREET.right) / 2;
    // Low enough that the sky feels big, high enough that the cellars fit.
    const groundY = stage.height - 8 - Math.max(below, 16) * s;
    return { cx, cy: (stage.height / 2 - groundY) / s, s };
  }

  /** The names above the roofs, joined up as a tree with / at the top. */
  tree(stage: Stage, cam: Camera, show: { names: number; home: number; root: number; bright?: string }): { names: Record<string, Point>; home: Point; root: Point } {
    const mid = (h: House) => this.toStage(stage, cam, h.x + h.w / 2, 0)[0];
    const ROW = { root: 4, home: 30, names: 56 };
    const xs = HOUSES.map(mid);
    const homeX = (xs[0] + xs[xs.length - 1]) / 2;
    const lightX = mid(LIGHTHOUSE);
    const rootX = (homeX + lightX) / 2;
    const names: Record<string, Point> = {};
    const branch = (from: number, to: number[], y: number, a: number, over: string) => {
      if (a <= 0) return;
      const half = (over.length * CELL) / 2 + 6;
      const lo = Math.min(...to);
      const hi = Math.max(...to);
      const l = mix(from, lo, a);
      const r = mix(from, hi, a);
      if (l < from - half) stage.path([[from - half, y], [l, y]], 0.55 * a);
      if (r > from + half) stage.path([[from + half, y], [r, y]], 0.55 * a);
      for (const x of to) if (Math.abs(x - from) > half && x >= l - 1 && x <= r + 1) stage.path([[x, y], [x, y + 13]], 0.55 * a);
    };
    branch(rootX, [homeX, lightX], ROW.root + 10, show.root, '/');
    branch(homeX, xs, ROW.home + 10, show.home, 'home');
    if (show.root > 0) stage.centred('/', rootX, ROW.root, { color: INK.folder, alpha: show.root, solid: true });
    if (show.home > 0) stage.centred('home', homeX, ROW.home, { color: INK.folder, alpha: show.home, solid: true });
    HOUSES.forEach((h, i) => {
      names[h.name] = { x: xs[i], y: ROW.names };
      stage.centred(h.name, xs[i], ROW.names, { color: INK.folder, alpha: show.names * (h.name === show.bright || this.seen.lit.has(h.path) ? 1 : 0.6), solid: true });
    });
    stage.centred('root', lightX, ROW.home, { color: INK.folder, alpha: (this.seen.lit.has(LIGHTHOUSE.path) || show.bright === 'root' ? 1 : 0.6) * clamp(show.root * 2 - 1), solid: true });
    return { names, home: { x: homeX, y: ROW.home }, root: { x: rootX, y: ROW.root } };
  }
}

const CELL = 10;
