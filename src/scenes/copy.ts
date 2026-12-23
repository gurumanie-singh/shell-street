// cp: a photographer takes a picture of the file, and the picture turns into a second one.
// The first file never moves, which is the whole point.

import type { Copied } from '../linux/shell';
import { RoomView, artFor, doorway, label, nameOf, say, talk, type Ctx } from './box';
import { doorArt } from './rooms';
import { camera, fox, type Art } from './sprites';
import { INK, PX, Timeline, hump, mix, seg, smooth, type Scene, type Stage } from './stage';

const parentOf = (path: string): string => path.slice(0, path.lastIndexOf('/')) || '/';

export function copyScene(ctx: Ctx, copies: Copied[]): Scene {
  const folder = parentOf(copies[0].from);
  const target = parentOf(copies[0].to);
  const view = new RoomView(ctx, folder);
  const { room, ground } = view;
  const big = view.wide > 104;
  const group = copies.slice(0, big ? 3 : 1);
  const more = copies.length - group.length;
  const away = target !== folder;
  const host = room.resident.art === fox();

  // From left to right: you, the files, their copies, the camera and the photographer.
  const right = room.free[1];
  const foxX = right - (big ? 6 : 9);
  const camX = foxX - 14;
  const from = view.you + 5;
  const span = camX - 8 - from;
  const first = group.map((_, i) => Math.round(from + (span * (i + 0.5)) / (group.length * 2)));
  const second = group.map((_, i) => Math.round(from + (span * (i + group.length + 0.5)) / (group.length * 2)));

  const T = new Timeline();
  const outline = T.next(0.35);
  const stroll = T.place(0.3, 0.85);
  const names = T.next(0.25, 0.05);
  const words = group.length > 1 ? 'squeeze together! smile!' : 'smile!';
  const smile = T.next(talk(words), 0.05);
  T.wait(0.25);
  const flash = T.next(0.4);
  const slide = T.next(0.45);
  const grow = T.next(0.5, 0.1);
  const typed = T.next(0.35);
  const leave = away ? T.next(0.6, 0.3) : null;
  const end = ctx.first && !away ? T.next(0.6, 0.15) : null;
  T.wait(ctx.first ? 0.8 : 0.3);

  const items = group.map((c, i) => {
    const name = nameOf(c.from);
    const isDoor = c.node.kind === 'dir';
    const art = (n: string): Art => (isDoor ? doorArt() : artFor(n, c.node));
    return { name, to: nameOf(c.to), isDoor, art: art(name), copy: art(nameOf(c.to)), x: first[i], x2: second[i] };
  });
  const base = (isDoor: boolean) => (isDoor ? view.y(room.floor) : ground);

  return {
    cols: ctx.cols,
    rows: 10,
    end: T.end,
    enter: view.enter,
    exit: view.enter.land,
    hat: ctx.hat,
    label: `An arctic fox takes a photo of ${items.map((i) => i.name).join(' and ')}. ${items.length > 1 ? 'Every photo turns into a copy' : `It turns into a copy called ${items[0].to}`}${away ? ` and goes into ${nameOf(target)}` : ''}.`,
    draw(stage: Stage, t: number, now: number): void {
      const { g } = stage;
      const shown = outline.at(t);
      const k = smooth(stroll.at(t));
      const fx = mix(host ? room.perch[0] + 8 : view.wide + 12, foxX, k);
      const going = stroll.at(t) > 0 && stroll.at(t) < 1;

      view.draw(stage, now, shown, {
        home: !host,
        glow: stroll.at(t) > 0 ? { x: mix(fx, (camX + from) / 2, smooth(names.at(t))), y: 20, r: mix(20, Math.max(30, span / 2 + 14), names.at(t)) } : null,
        behind: (c) => {
          items.forEach((i) => i.isDoor && c.drawImage(i.art, Math.round(i.x - 5.5), room.floor - 13));
          if (leave) c.drawImage(doorArt(11, 15, true), camX - 14, room.floor - 15);
        },
      });
      if (!view.lit && shown >= 1) items.forEach((i) => i.isDoor && doorway(stage, view, i.x));

      const pose = hump(seg(t, smile.from, smile.to)) * 8;
      if (shown >= 1) {
        for (const i of items) if (!i.isDoor) stage.image(i.art, view.x(i.x) - (i.art.width * PX) / 2, ground - i.art.height * PX - pose);
      }

      view.clipped(stage, () => {
        // The camera on its three legs, and Nova behind it.
        const cam = camera();
        const cx = view.x(mix(host ? camX : view.wide + 2, camX, k));
        const cy = ground - 74;
        for (const dx of [-20, 0, 20]) stage.path([[cx, cy + 40], [cx + dx, ground]], 0.9, '#B98A5A', 3);
        stage.image(cam, cx - (cam.width * PX) / 2, cy);
        const art = fox();
        const step = going ? Math.abs(Math.sin(t * 14)) * 6 : 0;
        const click = hump(seg(t, flash.from - 0.12, flash.from + 0.18)) * 8;
        stage.image(art, view.x(fx) - 27, ground - art.height * PX - step - click);

        for (const i of items) {
          const s = slide.at(t);
          if (s <= 0) continue;
          const x = view.x(i.x2);
          const at = grow.at(t);
          if (at <= 0) {
            // The print drops out of the camera, still blank.
            const px = mix(cx, x, smooth(s));
            const py = mix(cy + 40, base(false), s * s);
            stage.rect(px - 12, py - 28, 24, 28, '#FFFFFF');
            stage.rect(px - 9, py - 25, 18, 18, '#3A3350', 0.85);
            continue;
          }
          const w = i.copy.width * PX;
          const h = i.copy.height * PX;
          const out = leave ? smooth(leave.at(t)) : 0;
          const tx = mix(x, view.x(camX - 8.5), out);
          const size = 0.45 + 0.55 * smooth(Math.min(1, at * 1.6));
          const hopUp = out > 0 && out < 1 ? Math.abs(Math.sin(t * 13)) * 7 : 0;
          g.imageSmoothingEnabled = false;
          g.globalAlpha = 1 - seg(out, 0.8, 1);
          g.drawImage(i.copy, tx - (w * size) / 2, base(i.isDoor) - h * size - hump(seg(t, grow.to, grow.to + 0.25)) * 9 - hopUp, w * size, h * size);
          // It starts out white, like any photo, and the colours come up slowly.
          if (at < 1) stage.rect(tx - (w * size) / 2, base(i.isDoor) - h * size, w * size, h * size, '#FFFFFF', 1 - smooth(at));
          g.globalAlpha = 1;
        }
      });

      const bright = flash.at(t);
      if (bright > 0 && bright < 1) stage.rect(view.left, view.inside, view.wide * PX, room.h * PX, '#FFFFFF', bright < 0.12 ? bright * 7 : 0.84 * (1 - bright) ** 2);

      view.hero(stage, t, now, { blink: bright > 0 && bright < 0.8 ? true : now % 3.1 > 2.98 });

      const small = items.length > 1 ? 13 : big ? 22 : 15;
      const gone = leave ? 1 - seg(leave.at(t), 0.5, 1) : 1;
      items.forEach((i, n) => {
        const y = items.length > 1 && n % 2 ? 40 : 60;
        label(stage, i.name, view.x(i.x), y, names.at(t), i.isDoor, small);
        // On a phone the two names would run into each other, so the new one hangs higher.
        const same = away && items.length > 1;
        if (gone > 0 && !same) label(stage, i.to, view.x(i.x2), big ? y : 38, typed.at(t), i.isDoor, small);
      });
      if (leave && t > leave.from - 0.25) label(stage, nameOf(target), view.x(camX - 8.5), big ? 40 : 60, seg(t, leave.from - 0.25, leave.from), true, 12);
      if (more > 0 && typed.at(t) >= 1) stage.text(`+${more} more`, view.x(view.wide) - 90, 30, { color: INK.dim, solid: true });
      if (t > smile.from && t < flash.from + 0.1) say(stage, words, view.x(fx), ground - 108, smile.at(t), INK.lamp);
      if (end && t > end.from) say(stage, 'twins!', view.x(foxX), ground - 108, end.at(t), INK.lamp);
    },
  };
}
