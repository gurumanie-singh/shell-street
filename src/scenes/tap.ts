// touch: a hand comes down and taps the floor with one finger, and a blank sheet of paper wakes up.
// A file that was already there gets a tap on the head, and only its time changes.

import type { File } from '../linux/fs';
import type { Woken } from '../linux/shell';
import { RoomView, artFor, doorway, label, nameOf, say, talk, type Ctx } from './box';
import { doorArt } from './rooms';
import { FINGERTIP, hand, type Art } from './sprites';
import { INK, PX, Timeline, hump, mix, seg, smooth, type Scene, type Stage } from './stage';

/** Times the way `ls -l` shows them. */
const clock = (d: Date): string => {
  const month = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[d.getMonth()];
  const two = (n: number) => String(n).padStart(2, '0');
  return `${month} ${String(d.getDate()).padStart(2)} ${two(d.getHours())}:${two(d.getMinutes())}`;
};

export function tapScene(ctx: Ctx, made: string[], woken: Woken[]): Scene {
  const all = [...woken.map((w) => ({ path: w.path, before: w.before as Date | null })), ...made.map((path) => ({ path, before: null }))];
  const folder = all[0].path.slice(0, all[0].path.lastIndexOf('/')) || '/';
  const view = new RoomView(ctx, folder);
  const { room, ground } = view;
  const here = all.filter((a) => (a.path.slice(0, a.path.lastIndexOf('/')) || '/') === folder);
  const shownHere = here.slice(0, view.wide > 104 ? 5 : 3);
  const more = all.length - shownHere.length;
  const spots = view.spots(shownHere.length, view.you + 8, room.free[1]);
  const palm = hand();

  const T = new Timeline();
  const outline = T.next(0.35);
  T.end = 0.75;
  const taps = shownHere.map(({ path, before }, i) => {
    const node = ctx.fs.at(path);
    const name = nameOf(path);
    const reach = T.next(i ? 0.3 : 0.55);
    const press = T.next(0.16, i ? 0 : 0.12);
    const pop = T.next(before ? 0.25 : 0.4);
    const type = T.next(Math.min(0.45, [...name].length / 36));
    if (before) T.wait(0.25);
    const roll = before ? T.next(0.5) : null;
    const art: Art = node?.kind === 'dir' ? doorArt() : node ? artFor(name, node as File) : artFor('new', { kind: 'file', text: '' } as File);
    return { name, folder: node?.kind === 'dir', art, before, after: node?.mtime ?? new Date(), x: spots[i], row: i % 2, reach, press, pop, type, roll };
  });
  const leave = T.next(0.45, 0.1);
  const words = woken.length ? '*yawn* what time is it?' : 'hello! what am I for?';
  const hello = ctx.first ? T.next(talk(words), 0.05) : null;
  T.wait(ctx.first ? 0.8 : 0.15);

  return {
    cols: ctx.cols,
    rows: 10,
    end: T.end,
    enter: view.enter,
    exit: view.enter.land,
    hat: ctx.hat,
    label: [
      made.length ? `A hand taps the floor in ${nameOf(folder)}, and ${made.map(nameOf).join(' and ')} pops up, still empty.` : '',
      woken.length ? `A hand taps ${woken.map((w) => nameOf(w.path)).join(' and ')}. Only the time on it changes.` : '',
    ].join(' ').trim(),
    draw(stage: Stage, t: number, now: number): void {
      const { g } = stage;
      const shown = outline.at(t);
      const job = taps.find((j) => t < j.type.from) ?? taps[taps.length - 1];
      const index = taps.indexOf(job);

      // The fingertip, in units. It slides from one spot to the next, and goes back up at the end.
      const topOf = (j: (typeof taps)[number]) => (j.before ? (j.folder ? view.y(room.floor) : ground) - j.art.height * PX : ground);
      const last = taps[index - 1];
      const k = smooth(job.reach.at(t));
      const hover = 34;
      const target = topOf(job);
      const down = hump(job.press.at(t)) * hover;
      const away = smooth(leave.at(t));
      const fx = view.x(last ? mix(last.x, job.x, k) : job.x);
      // Something new needs space to stand up in, so the hand lifts out of its way.
      const clear = (j: (typeof taps)[number]) => (j.before ? 0 : smooth(j.pop.at(t)) * (j.art.height * PX - 12));
      const fy = (last ? mix(topOf(last) - clear(last), target, k) : mix(-10, target, k)) - clear(job) - hover + down - away * (target + 60);
      const lightAt = t > taps[0].reach.from ? { x: Math.max(6, Math.min(view.wide - 6, (fx - view.left) / PX)), y: 20, r: 21 } : null;

      view.draw(stage, now, shown, {
        glow: lightAt,
        behind: (c) => taps.forEach((j) => j.before && j.folder && c.drawImage(j.art, Math.round(j.x - j.art.width / 2), room.floor - j.art.height)),
      });

      for (const j of taps) {
        const x = view.x(j.x);
        const p = j.pop.at(t);
        // Rings spread over the floor where the finger touched it.
        const ring = seg(t, j.press.from + 0.08, j.press.from + 0.5);
        if (ring > 0 && ring < 1) {
          for (const r of [ring, ring * 0.6]) {
            const w = 14 + r * 60;
            const y = topOf(j);
            stage.rect(x - w, y - 2, 10, 3, INK.glow, 1 - ring);
            stage.rect(x + w - 10, y - 2, 10, 3, INK.glow, 1 - ring);
          }
        }
        if (j.folder) {
          if (!view.lit && shown >= 1) doorway(stage, view, j.x);
          continue;
        }
        const [w, h] = [j.art.width * PX, j.art.height * PX];
        if (j.before) {
          // Asleep until it's tapped.
          const squash = hump(seg(t, j.press.from, j.pop.to)) * 0.24;
          if (shown < 1) continue;
          g.imageSmoothingEnabled = false;
          g.drawImage(j.art, x - (w * (1 + squash)) / 2, ground - h * (1 - squash), w * (1 + squash), h * (1 - squash));
        } else if (p > 0) {
          const grow = p < 0.55 ? smooth(p / 0.55) * 1.18 : 1.18 - 0.18 * smooth((p - 0.55) / 0.45);
          const wide = 2 - Math.min(1.35, 0.65 + grow * 0.35) + (grow - 1) * 0.2;
          g.imageSmoothingEnabled = false;
          g.drawImage(j.art, x - (w * wide) / 2, ground - h * grow, w * wide, h * grow);
        }
      }

      if (t > taps[0].reach.from && away < 1) {
        const tip = [FINGERTIP[0] * PX, FINGERTIP[1] * PX];
        view.clipped(stage, () => stage.image(palm, fx - tip[0], fy - tip[1]));
      }

      view.hero(stage, t, now, { look: t < 0.8 ? 0 : 1, up: hump(seg(t, taps[0].pop.from, taps[0].pop.from + 0.3)) * 12 });

      for (const j of taps) {
        const high = taps.length > 2 && j.row ? 40 : 60;
        label(stage, j.name, view.x(j.x), high, j.type.at(t), j.folder, taps.length > 2 ? 14 : 22);
        if (!j.before || !j.roll || taps.length > 2) continue;
        // The old time rolls over into the new one, one letter at a time.
        const r = j.roll.at(t);
        const [old, fresh] = [clock(j.before), clock(j.after)];
        const time = [...fresh].map((c, i) => (r * fresh.length > i ? c : old[i])).join('');
        if (j.type.at(t) >= 1) label(stage, time, view.x(j.x), high - 20, 1);
      }
      if (more > 0 && t >= leave.from) stage.text(`+${more} more`, view.x(view.wide) - 90, 30, { color: INK.dim, solid: true });
      if (hello && t > hello.from) {
        const first = taps[0];
        say(stage, words, view.x(first.x), first.roll ? 18 : 38, hello.at(t), INK.lamp);
      }
    },
  };
}
