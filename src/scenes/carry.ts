// mv: ants carry the file to another folder, or bring it a new name. To Linux, those are the same job.

import type { Copied } from '../linux/shell';
import { RoomView, artFor, doorway, label, nameOf, say, talk, type Ctx } from './box';
import { BOX_W, Corridor, route } from './corridor';
import { doorArt } from './rooms';
import { ant, flip, hero, type Art } from './sprites';
import { INK, PX, Timeline, hump, mix, seg, smooth, type Scene, type Stage } from './stage';

const parentOf = (path: string): string => path.slice(0, path.lastIndexOf('/')) || '/';
const ANT_W = 16 * PX;
const ANT_H = 9 * PX;
/** The back of an ant, measured from its feet. */
const BACK = 5 * PX;

const artOf = (name: string, m: Copied): Art => (m.node.kind === 'dir' ? doorArt() : artFor(name, m.node));

export function moveScene(ctx: Ctx, moves: Copied[]): Scene {
  return parentOf(moves[0].from) === parentOf(moves[0].to) ? renameScene(ctx, moves[0]) : carryScene(ctx, moves);
}

/** Same folder, so only the name changes: the old one falls off and the ant puts up the new one. */
function renameScene(ctx: Ctx, move: Copied): Scene {
  const [old, name] = [nameOf(move.from), nameOf(move.to)];
  const folder = parentOf(move.from);
  const view = new RoomView(ctx, folder);
  const { room, ground } = view;
  const big = view.wide > 104;
  const isDoor = move.node.kind === 'dir';
  const [before, after] = [artOf(old, move), artOf(name, move)];
  const file = Math.round(mix(view.you + 8, room.free[1], big ? 0.42 : 0.4));
  const stop = file + before.width / 2 + 9;

  const T = new Timeline();
  const outline = T.next(0.35);
  const first = T.next(Math.min(0.35, old.length / 40), 0.2);
  const stroll = T.next(big ? 1.1 : 0.85, 0.05);
  const drop = T.next(0.6, 0.15);
  const lift = T.next(0.45, -0.25);
  const cheer = T.next(0.35, 0.05);
  const words = 'new name, same me';
  const speech = ctx.first ? T.next(talk(words), 0.05) : null;
  T.wait(ctx.first ? 0.8 : 0.3);
  const letters = [...old];

  return {
    cols: ctx.cols,
    rows: 10,
    end: T.end,
    enter: view.enter,
    exit: view.enter.land,
    hat: ctx.hat,
    label: `An ant brings ${old} a new name tag. Now it's called ${name}.`,
    draw(stage: Stage, t: number, now: number): void {
      const { g } = stage;
      const k = stroll.at(t);
      const ax = mix(view.wide + 10 + name.length, stop, k);
      const walking = k > 0 && k < 1;
      const renamed = lift.at(t) >= 0.75;
      const art = renamed ? after : before;
      const base = isDoor ? view.y(room.floor) : ground;

      view.draw(stage, now, outline.at(t), {
        glow: t > 0.3 ? { x: mix(file, Math.min(view.wide - 8, ax), 0.35), y: 20, r: 26 } : null,
        behind: (c) => isDoor && c.drawImage(art, Math.round(file - 5.5), room.floor - 13),
      });
      if (isDoor && !view.lit && outline.at(t) >= 1) doorway(stage, view, file);
      const joy = hump(cheer.at(t)) * 12;
      if (!isDoor && outline.at(t) >= 1) stage.image(art, view.x(file) - (art.width * PX) / 2, base - art.height * PX - joy);

      // The old name comes loose and falls to the floor, letter by letter.
      const x0 = Math.max(4, Math.min(stage.width - letters.length * 10 - 4, view.x(file) - letters.length * 5));
      letters.forEach((c, i) => {
        if (first.at(t) * letters.length <= i) return;
        const f = seg(t, drop.from + (i / letters.length) * 0.2, drop.from + (i / letters.length) * 0.2 + 0.4);
        if (f >= 1) return;
        const color = isDoor ? INK.folder : INK.cream;
        stage.text(c, x0 + i * 10 + (((i * 37) % 11) - 5) * f * 3, 60 + f * f * 90, { color, solid: f === 0, alpha: 1 - seg(f, 0.6, 1) });
      });

      // The ant brings the new one on its back, and holds it up.
      const up = smooth(lift.at(t));
      const bob = walking ? Math.abs(Math.sin(t * 13)) * 3 : 0;
      const salute = hump(seg(t, cheer.from, cheer.to)) * 10;
      view.clipped(stage, () => {
        if (k > 0) stage.image(flip(ant(walking ? Math.floor(t * 12) : 0)), view.x(ax) - ANT_W / 2, ground - ANT_H - salute);
      });
      if (k > 0) {
        const w = [...name].length * 5;
        const nx = mix(view.x(ax) + 8, view.x(file), up);
        const ny = mix(ground - ANT_H - 14 - bob, 60, up);
        g.save();
        g.beginPath();
        g.rect(view.left, 0, view.wide * PX, stage.height);
        g.clip();
        if (up > 0) label(stage, name, nx, ny, 1, isDoor);
        else stage.text(name, nx - w, ny, { color: isDoor ? INK.folder : INK.cream, solid: true });
        g.restore();
      }
      view.hero(stage, t, now, { up: hump(seg(t, cheer.from + 0.1, cheer.to + 0.1)) * 8 });
      if (speech && t > speech.from) say(stage, words, view.x(file), 36, speech.at(t), INK.lamp);
    },
  };
}

