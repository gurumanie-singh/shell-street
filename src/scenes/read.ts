// cat: the cat picks up the file and reads it out loud, one line at a time.

import type { File } from '../linux/fs';
import { artFor, frame, lightUp, nameOf, say, type Ctx } from './box';
import { roomFor } from './rooms';
import { cat, eyesInTheDark, hero, openPage, shutEyes } from './sprites';
import { CELL_W, INK, PX, Timeline, hop, hump, mix, seg, smooth, type Scene, type Stage } from './stage';

export function readScene(ctx: Ctx, files: string[]): Scene {
  const root = ctx.fs.root;
  const nodes = files.map((f) => ctx.fs.resolve(f, root, 'root') as File);
  const folder = files[0].slice(0, files[0].lastIndexOf('/')) || '/';
  const cols = Math.min(ctx.cols, 76);
  const wide = (cols - 1) * 2;
  const room = roomFor(folder, wide, 34, wide > 104 ? 'full' : 'narrow');
  const lit = ctx.lit.has(folder);
  const left = CELL_W / 2;
  const top = 10;
  const inside = 20;
  const ground = inside + room.feet * PX;
  const you = room.free[0] + 5;
  const catX = Math.round(mix(you + 34, room.free[1] - 7, wide > 104 ? 0.55 : 0.9));
  const pageX = catX - 32;

  const lines = nodes.map((n) => (n.text ? n.text.replace(/\n$/, '').split('\n') : []));
  const total = lines.reduce((sum, l) => sum + l.length, 0);
  const pace = Math.max(0.16, Math.min(0.42, 4.2 / Math.max(1, total)));

  const T = new Timeline();
  const outline = T.next(0.35);
  const enter = { from: 0.2, to: 0.65, land: { x: left + you * PX, y: ground } };
  const stroll = T.place(0.3, 0.85);
  const acts = nodes.map((node, i) => {
    const jump = T.next(0.4, i ? 0.1 : 0.05);
    const open = T.next(0.2);
    const spoken = lines[i].map(() => T.next(pace));
    if (!spoken.length) T.wait(0.5);
    const close = T.next(0.25, 0.12);
    return { node, name: node.name, art: artFor(node.name, node), jump, open, spoken, close };
  });
  const words = lines.flat();
  const reading = acts.flatMap((a) => a.spoken);
  const end = ctx.first ? T.next(0.7, 0.05) : null;
  T.wait(0.2);

  return {
    cols: ctx.cols,
    rows: 10,
    end: T.end,
    enter,
    exit: enter.land,
    hat: ctx.hat,
    prints: reading.map((b) => b.to),
    label: `A cat picks up ${files.map(nameOf).join(' and ')} and reads it out loud.`,
    draw(stage: Stage, t: number, now: number): void {
      const shown = outline.at(t);
      const { g } = stage;
      const blinking = now % 2.6 < 0.13;
      const px = left + room.perch[0] * PX;
      const py = inside + room.perch[1] * PX;
      if (lit) {
        g.save();
        g.beginPath();
        g.rect(0, 0, left + Math.ceil(shown * cols) * CELL_W, stage.height);
        g.clip();
        lightUp(stage, room, (c) => c.drawImage(room.resident.art, room.perch[0], room.perch[1]), left, inside, 1);
        g.restore();
        if (blinking && shown >= 1) shutEyes(stage, room.resident, px, py);
      } else if (shown >= 1 && !blinking) eyesInTheDark(stage, room.resident, px, py);
      frame(stage, left, top, wide * PX, inside + room.h * PX - top, { title: nameOf(folder), shown, alpha: lit ? 0.95 : 0.6 });

      const now1 = acts.find((a) => t < a.close.to) ?? acts[acts.length - 1];
      const walking = stroll.at(t);
      const cx = left + mix(wide + 4, catX, walking) * PX;
      if (walking > 0) {
        const line = reading.findIndex((b) => t >= b.from && t < b.to);
        const talking = line >= 0 && Math.floor(t * 11) % 2 === 0;
        const art = walking < 1 ? cat(Math.floor(t * 9) % 2 ? 'walk1' : 'walk2') : cat(talking ? 'read' : now % 3.4 > 3.25 ? 'blink' : 'sit');
        g.save();
        g.beginPath();
        g.rect(left, inside, wide * PX, room.h * PX);
        g.clip();
        stage.image(art, cx - (art.width * PX) / 2, ground - art.height * PX);
        g.restore();
      }

      if (t >= enter.to) {
        hero(g, enter.land.x, ground, {
          hat: ctx.hat,
          look: 1,
          squash: hump(seg(t, enter.to, enter.to + 0.15)) * 0.16,
          blink: now % 3.1 > 2.98,
        });
      }

      // The file hops over, unfolds, gets read and folds back up.
      const jump = now1.jump.at(t);
      const open = Math.min(now1.open.at(t), 1 - now1.close.at(t));
      if (jump > 0) {
        const from = { x: left + (you + 10) * PX, y: ground };
        const to = { x: left + (pageX + 12) * PX, y: ground };
        const at = hop(from, to, smooth(jump), 50);
        if (open <= 0.4) stage.image(now1.art, at.x - (now1.art.width * PX) / 2, at.y - now1.art.height * PX);
        else {
          const page = openPage(now1.name, !now1.spoken.length);
          const grow = smooth(seg(open, 0.4, 1));
          const w = page.width * PX * mix(0.4, 1, grow);
          const h = page.height * PX * mix(0.6, 1, grow);
          g.imageSmoothingEnabled = false;
          g.drawImage(page, to.x - w / 2, ground - 12 - h, w, h);
          const i = now1.spoken.findIndex((b) => t < b.to);
          if (i >= 0 && now1.spoken[i].at(t) > 0) {
            const row = Math.min(4, Math.floor((i / Math.max(1, now1.spoken.length)) * 5));
            stage.rect(to.x - w / 2 + 5, ground - 12 - h + (4 + row * 3 - 1) * PX, w - 10, 3 * PX, '#FFFFFF', 0.35);
          }
        }
      }

      // Each line leaves the cat's mouth and drops down into the terminal below.
      reading.forEach((b, i) => {
        const k = b.at(t);
        if (k <= 0 || k >= 1 || !words[i].trim()) return;
        const text = [...words[i]].slice(0, stage.cols).join('');
        const w = [...text].length * CELL_W;
        const start = Math.max(4, Math.min(left + wide * PX - w - 6, cx - w / 2));
        const fall = smooth(k);
        stage.text(text, mix(start, 0, fall), mix(ground - 94, stage.height - 14, fall), { solid: true, alpha: k < 0.75 ? 1 : 1 - (k - 0.75) * 3 });
      });

      if (end && t > end.from) say(stage, 'the end!', cx, ground - 92, seg(t, end.from, end.from + 0.3), INK.lamp);
    },
  };
}
