// The whole street at once: which rooms have their light on, and where you are.

import type { Ctx } from './box';
import { hero } from './sprites';
import { CELL_W, Stage, hump, seg, smooth, type Scene } from './stage';
import { Town } from './town';

const ROWS = 14;

export function mapScene(ctx: Ctx): Scene {
  const town = new Town(ctx);
  const frame = { width: ctx.cols * CELL_W, height: ROWS * 20 };
  const cam = town.wide(frame, 74);
  const stand = town.footing(ctx.cwd);
  return {
    cols: ctx.cols,
    rows: ROWS,
    end: 0.9,
    label: 'A map of the street. Houses you have looked inside are lit, the others are dark outlines.',
    hat: ctx.hat,
    draw(stage: Stage, t: number, now: number): void {
      const k = smooth(seg(t, 0, 0.5));
      stage.g.globalAlpha = 1;
      town.draw(stage, cam, { t: now, others: 1, stars: k });
      town.tree(stage, cam, { names: k, home: smooth(seg(t, 0.15, 0.6)), root: smooth(seg(t, 0.3, 0.8)) });
      const [x, y] = town.toStage(stage, cam, stand.x, stand.y);
      hero(stage.g, x, y - hump(seg(t, 0.5, 0.8)) * 10, { px: Math.max(1.3, cam.s * 1.15), hat: ctx.hat });
    },
  };
}
