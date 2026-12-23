// cd: you walk from one folder to the next.

import { nameOf, type Ctx } from './box';
import { Corridor, route } from './corridor';
import { hero } from './sprites';
import { Timeline, hump, mix, seg, type Scene, type Stage } from './stage';

export function walkScene(ctx: Ctx, from: string, to: string): Scene {
  const hall = new Corridor(ctx, route(from, to));
  const { climbing, start, finish } = hall;
  const still = hall.way.length === 1;
  const x0 = still ? start.x + 120 : climbing ? start.x + 175 : start.x + 75;
  const x1 = still ? x0 : climbing ? finish.x + 110 : finish.x + 150;

  const T = new Timeline();
  const outline = T.next(0.45);
  const enter = { from: 0.25, to: 0.7, land: { x: x0 - hall.camera(x0), y: hall.floorAt(x0) } };
  T.end = 0.8;
  const walk = still ? T.next(0.7) : T.next(Math.abs(x1 - x0) / (hall.way.length > 2 ? 330 : 235), 0.05);
  T.wait(still ? 0.1 : 0.45);
  const seenAt = hall.sights(x0, x1, walk);

  return {
    cols: ctx.cols,
    rows: hall.rows,
    end: T.end,
    enter,
    exit: { x: x1 - hall.camera(x1), y: hall.floorAt(x1) },
    hat: ctx.hat,
    label: still
      ? `You are still in ${nameOf(to)}.`
      : `The cursor walks ${climbing ? 'back up' : 'through a door'} from ${nameOf(from)} into ${nameOf(to)}.`,
    draw(stage: Stage, t: number, now: number): void {
      const { g } = stage;
      const k = walk.at(t);
      const x = mix(x0, x1, k);
      const walking = k > 0 && k < 1 && !still;
      const on = t >= enter.to;

      g.save();
      g.translate(-hall.camera(x), 0);
      hall.draw(stage, { t, now, shown: outline.at(t), x, on, seenAt });
      if (on) {
        const step = x / 14;
        const turn = still ? Math.round(Math.sin(k * Math.PI * 2)) : walking ? (climbing ? -1 : 1) : 0;
        hero(g, x, hall.floorAt(x) - (walking ? Math.abs(Math.sin(step * Math.PI * 0.5)) * 3 : 0), {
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
