// ls: you ask whoever lives in the folder what's inside, and they turn the light on.

import type { Entry } from '../linux/listing';
import { answerFrom, arrange, frame, lightUp, nameOf, say, talk, type Ctx } from './box';
import { roomFor } from './rooms';
import { eyesInTheDark, hero, shutEyes } from './sprites';
import { CELL_W, INK, PX, Timeline, hop, hump, seg, smooth, type Scene, type Stage } from './stage';

const QUESTION = "what's in here?";

export function lookScene(ctx: Ctx, path: string, entries: Entry[]): Scene {
  const cols = Math.min(ctx.cols, 76);
  const wide = (cols - 1) * 2;
  const room = roomFor(path, wide, 34, wide > 104 ? 'full' : 'narrow');
  const fresh = !ctx.lit.has(path);
  const left = CELL_W / 2;
  const top = 10;
  const inside = 20;
  const ground = inside + room.feet * PX;

  const you = room.free[0] + 5;
  const list = entries.filter((e) => e.name !== '.');
  const { things, hidden } = arrange(list, you + 7, room.free[1]);
  const doors = things.filter((t) => t.folder);
  const papers = things.filter((t) => !t.folder);

  const T = new Timeline();
  const outline = T.next(fresh ? 0.5 : 0.35);
  const enter = { from: 0.3, to: 0.75, land: { x: left + you * PX, y: ground } };
  T.end = 0.85;
  const ask = fresh && ctx.first ? T.next(talk(QUESTION), 0.1) : null;
  const reply = fresh ? T.next(talk(room.resident.line), ask ? 0.45 : 0.1) : null;
  const click = fresh ? T.next(0.12, 0.35) : null;
  const light = fresh ? T.next(0.8) : null;
  const steps = things.map((_, i) => T.place((light ? light.from + 0.45 : 0.55) + i * (fresh ? 0.24 : 0.09), fresh ? 0.55 : 0.3));
  const names = things.map((t, i) => T.place(steps[i].to - 0.05, t.name.length / 40));
  T.wait(fresh ? 0.35 : 0.15);
  const home0 = room.perch[0] + room.resident.art.width / 2;

  return {
    cols: ctx.cols,
    rows: 10,
    end: T.end,
    enter,
    exit: enter.land,
    hat: ctx.hat,
    prints: [T.end - 0.2],
    label: list.length
      ? `The light comes on in ${nameOf(path)}. Inside: ${list.map((e) => (e.node.kind === 'dir' ? `a door to ${e.name}` : e.name)).join(', ')}.`
      : `The light comes on in ${nameOf(path)}. It's empty.`,
    draw(stage: Stage, t: number): void {
      const lit = light ? smooth(light.at(t)) : 1;
      const boxAlpha = fresh ? 0.6 + 0.35 * lit : 0.95;
      const shown = outline.at(t);
      const settled = shown >= 1;

      const paint = (g: CanvasRenderingContext2D) => {
        doors.forEach((d) => g.drawImage(d.art, Math.round(d.x - d.art.width / 2), room.floor - d.art.height));
        g.drawImage(room.resident.art, room.perch[0], room.perch[1] - (click ? Math.round(hump(click.at(t)) * 2) : 0));
      };
      if (!fresh) {
        const { g } = stage;
        g.save();
        g.beginPath();
        g.rect(0, 0, left + Math.ceil(shown * cols) * CELL_W, stage.height);
        g.clip();
        lightUp(stage, room, paint, left, inside, 1);
        g.restore();
      } else lightUp(stage, room, paint, left, inside, lit);

      frame(stage, left, top, wide * PX, inside + room.h * PX - top, { title: nameOf(path), shown, alpha: boxAlpha });

      const px = left + room.perch[0] * PX;
      const py = inside + room.perch[1] * PX;
      const blinking = t % 2.6 < 0.13;
      if (fresh && lit < 0.5 && settled) {
        if (!blinking) eyesInTheDark(stage, room.resident, px, py);
        [0.42, 0.6, 0.74, 0.9].forEach((k, i) => stage.centred('?', left + wide * PX * k, inside + [50, 100, 40, 84][i], { color: INK.line, alpha: 0.5 * (1 - lit * 2) }));
      } else if (settled && lit >= 1 && blinking) shutEyes(stage, room.resident, px, py);

      if (t >= enter.to) {
        const talking = ask && t > ask.from && t < ask.to;
        hero(stage.g, enter.land.x, ground, {
          hat: ctx.hat,
          look: fresh && lit < 0.4 && !talking ? -1 : 0,
          squash: hump(seg(t, enter.to, enter.to + 0.15)) * 0.16 - (light ? hump(seg(t, light.from, light.from + 0.25)) * 0.12 : 0),
          blink: t % 3.1 > 2.98,
        });
      }

      papers.forEach((p) => {
        const i = things.indexOf(p);
        const k = steps[i].at(t);
        if (fresh ? k <= 0 : shown < 1) return;
        const rest = { x: left + (p.x - p.art.width / 2) * PX, y: ground - p.art.height * PX };
        const from = p.shy ? { x: rest.x, y: rest.y } : { x: left + (home0 - 3) * PX, y: ground - 90 };
        const at = fresh ? hop(from, rest, smooth(k), p.shy ? 0 : 60) : { x: rest.x, y: rest.y - hump(k) * 10 };
        const bob = hump(seg(t, steps[i].to + 0.05, steps[i].to + 0.4)) * (fresh ? 8 : 0);
        stage.image(p.art, at.x, at.y - bob, PX, p.shy ? 0.4 + 0.6 * k : 1);
      });

      things.forEach((thing, i) => {
        const k = names[i].at(t);
        if (k <= 0) return;
        const letters = [...thing.name];
        const y = 60 - thing.row * 20 + (thing.row === 2 ? 60 : 0);
        stage.text(letters.slice(0, Math.ceil(k * letters.length)).join(''), left + thing.x * PX - letters.length * 5, y, {
          color: thing.folder ? INK.folder : INK.cream,
          solid: true,
        });
      });
      if (hidden && names.length && names[names.length - 1].at(t) >= 1) {
        stage.text(`+${hidden} more`, left + wide * PX - 90, 30, { color: INK.dim, solid: true });
      }

      if (ask && t < reply!.from - 0.1) say(stage, QUESTION, enter.land.x, ground - 90, ask.at(t));
      if (reply && t < click!.to) answerFrom(stage, room.resident, px, py, room.resident.line, reply.at(t));
    },
  };
}
