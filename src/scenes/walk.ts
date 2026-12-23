// cd: you walk from one folder to the next. Deeper folders are further down, so .. is a climb back up.

import { arrange, frame, nameOf, type Ctx } from './box';
import { roomFor, type Room } from './rooms';
import { eyesInTheDark, hero } from './sprites';
import { CELL_W, INK, PX, Timeline, clamp, hump, mix, seg, type Scene, type Stage } from './stage';

const BOX_W = 250;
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

interface Stop {
  path: string;
  x: number;
  /** Height of the floor. */
  floor: number;
  room: Room;
  lit: boolean;
}

export function walkScene(ctx: Ctx, from: string, to: string): Scene {
  const way = route(from, to);
  const depths = way.map((p) => partsOf(p).length);
  const shallow = Math.min(...depths);
  const drop = Math.max(...depths) - shallow > 2 ? 20 : 30;
  // Climbing goes left, everything else goes right.
  const climbing = way.length > 1 && depths[depths.length - 1] < depths[0] && depths[depths.length - 1] === shallow;
  const order = climbing ? [...way].reverse() : way;
  const top = 10;
  const stops: Stop[] = order.map((path, i) => ({
    path,
    x: 5 + i * (BOX_W + HALL_W),
    floor: top + BOX_H + (partsOf(path).length - shallow) * drop,
    room: roomFor(path, BOX_W / PX, 26, 'none'),
    lit: ctx.lit.has(path),
  }));
  const total = stops[stops.length - 1].x + BOX_W + 5;
  const view = ctx.cols * CELL_W;

  /** The floor under any x, stairs included. */
  const floorAt = (x: number): number => {
    for (let i = 0; i < stops.length; i++) {
      const s = stops[i];
      if (x <= s.x + BOX_W) {
        if (x >= s.x || i === 0) return s.floor;
      }
      const n = stops[i + 1];
      if (n && x < n.x) {
        const rise = n.floor - s.floor;
        const count = Math.abs(rise) / STEP;
        const k = Math.floor(((x - s.x - BOX_W) / HALL_W) * (count + 1));
        return s.floor + Math.sign(rise) * STEP * clamp(k, 0, count);
      }
    }
    return stops[stops.length - 1].floor;
  };

  const start = climbing ? stops[stops.length - 1] : stops[0];
  const finish = climbing ? stops[0] : stops[stops.length - 1];
  const x0 = way.length === 1 ? start.x + 120 : climbing ? start.x + 175 : start.x + 75;
  const x1 = way.length === 1 ? x0 : climbing ? finish.x + 110 : finish.x + 150;

  const T = new Timeline();
  const outline = T.next(0.45);
  const enter = { from: 0.25, to: 0.7, land: { x: 0, y: floorAt(x0) } };
  T.end = 0.8;
  const walk = way.length === 1 ? T.next(0.7) : T.next(Math.abs(x1 - x0) / (way.length > 2 ? 330 : 235), 0.05);
  T.wait(way.length === 1 ? 0.1 : 0.45);

  const camera = (x: number): number => (total <= view ? 0 : clamp(x - view / 2, 0, total - view));
  enter.land.x = x0 - camera(x0);
  const rows = Math.ceil((Math.max(...stops.map((s) => s.floor)) + 10) / 20);
  const seenAt = new Map(stops.map((s) => [s.path, s === start ? 0 : walk.from + ((Math.abs(s.x + (climbing ? BOX_W : 0) - x0) + 30) / Math.max(1, Math.abs(x1 - x0))) * (walk.to - walk.from)]));

  return {
    cols: ctx.cols,
    rows,
    end: T.end,
    enter,
    exit: { x: x1 - camera(x1), y: floorAt(x1) },
    hat: ctx.hat,
    label:
      way.length === 1
        ? `You are still in ${nameOf(to)}.`
        : `The cursor walks ${climbing ? 'back up' : 'through a door'} from ${nameOf(from)} into ${nameOf(to)}.`,
    draw(stage: Stage, t: number): void {
      const { g } = stage;
      const k = walk.at(t);
      const x = mix(x0, x1, k);
      const walking = k > 0 && k < 1 && way.length > 1;
      const cam = camera(x);
      const on = t >= enter.to ? 1 : 0;
      const near = (at: number, reach: number) => on * Math.exp(-(((at - x) / reach) ** 2));
      const shown = outline.at(t);

      g.save();
      g.translate(-cam, 0);
      stops.forEach((s, i) => {
        // Unroll the picture from the end you start at.
        const local = way.length === 1 ? shown : climbing || shown >= 1 ? 1 : clamp((shown * view - (s.x - camera(x0))) / BOX_W);
        const fade = climbing ? shown : 1;
        if (local <= 0) return;
        const y = s.floor - BOX_H;
        const here = x >= s.x - 20 && x <= s.x + BOX_W + 20;
        const alpha = (s.lit ? 0.9 : here ? 0.85 : 0.5) * fade;

        if (s.lit) {
          g.save();
          g.beginPath();
          g.rect(s.x, y, Math.ceil((local * BOX_W) / CELL_W) * CELL_W, BOX_H + 5);
          g.clip();
          stage.image(s.room.art, s.x, y + 10, PX, fade);
          const next = [stops[i - 1]?.path, stops[i + 1]?.path];
          const inside = [...ctx.fs.dir(s.path).children.values()]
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
          const since = t - (seenAt.get(s.path) ?? 0);
          if (since > 0.2 && t % 2.3 > 0.13) eyesInTheDark(stage, s.room.resident, s.x + 15, y + 22, PX, seg(since, 0.2, 0.35) * fade);
        }

        const gap = (other: Stop | undefined, side: 'left' | 'right') =>
          other && { from: (side === 'left' ? floorAt(s.x - 1) : floorAt(s.x + BOX_W + 1)) - 80, to: s.floor };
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
        const reveal = climbing || shown >= 1 ? 1 : clamp((shown * view - (x2 - camera(x0))) / HALL_W);
        const fade = (climbing ? shown : 1) * 0.55;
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

      if (on) {
        const step = x / 14;
        const turn = way.length === 1 ? Math.round(Math.sin(k * Math.PI * 2)) : walking ? (climbing ? -1 : 1) : 0;
        hero(g, x, floorAt(x) - (walking ? Math.abs(Math.sin(step * Math.PI * 0.5)) * 3 : 0), {
          step: walking ? step + 400 : undefined,
          look: turn,
          hat: ctx.hat,
          squash: hump(seg(t, enter.to, enter.to + 0.15)) * 0.16,
          blink: t % 2.7 > 2.58,
        });
      }
      g.restore();
    },
  };
}
