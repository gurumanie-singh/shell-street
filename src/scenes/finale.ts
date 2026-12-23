// The end of the first house: Alex comes out, and gets his blueprint back.

import type { Ctx } from './box';
import { beaver, hero, paper } from './sprites';
import { CELL_W, INK, PX, Timeline, hop, hump, seg, smooth, type Scene, type Stage } from './stage';
import { HOUSES, Town, type Camera } from './town';

const ROWS = 12;

export function finaleScene(ctx: Ctx): Scene {
  const town = new Town(ctx);
  const width = ctx.cols * CELL_W;
  const height = ROWS * 20;
  const alex = HOUSES.find((h) => h.name === 'alex')!;
  const wide = width > 600;
  const s = wide ? 2 : 1.7;
  const cam: Camera = { s, cx: alex.x + (wide ? -10 : 20), cy: (height / 2 - (height - 30)) / s };
  const at = (x: number, y: number) => town.toStage({ width, height }, cam, x, y);
  const [doorX, ground] = at(alex.x + alex.door, 0);
  const you = doorX - 118;
  const him = doorX - 44;

  const T = new Timeline();
  const fade = T.next(0.35);
  const outside = T.next(0.55, 0.1);
  const pass = T.next(0.55, 0.25);
  const cheer = T.next(0.5, 0.05);
  const again = T.next(0.45, 0.05);
  T.wait(1.1);

  return {
    cols: ctx.cols,
    rows: ROWS,
    end: T.end,
    exit: { x: you, y: ground },
    hat: ctx.hat,
    label: 'Alex, a beaver, comes out of his front door and you hand him his blueprint. You both jump for joy, and fireflies rise over the street.',
    draw(stage: Stage, t: number, now: number): void {
      const { g } = stage;
      const k = smooth(fade.at(t));
      town.draw(stage, cam, { t: now, others: k, only: alex, stars: k });

      const dw = 16 * s;
      const dh = 24 * s;
      const lx = doorX + 13 * s;
      g.globalAlpha = 0.1 * k;
      g.fillStyle = INK.lamp;
      for (const r of [40, 70, 104]) {
        g.beginPath();
        g.arc(lx + 8, ground - dh + 12, r, 0, 7);
        g.fill();
      }
      g.globalAlpha = 1;
      stage.rect(doorX - dw / 2, ground - dh, dw, dh, INK.lamp, 0.85 * k);
      stage.rect(lx, ground - dh, 16, 22, INK.lamp, k);
      stage.rect(lx + 4, ground - dh + 5, 8, 11, INK.glow, k);

      const joy = (phase: number) => hump(cheer.at(t)) * 20 + hump(seg(t, again.from + phase, again.to + phase)) * 13;
      hero(g, you, ground - joy(0), { hat: ctx.hat, look: 1, blink: now % 3 > 2.88, squash: hump(seg(t, cheer.to, cheer.to + 0.12)) * 0.12 });

      const out = smooth(outside.at(t));
      if (out > 0) {
        const b = beaver(true);
        const x = doorX + (him - doorX) * out;
        const steps = out > 0 && out < 1 ? Math.abs(Math.sin(t * 16)) * 5 : 0;
        stage.image(b, x - 25, ground - b.height * PX - steps - joy(0.08));
      }

      const given = pass.at(t);
      const sheet = paper.blueprint();
      const p = hop({ x: you + 24, y: ground - 20 }, { x: (you + him) / 2 + 8, y: ground - joy(0.04) }, smooth(given), 52);
      if (t > fade.to) stage.image(sheet, p.x - 14, p.y - sheet.height * 4, 4);

      // Fireflies, a few more every moment.
      const swarm = seg(t, pass.to, T.end - 0.2);
      for (let i = 0; i < 26; i++) {
        const born = i / 26;
        if (swarm <= born) continue;
        const age = now - (pass.to + born * (T.end - 0.2 - pass.to));
        const x = ((i * 137) % 97) / 97;
        const rise = (age * 0.11 + ((i * 53) % 31) / 200) % 1;
        stage.rect(
          Math.round(width * (0.05 + x * 0.9) + Math.sin(now * 1.3 + i) * 12),
          Math.round(ground - 26 - rise * (height - 70) + Math.cos(now * 1.7 + i * 2) * 6),
          4,
          4,
          i % 4 ? INK.lamp : INK.glow,
          (0.45 + 0.55 * Math.sin(now * 3 + i * 1.7) ** 2) * Math.min(1, age * 4, rise * 8, (1 - rise) * 5),
        );
      }
    },
  };
}
