// rm: the file folds itself into a paper plane, takes its name along and flies out of the window.
// Nobody throws it away. But it doesn't come back either.

import type { Gone } from '../linux/shell';
import { RoomView, artFor, doorway, label, nameOf, say, talk, type Ctx } from './box';
import { doorArt } from './rooms';
import { colours, elephant, plane, type Art } from './sprites';
import { INK, PX, Timeline, fill, hump, mix, seg, sheet, smooth, type Beat, type Point, type Scene, type Stage } from './stage';

const WINDOW_W = 18;
const WINDOW_H = 14;

/** An open window with the night behind it. */
function openWindow(): Art {
  const g = sheet(WINDOW_W + 8, WINDOW_H + 3);
  fill(g, 4, 0, WINDOW_W, WINDOW_H, INK.tan);
  fill(g, 5, 1, WINDOW_W - 2, WINDOW_H - 2, '#10182E');
  for (const [x, y] of [[8, 3], [13, 5], [18, 2], [10, 8], [17, 9]]) fill(g, x, y, 1, 1, '#FFFFFF');
  for (const x of [0, WINDOW_W + 5]) {
    fill(g, x, 0, 3, WINDOW_H, '#B98A5A');
    fill(g, x + 1, 1, 1, WINDOW_H - 2, '#7CC6D6');
  }
  fill(g, 3, WINDOW_H, WINDOW_W + 2, 1, '#B98A5A');
  return g.canvas;
}

interface Flyer {
  name: string;
  art: Art;
  folder: boolean;
  x: number;
  /** It was inside a folder, and comes out of its door. */
  hidden: boolean;
  start: Beat;
  fold: Beat;
  flight: Beat;
}

