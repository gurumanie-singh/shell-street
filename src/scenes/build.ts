// mkdir: the builder draws a door on the wall, hammers it together and hangs up its name.
// You stay where you are, because making a folder doesn't take you there.

import { RoomView, doorway, label, nameOf, say, talk, type Ctx } from './box';
import { doorArt } from './rooms';
import { beaver, hammer } from './sprites';
import { INK, PX, Timeline, hump, mix, seg, smooth, type Scene, type Stage } from './stage';

const DOOR_W = 11;
const DOOR_H = 13;
const HITS = 3;

export function buildScene(ctx: Ctx, made: string[]): Scene {
  const folder = made[0].slice(0, made[0].lastIndexOf('/')) || '/';
  const view = new RoomView(ctx, folder);
  const { room, ground } = view;
  // Folders made inside each other (-p) are one door here, with the whole way on its sign.
  const base = folder === '/' ? '/' : `${folder}/`;
  const signs: string[] = [];
  for (const path of made) {
    const name = path.startsWith(base) ? path.slice(base.length) : nameOf(path);
    const last = signs.length - 1;
    if (last >= 0 && name.startsWith(`${signs[last]}/`)) signs[last] = name;
    else if (path.startsWith(base) && !signs.some((s) => name.startsWith(`${s}/`))) signs.push(name);
  }
  const doors = signs.slice(0, view.wide > 104 ? 4 : 2);
  const more = signs.length - doors.length;
  const from = view.you + 8;
  const spots = view.spots(doors.length, from, room.free[1] - 10);
  const builder = room.resident.art === beaver(false);
  const art = beaver(true);

  const T = new Timeline();
  const outline = T.next(0.35);
  const stroll = T.place(0.3, 0.85);
  const jobs = doors.map((name, i) => {
    const quick = i ? 0.6 : 1;
    const go = T.next(i ? 0.35 : 0.05);
    const plan = T.next(0.45 * quick);
    const hits = Array.from({ length: HITS }, () => T.next(0.27 * quick));
    const sign = T.next(0.22 * quick);
    const type = T.next(Math.min(0.5, [...name].length / 30));
    return { name, x: spots[i], go, plan, hits, sign, type };
  });
  const words = doors.length > 1 ? 'all yours!' : 'good as new. well, it is new';
  const end = T.next(ctx.first ? talk(words) : 0.3, 0.05);
  T.wait(ctx.first ? 0.8 : 0.35);
  const side = 13;

  return {
    cols: ctx.cols,
    rows: 10,
    end: T.end,
    enter: view.enter,
    exit: view.enter.land,
    hat: ctx.hat,
    label: `A beaver in a hard hat builds ${doors.length > 1 ? 'new doors' : 'a new door'} in ${nameOf(folder)}, with ${doors.map((d) => `"${d}"`).join(' and ')} on the sign.`,
    draw(stage: Stage, t: number, now: number): void {
      const shown = outline.at(t);
      // Where the builder is: walks in, then along the wall from door to door.
      const entrance = stroll.at(t);
      let bx = mix(builder ? spots[0] + side + 14 : view.wide + 8, spots[0] + side, smooth(entrance));
      jobs.forEach((j, i) => i && (bx = mix(bx, j.x + side, smooth(j.go.at(t)))));
      const job = jobs.find((j) => t < j.type.to) ?? jobs[jobs.length - 1];
      const moving = (entrance > 0 && entrance < 1) || (job !== jobs[0] && job.go.at(t) > 0 && job.go.at(t) < 1);

      view.draw(stage, now, shown, {
        home: !builder,
        glow: entrance > 0 ? { x: bx - 6, y: 20, r: 24 } : null,
        behind: (c) => {
          for (const j of jobs) {
            const built = j.hits.filter((h) => t >= h.from + 0.08).length / HITS;
            if (built <= 0) continue;
            const door = doorArt(DOOR_W, DOOR_H);
            const h = Math.round(DOOR_H * built);
            c.drawImage(door, 0, DOOR_H - h, DOOR_W, h, Math.round(j.x - DOOR_W / 2), room.floor - h, DOOR_W, h);
          }
        },
      });

      // The plan, in blueprint blue, until there's a door in front of it.
      for (const j of jobs) {
        const k = j.plan.at(t);
        const built = j.hits.filter((h) => t >= h.from + 0.08).length / HITS;
        if (built >= 1 && !view.lit) doorway(stage, view, j.x);
        if (k <= 0 || built >= 1) continue;
        const [x0, y0] = [view.x(Math.round(j.x - DOOR_W / 2)), view.y(room.floor - DOOR_H)];
        const [w, h] = [DOOR_W * PX, DOOR_H * PX];
        const steps = Math.floor((w + 2 * h) / 10);
        for (let i = 0; i < steps * k; i++) {
          const d = i * 10;
          const at = d < h ? [x0, y0 + h - d - 6] : d < h + w ? [x0 + d - h, y0] : [x0 + w - 3, y0 + d - h - w];
          const flat = d >= h && d < h + w;
          stage.rect(at[0], at[1], flat ? 6 : 3, flat ? 3 : 6, '#9DBDFF');
        }
      }

      view.clipped(stage, () => {
        const done = end.at(t);
        const hit = job.hits.find((h) => t >= h.from && t < h.to);
        const k = hit ? hit.at(t) : -1;
        const step = moving ? Math.abs(Math.sin(t * 14)) * 5 : 0;
        const joy = hump(seg(t, end.from, end.from + 0.3)) * 12;
        const [px, py] = [view.x(bx) - (art.width * PX) / 2, ground - art.height * PX - step - joy];
        if (entrance > 0) stage.image(art, px + (k >= 0 && k < 0.35 ? -4 : 0), py);
        // The hammer swings up and comes down on the door.
        if (!moving && t > stroll.to && done < 1 && t < job.sign.from) {
          const down = k >= 0 && k < 0.45;
          stage.image(hammer(down), px - (down ? 30 : 20), py + (down ? 36 : 6));
          if (down) {
            for (let i = 0; i < 4; i++) {
              const a = i * 1.7 + job.hits.indexOf(hit!);
              stage.text('*', px - 32 + Math.cos(a) * (8 + k * 60), py + 34 - Math.sin(a) * (6 + k * 50), { color: INK.lamp, alpha: 1 - k * 2 });
            }
          }
        } else if (entrance > 0) stage.image(hammer(false), px - 20, py + 6 + step);
      });

      view.hero(stage, t, now, { up: hump(seg(t, end.from + 0.1, end.from + 0.4)) * 10, look: t < stroll.from ? 0 : 1 });

      for (const j of jobs) {
        const k = j.sign.at(t);
        if (k <= 0) continue;
        label(stage, j.name, view.x(j.x), 60, j.type.at(t), true);
      }
      if (more > 0 && end.at(t) >= 1) stage.text(`+${more} more`, view.x(view.wide) - 90, 30, { color: INK.dim, solid: true });
      if (ctx.first && end.at(t) > 0) say(stage, words, view.x(bx), 32, end.at(t), INK.lamp);
    },
  };
}