/** Another folder: the ants walk there with the file on their backs. */
function carryScene(ctx: Ctx, moves: Copied[]): Scene {
  const [from, to] = [parentOf(moves[0].from), parentOf(moves[0].to)];
  const hall = new Corridor(ctx, route(from, to));
  const { climbing, start, finish } = hall;
  const dir = climbing ? -1 : 1;
  const load = moves.slice(0, 3).map((m) => {
    const [old, name] = [nameOf(m.from), nameOf(m.to)];
    return { old, name, before: artOf(old, m), after: artOf(name, m), isDoor: m.node.kind === 'dir' };
  });
  const more = moves.length - load.length;
  const gap = 78;
  // The last ant in line stops first, so they end up next to each other.
  const x0 = climbing ? start.x + 150 : start.x + 100;
  const x1 = climbing ? finish.x + 60 : finish.x + BOX_W - 60;

  const T = new Timeline();
  const outline = T.next(0.45);
  const pick = T.next(0.4, 0.2);
  const walk = T.next((Math.abs(x1 - x0) + gap * (load.length - 1)) / (hall.way.length > 2 ? 330 : 225), 0.1);
  const put = T.next(0.35, 0.05);
  const type = T.next(0.35);
  const cheer = T.next(0.35);
  T.wait(ctx.first ? 0.7 : 0.25);
  const seenAt = hall.sights(x0, x1, walk);

  // You watch from wherever you are, if that's one of these rooms.
  const mine = hall.stops.find((s) => s.path === ctx.cwd);
  const youX = mine && (mine === start ? (climbing ? mine.x + 225 : mine.x + 25) : mine === finish ? (climbing ? mine.x + 225 : mine.x + 25) : mine.x + 125);
  const enter = youX !== undefined && youX - hall.camera(x0) < hall.view && youX - hall.camera(x0) > 0 ? { from: 0.15, to: 0.6, land: { x: youX - hall.camera(x0), y: mine!.floor } } : undefined;
  const leaving = youX === undefined ? undefined : { x: youX - hall.camera(x1), y: mine!.floor };
  const far = Math.abs(x1 - x0);
  const walked = (t: number): number => walk.at(t) * (far + gap * (load.length - 1));

  return {
    cols: ctx.cols,
    rows: hall.rows,
    end: T.end,
    enter,
    exit: leaving && leaving.x > 0 && leaving.x < hall.view ? leaving : undefined,
    hat: ctx.hat,
    label: `${load.length > 1 ? 'A line of ants carries' : 'An ant carries'} ${load.map((l) => l.old).join(' and ')} from ${nameOf(from)} to ${nameOf(to)}${load.some((l) => l.old !== l.name) ? `, where it gets the name ${load[0].name}` : ''}.`,
    draw(stage: Stage, t: number, now: number): void {
      const { g } = stage;
      const x = x0 + dir * Math.min(far, walked(t));
      const walking = walk.at(t) > 0 && walk.at(t) < 1;
      const shown = outline.at(t);
      g.save();
      g.translate(-hall.camera(x), 0);
      hall.draw(stage, { t, now, shown, x, on: t > pick.from, seenAt, bare: true });

      if (youX !== undefined && mine && t >= (enter?.to ?? 0.6) && shown >= 1) {
        const near = Math.abs(x - youX) < 60 ? hump(1 - Math.abs(x - youX) / 60) : 0;
        hero(g, youX, mine.floor, { hat: ctx.hat, look: Math.sign(x - youX), blink: now % 3.1 > 2.98, squash: near * 0.08 + hump(seg(t, 0.6, 0.75)) * 0.16 });
      }

      load.forEach((l, i) => {
        const at = x0 - dir * gap * i + dir * Math.min(far, walked(t));
        const floor = hall.floorAt(at);
        const marching = walking && walked(t) < far;
        const art = ant(marching ? Math.floor(t * 12) + i : 0);
        if (shown < 1) return;
        const salute = hump(seg(t, cheer.from + i * 0.06, cheer.to + i * 0.06)) * 10;
        stage.image(climbing ? flip(art) : art, at - ANT_W / 2, floor - ANT_H - salute);

        // Up onto its back, along for the ride, and down again next to it.
        const on = smooth(pick.at(t));
        const off = smooth(put.at(t));
        const arrived = off >= 1;
        const picture = off > 0.5 ? l.after : l.before;
        const w = picture.width * PX;
        const h = picture.height * PX;
        const side = -dir * 14;
        const ride = marching ? Math.abs(Math.sin(t * 13 + i)) * 4 : 0;
        const fx = mix(at + dir * 58, at + side, on) - dir * 46 * off;
        const fy = mix(mix(floor, floor - BACK - 4, on), floor, off) - hump(pick.at(t)) * 26 - hump(put.at(t)) * 26 - ride;
        const base = l.isDoor && (off >= 1 || on <= 0) ? fy - 5 : fy;
        stage.image(picture, fx - w / 2, base - h - (arrived ? hump(seg(t, cheer.from, cheer.to)) * 6 : 0));
        const tag = off > 0 ? l.name : l.old;
        const k = off > 0 ? type.at(t) : 1 - seg(t, walk.from, walk.from + 0.2);
        const cut = [...tag].slice(0, Math.ceil([...tag].length * (off > 0 ? k : 1))).join('');
        const row = load.length > 1 && i % 2 ? 18 : 0;
        if (k > 0) stage.centred(cut, fx, fy - h - 24 - row, { color: l.isDoor ? INK.folder : INK.cream, solid: true, alpha: off > 0 ? 1 : k * shown });
      });
      g.restore();
      if (more > 0 && type.at(t) >= 1) stage.text(`+${more} more`, stage.width - 80, 0, { color: INK.dim, solid: true });
    },
  };
}
