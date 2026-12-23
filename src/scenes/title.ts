// The opening: a dark street, a sleeping cursor, and the name of the place coming on like a sign.

import type { Ctx } from './box';
import { hero } from './sprites';
import { CELL_W, INK, Stage, clamp, hump, seg, smooth, type Scene } from './stage';
import { Town } from './town';

const LETTERS: Record<string, string[]> = {
  s: ['.####', '##...', '##...', '.###.', '...##', '...##', '####.'],
  h: ['##...', '##...', '##.#.', '###.#', '##..#', '##..#', '##..#'],
  e: ['.....', '.....', '.###.', '##..#', '#####', '##...', '.####'],
  l: ['##.', '##.', '##.', '##.', '##.', '##.', '.##'],
  t: ['.##..', '.##..', '#####', '.##..', '.##..', '.##..', '..###'],
  r: ['.....', '.....', '##.##', '###..', '##...', '##...', '##...'],
};

interface Lamp {
  x: number;
  y: number;
  letter: number;
}

function sign(text: string): { dots: Lamp[]; w: number } {
  const dots: Lamp[] = [];
  let x = 0;
  let n = 0;
  for (const c of text) {
    if (c === ' ') {
      x += 3;
      continue;
    }
    const rows = LETTERS[c];
    rows.forEach((row, y) => [...row].forEach((d, i) => d === '#' && dots.push({ x: x + i, y, letter: n })));
    x += rows[0].length + 1;
    n++;
  }
  return { dots, w: x - 1 };
}

export function titleScene(ctx: Ctx, rows: number, back = false): Scene {
  const town = new Town(ctx);
  const frame = { width: ctx.cols * CELL_W, height: rows * 20 };
  const narrow = ctx.cols < 60;
  const lines = narrow ? ['shell', 'street'] : ['shell street'];
  const signs = lines.map(sign);
  const widest = Math.max(...signs.map((s) => s.w));
  const px = Math.min(10, Math.floor((frame.width - 40) / widest));
  const signH = lines.length * 9 * px;
  const cam = town.wide(frame, signH + 30);
  const [, ground] = town.toStage(frame, cam, 0, 0);
  const y0 = Math.max(12, Math.min(50, (ground - 116 * cam.s - signH) / 2));
  const count = 11;
  const stand = town.footing(ctx.cwd);
  const start = back ? stand : { x: 150, y: 0 };

  return {
    cols: ctx.cols,
    rows,
    end: 3.4,
    label: 'Shell Street. A row of dark houses at night, and a sleeping cursor.',
    draw(stage: Stage, t: number, now: number): void {
      const street = smooth(seg(t, 0.1, 1.2));
      const { g } = stage;
      g.save();
      g.beginPath();
      g.rect(0, 0, Math.ceil((frame.width * street) / CELL_W) * CELL_W, frame.height);
      g.clip();
      town.draw(stage, cam, { t: now, others: 1, stars: street });
      g.restore();

      let n = 0;
      signs.forEach((s, li) => {
        const x0 = Math.round((frame.width - s.w * px) / 2);
        const top = y0 + li * 9 * px;
        const letters = Math.max(...s.dots.map((d) => d.letter)) + 1;
        for (const d of s.dots) {
          const on = 0.9 + (n + d.letter) * 0.12;
          // Each letter flickers once before it settles, like an old shop sign.
          const flicker = t < on ? 0 : t < on + 0.07 ? 0.8 : t < on + 0.14 ? 0.15 : 1;
          const warm = 1 - 0.05 * (0.5 + 0.5 * Math.sin(now * 1.3 + d.letter)) * seg(t, 2.6, 3.4);
          stage.block(x0 + d.x * px, top + d.y * px, px, px, INK.line, 0.13 * street);
          if (flicker > 0) stage.block(x0 + d.x * px, top + d.y * px, px, px, d.y < 2 ? INK.glow : INK.cream, clamp(flicker * warm));
        }
        n += letters;
      });

      const up = 1.0 + count * 0.12 + 0.2;
      const wake = back ? 1 : smooth(seg(t, up, up + 0.35));
      const [x, y] = town.toStage(stage, cam, start.x, start.y);
      const size = Math.max(back ? 1.4 : 2.1, cam.s * (back ? 1.2 : 2.1));
      if (t > 0.6 && (wake > 0 || t % 1.06 < 0.6)) {
        hero(g, x, y - hump(seg(t, up + 0.35, up + 0.65)) * 14, {
          px: size,
          awake: back ? 1 : wake,
          hat: ctx.hat,
          look: t > up + 0.8 && t < up + 1.4 ? 1 : 0,
          blink: now % 3.3 > 3.18,
        });
      }
    },
  };
}
