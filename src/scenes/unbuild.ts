// rmdir: the builder knocks, whoever lived there leaves with a suitcase, and the door comes off the wall.
// That only works because the folder was empty.

import type { Gone } from '../linux/shell';
import { RoomView, doorway, label, nameOf, say, talk, type Ctx } from './box';
import { doorArt, roomFor } from './rooms';
import { beaver, hammer, suitcase } from './sprites';
import { INK, PX, Timeline, hump, mix, seg, smooth, type Scene, type Stage } from './stage';

export function unbuildScene(ctx: Ctx, gone: Gone[]): Scene {
  // With -p the folders go one after another, from the inside out. The last one is the one you'd see from here.
  const path = gone[gone.length - 1].path;
  const folder = path.slice(0, path.lastIndexOf('/')) || '/';
  const view = new RoomView(ctx, folder);
  const { room, ground } = view;
  const list = gone.filter((o) => (o.path.slice(0, o.path.lastIndexOf('/')) || '/') === folder).slice(0, view.wide > 104 ? 3 : 2);
  const spots = view.spots(list.length, view.you + 10, room.free[1] - 16);
  const builder = room.resident.art === beaver(false);
  const side = 13;

  const T = new Timeline();
  const outline = T.next(0.35);
  const names = T.next(0.25, 0.05);
  const stroll = T.place(0.3, 0.9);
  const jobs = list.map((o, i) => {
    const quick = i ? 0.7 : 1;
    const go = T.next(i ? 0.4 : 0.05);
    const knock = T.next(0.45 * quick);
    const open = T.next(0.2);
    const leave = T.next(1.1 * quick, 0.1);
    const sign = T.next(0.4 * quick);
    const lift = T.next(0.4 * quick);
    const mover = roomFor(o.path, 60, 33, 'none').resident;
    return { name: nameOf(o.path), x: spots[i], go, knock, open, leave, sign, lift, mover };
  });
  const carry = T.next(0.75, 0.05);
  const words = 'not a scratch on the wall';
  const end = ctx.first ? T.next(talk(words), 0.05) : null;
  T.wait(ctx.first ? 0.8 : 0.3);
  const knocked = 'knock knock';

  return {
    cols: ctx.cols,
    rows: 10,
    end: T.end,
    enter: view.enter,
    exit: view.enter.land,
    hat: ctx.hat,
    label: `The beaver knocks on the door of ${jobs.map((j) => j.name).join(' and ')}. Whoever lived there leaves with a suitcase, and the beaver takes the door off the wall.`,
    draw(stage: Stage, t: number, now: number): void {
      const { g } = stage;
      const shown = outline.at(t);
      const entrance = stroll.at(t);
      let bx = mix(builder ? jobs[0].x + side + 12 : view.wide + 8, jobs[0].x + side, smooth(entrance));
      jobs.forEach((j, i) => i && (bx = mix(bx, j.x + side, smooth(j.go.at(t)))));
      const away = smooth(carry.at(t));
      const last = jobs[jobs.length - 1];
      bx = mix(bx, ctx.first ? Math.min(last.x + side + 12, view.wide - 8) : last.x + side + 8, away);
      const job = jobs.find((j) => t < j.lift.to) ?? last;
      const moving = (entrance > 0 && entrance < 1) || (away > 0 && away < 1) || (job.go.at(t) > 0 && job.go.at(t) < 1 && job !== jobs[0]);

      view.draw(stage, now, shown, {
        home: !builder,
        glow: entrance > 0 ? { x: bx - 7, y: 20, r: 25 } : null,
        behind: (c) => {
          for (const j of jobs) {
            const off = j.lift.at(t);
            if (off >= 1) continue;
            if (off > 0) continue;
            c.drawImage(doorArt(11, 13, j.open.at(t) > 0.5), Math.round(j.x - 5.5), room.floor - 13);
          }
        },
      });
      if (!view.lit && shown >= 1) for (const j of jobs) if (j.lift.at(t) <= 0) doorway(stage, view, j.x);

      for (const j of jobs) {
        // A lighter patch stays behind where the door used to be.
        const off = j.lift.at(t);
        if (off > 0 && view.lit) stage.rect(view.x(Math.round(j.x - 5.5)), view.y(room.floor - 13), 55, 65, '#FFFFFF', 0.09);
        // The tenant steps out, looks around and leaves over your head.
        const out = j.leave.at(t);
        if (j.open.at(t) > 0.5 && out < 1) {
          const art = j.mover.art;
          const k = smooth(seg(out, 0.15, 1));
          const sx = mix(view.x(j.x), -60, k);
          const sy = ground - hump(Math.min(1, k * 1.6) * 0.5) * 60 - Math.abs(Math.sin(out * 16)) * 7;
          const peek = smooth(seg(t, j.open.from, j.leave.from));
          view.clipped(stage, () => {
            g.save();
            if (out <= 0.15) {
              g.beginPath();
              g.rect(view.x(j.x - 5.5) + 5, view.y(room.floor - 13), 45, 200);
              g.clip();
            }
            const s = out <= 0.15 ? PX * mix(0.5, 0.85, peek) : PX * mix(0.85, 1, seg(out, 0.15, 0.3));
            const y = mix(view.y(room.floor), sy, seg(out, 0, 0.2));
            stage.image(art, sx - (art.width * s) / 2, y - art.height * s, s);
            g.restore();
            if (out > 0.15) stage.image(suitcase(), sx - (art.width * PX) / 2 - 26, sy - 22, 4);
          });
        }
      }

      view.clipped(stage, () => {
        if (entrance <= 0) return;
        const art = beaver(true);
        const step = moving ? Math.abs(Math.sin(t * 14)) * 5 : 0;
        const [px, py] = [view.x(bx) - (art.width * PX) / 2, ground - art.height * PX - step];
        const tap = job.knock.at(t);
        const knocking = tap > 0 && tap < 1 && Math.floor(tap * 6) % 2 === 0;
        stage.image(art, px - (knocking ? 4 : 0), py);
        const off = job.lift.at(t);
        if (off > 0 || away > 0) {
          // The door goes over his head and out with him.
          const door = doorArt();
          const up = smooth(off);
          const x = mix(view.x(job.x - 5.5), px + 6, away > 0 ? 1 : up * 0.6);
          const y = mix(view.y(room.floor - 13), py - 62, up);
          stage.image(door, x, y, PX);
        } else if (job.sign.at(t) > 0) stage.image(hammer(job.sign.at(t) < 0.5), px - (job.sign.at(t) < 0.5 ? 30 : 20), py + (job.sign.at(t) < 0.5 ? 0 : 6));
      });

      view.hero(stage, t, now, { look: jobs.some((j) => j.leave.at(t) > 0.55 && j.leave.at(t) < 1) ? -1 : 1 });

      for (const j of jobs) {
        const k = names.at(t);
        const letters = [...j.name];
        const x0 = Math.max(4, view.x(j.x) - letters.length * 5);
        if (j.sign.at(t) <= 0) label(stage, j.name, view.x(j.x), 60, k, true);
        else {
          letters.forEach((c, i) => {
            const f = seg(j.sign.at(t), (i / letters.length) * 0.3, (i / letters.length) * 0.3 + 0.7);
            if (f < 1) stage.text(c, x0 + i * 10 + (((i * 37) % 11) - 5) * f * 3, 60 + f * f * 90, { color: INK.folder, alpha: 1 - seg(f, 0.6, 1) });
          });
        }
      }
      if (job.knock.at(t) > 0 && t < job.open.to) say(stage, knocked, view.x(bx) + 40, ground - 96, job.knock.at(t), INK.lamp);
      if (end && t > end.from) say(stage, words, view.x(bx), 26, end.at(t), INK.lamp);
    },
  };
}