export function flyScene(ctx: Ctx, gone: Gone[]): Scene {
  const folder = gone[0].path.slice(0, gone[0].path.lastIndexOf('/')) || '/';
  const view = new RoomView(ctx, folder);
  const { room, ground } = view;
  const big = view.wide > 104;
  const here = gone.filter((o) => (o.path.slice(0, o.path.lastIndexOf('/')) || '/') === folder);
  const list = here.slice(0, big ? 6 : 4);
  const more = gone.length - list.length;
  const host = room.resident.art === elephant();

  const winX = Math.min(view.wide - WINDOW_W - 8, room.free[1] - WINDOW_W - 6);
  const goal: Point = { x: view.x(winX + 4 + WINDOW_W / 2), y: view.y(3 + WINDOW_H / 2) };
  const spots = view.spots(list.length, view.you + 7, big ? winX : room.free[1] - 4);

  const T = new Timeline();
  const outline = T.next(0.35);
  const names = T.next(0.3, 0.35);
  const bye = `bye-bye, ${list.length > 1 ? 'all of you' : nameOf(list[0].path)}`;
  const wave = host && ctx.first ? T.next(talk(bye), 0.05) : null;
  T.wait(0.15);
  const flyers: Flyer[] = [];
  const base = T.end;
  let turn = 0;
  const step = list.length > 2 ? 0.14 : 0.3;
  const send = (name: string, art: Art, isDoor: boolean, x: number, hidden: boolean) => {
    const from = base + turn++ * step;
    flyers.push({ name, art, folder: isDoor, x, hidden, start: T.place(from, 0.01), fold: T.place(from, 0.35), flight: T.place(from + 0.35, 1.7) });
  };
  list.forEach((o, i) => {
    o.inside.slice(0, 5).forEach((n) => send(n.name, artFor(n.name, n), false, spots[i], true));
    const isDoor = o.node.kind === 'dir';
    send(nameOf(o.path), isDoor ? doorArt() : artFor(nameOf(o.path), o.node), isDoor, spots[i], false);
  });
  T.wait(ctx.first ? 0.9 : 0.35);

  /** The way out: up from the floor, once around, and through the window. */
  const path = (f: Flyer, k: number): Point => {
    const from = { x: view.x(f.x), y: f.folder || f.hidden ? view.y(room.floor) - 26 : ground - 26 };
    const turnAt = 2 * Math.PI * smooth(seg(k, 0.18, 0.72));
    const r = 27;
    const e = smooth(Math.min(1, k * 1.05)) * 0.55 + k * 0.45;
    return {
      x: mix(from.x, goal.x, Math.min(1, e)) + Math.sin(turnAt) * r * 1.3,
      y: mix(from.y, goal.y, Math.min(1, e)) - (1 - Math.cos(turnAt)) * r * 0.75 - hump(k) * 8,
    };
  };

  return {
    cols: ctx.cols,
    rows: 10,
    end: T.end,
    enter: view.enter,
    exit: view.enter.land,
    hat: ctx.hat,
    label: `${list.map((o) => nameOf(o.path)).join(' and ')} ${list.length > 1 ? 'fold themselves into paper planes and fly' : 'folds itself into a paper plane and flies'} out of the window. ${list.length > 1 ? "They won't" : "It won't"} come back.`,
    draw(stage: Stage, t: number, now: number): void {
      const { g } = stage;
      const shown = outline.at(t);
      const left = (f: Flyer) => t >= f.fold.to;
      view.draw(stage, now, shown, {
        glow: t > 0.3 ? { x: big ? mix(spots[0], winX, 0.6) : view.wide * 0.62, y: 17, r: big ? 46 : 34 } : null,
        behind: (c) => {
          c.drawImage(openWindow(), winX, 3);
          for (const f of flyers) if (f.folder && !left(f)) {
            const open = flyers.some((o) => o.hidden && o.x === f.x && t >= o.start.from);
            c.globalAlpha = 1 - f.fold.at(t);
            c.drawImage(open ? doorArt(11, 13, true) : f.art, Math.round(f.x - 5.5), room.floor - 13);
            c.globalAlpha = 1;
          }
        },
      });
      if (shown < 1) return;
      if (!view.lit) for (const f of flyers) if (f.folder && !left(f)) doorway(stage, view, f.x);

      for (const f of flyers) {
        const x = view.x(f.x);
        const k = f.fold.at(t);
        const w = f.art.width * PX;
        const h = f.art.height * PX;
        if (!f.folder && !f.hidden && k < 1) {
          // Corner to corner, until there's nothing left to fold.
          g.imageSmoothingEnabled = false;
          const thin = 1 - smooth(k) * 0.75;
          g.drawImage(f.art, x - (w * thin) / 2, ground - h * (1 - smooth(k) * 0.55) - hump(k) * 16, w * thin, h * (1 - smooth(k) * 0.55));
        }
        // An empty spot stays behind for a moment.
        const trace = seg(t, f.fold.to, f.fold.to + 0.3) * (1 - seg(t, f.flight.to - 0.4, f.flight.to + 0.3));
        if (trace > 0 && !f.hidden) {
          const y = f.folder ? view.y(room.floor) : ground;
          for (let i = 0; i <= 4; i++) {
            stage.rect(x - w / 2 + (i * (w - 3)) / 4, y - h, 3, 3, INK.line, 0.6 * trace);
            stage.rect(x - w / 2, y - h + (i * (h - 3)) / 4, 3, 3, INK.line, 0.6 * trace);
            stage.rect(x + w / 2 - 3, y - h + (i * (h - 3)) / 4, 3, 3, INK.line, 0.6 * trace);
          }
        }
      }

      view.clipped(stage, () => {
        for (const f of flyers) {
          const k = f.flight.at(t);
          if (k <= 0) continue;
          const at = path(f, k);
          const next = path(f, Math.min(1, k + 0.015));
          const past = path(f, Math.max(0, k - 0.015));
          const [light, dark] = f.folder ? [INK.tan, '#8A5B3D'] : colours(f.art);
          const art = plane(light, dark);
          const out = seg(k, 0.86, 1);
          const size = (list.length > 2 ? 0.8 : 1) - out * 0.6;
          // Its name streams along behind it.
          const letters = [...f.name].slice(0, 22);
          const length = f.flight.to - f.flight.from;
          letters.forEach((c, i) => {
            const j = (t - f.flight.from - 0.13 - (letters.length - 1 - i) * 0.05) / length;
            if (j <= 0 || j >= 0.93 || f.hidden) return;
            const p = path(f, j);
            stage.text(c, p.x - 5, p.y - 10, { color: f.folder ? INK.folder : INK.cream, alpha: Math.min(1, (0.93 - j) * 8) });
          });
          if (k < 1) {
            g.save();
            g.translate(at.x, at.y);
            g.rotate(Math.atan2(next.y - past.y, next.x - past.x));
            stage.image(art, (-art.width * PX * size) / 2, (-art.height * PX * size) / 2, PX * size, 1 - seg(out, 0.8, 1));
            g.restore();
          } else {
            // Far away over the street, and getting smaller.
            const i = flyers.indexOf(f);
            const age = Math.min(1, (t - f.flight.to) / 0.8);
            stage.rect(Math.round(goal.x + mix(0, 22 - (i % 3) * 9, age)), Math.round(goal.y - mix(0, 12 + (i % 2) * 8, age) + (i % 4) * 4), 4, 2, light, 1 - age * 0.45);
          }
        }
      });

      const flying = flyers.find((f) => f.flight.at(t) > 0 && f.flight.at(t) < 1);
      const eyes = flying ? Math.sign(path(flying, flying.flight.at(t)).x - view.enter.land.x) : 1;
      view.hero(stage, t, now, { look: eyes, up: hump(seg(t, flyers[flyers.length - 1].flight.to - 0.3, flyers[flyers.length - 1].flight.to)) * 9 });

      for (const [i, f] of flyers.filter((o) => !o.hidden).entries()) {
        if (f.flight.at(t) > 0) continue;
        label(stage, f.name, view.x(f.x), list.length > 2 ? 60 - (i % 3) * 20 : 60, names.at(t), f.folder, list.length > 2 ? 14 : 22);
      }
      if (more > 0 && names.at(t) >= 1) stage.text(`+${more} more`, view.x(view.wide) - 90, 170, { color: INK.dim, solid: true });
      if (wave && t > wave.from && t < flyers[0].flight.from + 0.6) say(stage, bye, view.x(room.perch[0] + 9), view.y(room.perch[1]) - 24, wave.at(t), INK.lamp);
      const first = flyers[0].flight;
      if (ctx.first && t > first.from + 0.55 && t < first.to - 0.3) {
        const p = path(flyers[0], first.at(t));
        say(stage, 'wheee!', p.x, Math.max(24, p.y - 44), seg(t, first.from + 0.55, first.from + 0.8), INK.lamp);
      }
    },
  };
}
