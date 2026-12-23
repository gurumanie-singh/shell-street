// What it looks like when a command doesn't work out. Nobody gets told off, they just explain.

import type { ErrorCode } from '../linux/fs';
import { artFor, frame, lightUp, nameOf, say, talk, type Ctx } from './box';
import { doorArt, roomFor } from './rooms';
import { cat, eyesInTheDark, hero, padlock, paper } from './sprites';
import { INK, PX, Timeline, hump, mix, seg, smooth, type Scene, type Stage } from './stage';

const HEIGHT = 140;

export function oopsScene(ctx: Ctx, command: string, why: ErrorCode, typed: string): Scene {
  const name = [...typed].length > 16 ? [...typed].slice(0, 15).join('') + '…' : typed;
  const cols = Math.min(ctx.cols - 1, 56);
  const w = cols * 10;
  const room = roomFor(ctx.cwd, w / PX, 26, 'none');
  const lit = ctx.lit.has(ctx.cwd);
  const left = 5;
  const top = 10;
  const ground = top + HEIGHT;
  const reader = command === 'cat';

  // Who stands in the middle, and what do they say?
  const kind = why === 'EACCES' ? 'locked' : why === 'ENOTDIR' ? 'file' : why === 'EISDIR' ? 'door' : reader || command === 'ls' ? 'lost' : 'wall';
  const words = {
    locked: reader ? "it's private, sorry" : "it's locked. not your house",
    file: "I'm a file, not a door",
    door: "that's a door. I read files",
    lost: reader ? `I can't find ${name}` : `no ${name} in here`,
    wall: `ouch. no door called ${name}`,
  }[kind];

  const node = ctx.fs.find(typed.replace(/\/+$/, ''), ctx.fs.dir(ctx.cwd), 'root');
  const prop = kind === 'file' ? (node ? artFor(node.name, node) : paper.plain()) : kind === 'door' ? doorArt(14, 17) : kind === 'locked' ? (reader ? paper.shy() : doorArt(14, 17)) : null;

  const x0 = left + w * 0.16;
  const propX = left + w * (reader ? 0.42 : 0.62);
  const x1 = kind === 'wall' ? left + w - 20 : kind === 'lost' || reader ? x0 : propX - (kind === 'locked' ? 56 : 46);

  const T = new Timeline();
  const outline = T.next(0.3);
  const enter = { from: 0.1, to: 0.5, land: { x: x0, y: ground } };
  T.end = 0.55;
  const run = x1 === x0 ? T.next(0.35) : T.next(Math.abs(x1 - x0) / 380);
  const bump = T.next(0.35);
  const speech = T.next(talk(words), 0.05);
  T.wait(0.9);

  return {
    cols: ctx.cols,
    rows: 8,
    end: T.end,
    enter,
    exit: { x: kind === 'wall' ? x1 - 34 : x1, y: ground },
    hat: ctx.hat,
    label: words,
    draw(stage: Stage, t: number, now: number): void {
      const { g } = stage;
      const shown = outline.at(t);
      if (lit) {
        g.save();
        g.beginPath();
        g.rect(0, 0, left + Math.ceil(shown * cols) * 10, stage.height);
        g.clip();
        lightUp(stage, room, () => {}, left, top + 10, 1);
        g.restore();
      } else if (shown >= 1 && now % 2.4 > 0.13) eyesInTheDark(stage, room.resident, left + 12, top + 22);

      const hit = kind === 'wall' ? hump(bump.at(t)) : 0;
      frame(stage, left, top, w, HEIGHT, { title: nameOf(ctx.cwd), shown, alpha: lit ? 0.9 : 0.6, floor: false });
      stage.floor(left, left + shown * w, () => ground, () => (lit ? 0.9 : 0.6));
      if (hit > 0) stage.path([[left + w + 1, top], [left + w + 1 + hit * 5, ground - 40], [left + w + 1, ground]], 0.6);

      if (prop && shown >= 1) {
        const shake = kind === 'locked' ? Math.sin(bump.at(t) * Math.PI * 6) * 3 : 0;
        const onWall = kind === 'door' || (kind === 'locked' && !reader);
        const y = (onWall ? top + 10 + room.floor * PX : ground) - prop.height * PX;
        stage.image(prop, propX - (prop.width * PX) / 2 + shake, y - (kind === 'file' ? hump(speech.at(t)) * 8 : 0));
        if (kind === 'locked') stage.image(padlock(), propX - 10 + shake, y + (reader ? 26 : 34), 4);
      }

      if (reader && shown >= 1) {
        const k = smooth(seg(t, 0.3, bump.from));
        const cx = mix(left + w + 40, propX + 74, k);
        const looking = kind === 'lost' && t > bump.from && t < speech.from;
        const art = k < 1 ? cat(Math.floor(t * 9) % 2 ? 'walk1' : 'walk2') : cat(t > speech.from && t < speech.to && Math.floor(t * 11) % 2 ? 'read' : looking && Math.floor(t * 6) % 2 ? 'blink' : 'sit');
        g.save();
        g.beginPath();
        g.rect(left, top, w, HEIGHT);
        g.clip();
        stage.image(art, cx - (art.width * PX) / 2, ground - art.height * PX);
        g.restore();
        if (k >= 1) say(stage, words, cx, ground - 92, speech.at(t), INK.lamp);
      }

      if (t >= enter.to) {
        const k = run.at(t);
        const back = kind === 'wall' ? smooth(seg(t, bump.from, bump.to)) * 34 : 0;
        const x = mix(x0, x1, k) - back;
        const going = k > 0 && k < 1 && x1 !== x0;
        hero(g, x, ground - hit * 14, {
          step: going ? x / 14 + 400 : undefined,
          look: going ? 1 : kind === 'lost' && !reader ? (bump.at(t) > 0 && bump.at(t) < 0.5 ? -1 : bump.at(t) < 1 ? 1 : 0) : reader ? 1 : 0,
          hat: ctx.hat,
          squash: hump(seg(t, enter.to, enter.to + 0.15)) * 0.16 - hit * 0.18,
          blink: kind === 'wall' && t > bump.from && t < bump.to + 0.25 ? true : now % 2.9 > 2.78,
        });
        if (kind === 'wall' && t > bump.from) {
          const s = seg(t, bump.from, bump.from + 0.9);
          if (s < 1) for (let i = 0; i < 3; i++) stage.text('*', x - 5 + Math.cos(s * 7 + i * 2.1) * 24, ground - 86 + Math.sin(s * 7 + i * 2.1) * 6, { color: INK.lamp, alpha: 1 - s });
        }
        if (!reader) {
          const fromProp = kind === 'file';
          say(stage, words, kind === 'wall' ? x - 60 : fromProp ? propX : x, ground - 90 - (fromProp ? -6 : 0), speech.at(t), fromProp || kind === 'lost' ? INK.lamp : INK.cream);
        }
      }
    },
  };
}
