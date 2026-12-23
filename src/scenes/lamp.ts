// The last light on the street. It climbs the tower window by window, and then it shines over everybody's roof.

import type { Ctx } from './box';
import { hero } from './sprites';
import { CELL_W, INK, PX, Timeline, hump, mix, seg, smooth, swing, type Scene, type Stage } from './stage';
import { EVERYONE, LANTERN, LIGHTHOUSE, Town, type Camera } from './town';

const ROWS = 15;

export function lampScene(ctx: Ctx): Scene {
  const dark = new Town({ ...ctx, lamp: false });
  const bright = new Town({ ...ctx, lamp: true });
  const frame = { width: ctx.cols * CELL_W, height: ROWS * 20 };
  const big = frame.width > 600;
  const near: Camera = { s: 2.1, cx: LIGHTHOUSE.x + (big ? 0 : 34), cy: 0 };
  near.cy = (frame.height / 2 - (frame.height - 30)) / near.s;
  const wide = dark.wide(frame, 34);

  const T = new Timeline();
  const start = T.next(0.4);
  const climb = T.next(2.1, 0.2);
  const spark = T.next(0.5, 0.25);
  const zoom = T.next(1.7, 0.7);
  T.wait(2.2);

  const camAt = (t: number): Camera => {
    const k = swing(zoom.at(t));
    if (k <= 0) return near;
    const s = Math.exp(mix(Math.log(near.s), Math.log(wide.s), k));
    const p = (near.s - s) / (near.s - wide.s);
    return { s, cx: mix(near.cx, wide.cx, p), cy: mix(near.cy, wide.cy, p) };
  };

  return {
    cols: ctx.cols,
    rows: ROWS,
    end: T.end,
    hat: ctx.hat,
    label: 'A small light climbs up inside the lighthouse, past one window after another. At the top it turns into a big, warm beam that sweeps over the whole street.',
    draw(stage: Stage, t: number, now: number): void {
      const { g } = stage;
      const cam = camAt(t);
      const at = (x: number, y: number) => dark.toStage(stage, cam, x, y);
      const on = spark.at(t) > 0.35;
      const k = smooth(start.at(t));
      const others = mix(0.45, 1, seg(t, spark.to, zoom.to));
      (on ? bright : dark).draw(stage, cam, { t: on ? now - spark.from : now, only: LIGHTHOUSE, others: others * k, stars: k });

      // The keeper pulls the lamp up on a rope.
      const up = climb.at(t);
      if (!on && up > 0) {
        const y = mix(-22, LANTERN.y, smooth(up));
        const [x, ly] = at(LANTERN.x, y);
        const [, top] = at(LANTERN.x, LANTERN.y);
        stage.path([[x, top], [x, ly]], 0.7, INK.tan, 2);
        g.fillStyle = INK.lamp;
        for (const r of [12, 24, 38]) {
          g.globalAlpha = 0.13;
          g.beginPath();
          g.arc(x, ly, r + Math.sin(now * 9) * 1.5, 0, 7);
          g.fill();
        }
        g.globalAlpha = 1;
        const u = 4;
        stage.rect(x - 2 * u, ly - 2 * u, 4 * u, 4 * u, INK.lamp);
        stage.rect(x - u, ly - u, 2 * u, 2 * u, INK.glow);
      }

      // A flash when it catches.
      const flash = spark.at(t);
      if (flash > 0.3 && flash < 1) stage.rect(0, 0, stage.width, stage.height, INK.glow, 0.55 * (1 - flash));

      const [x, y] = at(LIGHTHOUSE.x + (big ? -46 : 8), 0);
      const size = Math.max(1.3, cam.s * 1.15);
      hero(g, x, y - hump(seg(t, spark.from + 0.2, spark.to + 0.15)) * 16 * (cam.s / near.s), { px: Math.min(PX, size), hat: ctx.hat, look: 1, blink: now % 3 > 2.88 });

      // Little lights answer from every house.
      const cheer = seg(t, zoom.from + 0.6, zoom.to);
      if (cheer > 0) {
        EVERYONE.forEach((h, n) => {
          for (let i = 0; i < 6; i++) {
            const age = ((now * 0.45 + i / 6 + n * 0.13) % 1);
            const [hx, hy] = at(h.x + h.w * (0.15 + (((i * 37 + n * 11) % 17) / 17) * 0.7), h.top + 8);
            stage.rect(Math.round(hx + Math.sin(now * 2 + i + n) * 4), Math.round(hy - age * 26), 3, 3, i % 3 ? INK.lamp : INK.glow, cheer * Math.min(1, (1 - age) * 2, age * 5) * 0.9);
          }
        });
      }
    },
  };
}
