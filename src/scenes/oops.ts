// What it looks like when a command doesn't work out. Nobody gets told off, they just explain.

import type { Trouble } from '../linux/shell';
import { artFor, frame, lightUp, nameOf, say, talk, type Ctx } from './box';
import { doorArt, roomFor } from './rooms';
import { ant, beaver, cat, eyesInTheDark, flip, fox, hero, padlock, paper, type Art } from './sprites';
import { INK, PX, Timeline, hump, mix, seg, smooth, type Scene, type Stage } from './stage';

const HEIGHT = 140;

/** What stands in the middle: a door, a file, one of those with a lock on it, or a wall to bump into. */
type Prop = 'door' | 'file' | 'locked door' | 'locked file' | 'full' | 'wall' | 'nothing';

interface Casting {
  prop: Prop;
  words: string;
  /** Who says it. The worker is whoever does that job. */
  by: 'you' | 'prop' | 'worker' | 'nobody';
}

/** Who does the job, for commands that aren't done by the cursor itself. */
const WORKERS = new Map<string, (step: number, talking: boolean) => Art>([
  ['cat', (step, talking) => cat(step >= 0 ? (step % 2 ? 'walk1' : 'walk2') : talking ? 'read' : 'sit')],
  ['mkdir', () => beaver(true)],
  ['rmdir', () => beaver(true)],
  ['cp', () => fox()],
  ['mv', (step) => flip(ant(Math.max(0, step)))],
]);

function casting(command: string, why: Trouble, name: string, isDoor: boolean): Casting {
  const lost = `I can't find ${name}`;
  const here: Prop = isDoor ? 'door' : 'file';
  const locked: Prop = isDoor ? 'locked door' : 'locked file';
  const w = (prop: Prop, words: string): Casting => ({ prop, words, by: 'worker' });
  const p = (prop: Prop, words: string): Casting => ({ prop, words, by: 'prop' });

  if (why === 'ENOSPC') return { prop: 'nothing', words: 'the disk is full!', by: WORKERS.has(command) ? 'worker' : 'you' };
  if (why === 'ENAMETOOLONG') return { prop: 'nothing', words: 'what a long name!', by: WORKERS.has(command) ? 'worker' : 'you' };
  switch (command) {
    case 'cat':
      if (why === 'EACCES') return w('locked file', "it's private, sorry");
      return why === 'EISDIR' ? w('door', "that's a door. I read files") : why === 'ENOTDIR' ? w('file', "that's a file, not a folder") : w('nothing', lost);
    case 'mkdir':
      if (why === 'EEXIST') return w(here, `there's a ${name} here already`);
      if (why === 'EACCES') return w('locked door', "I can't build in there");
      return why === 'ENOTDIR' ? w('file', "I can't build inside a file") : w('nothing', 'where do you want it?');
    case 'rmdir':
      if (why === 'ENOTEMPTY') return p('full', 'hey! we live here');
      if (why === 'ENOTDIR') return w('file', "that's a file, not a door");
      if (why === 'EINVAL') return w('nothing', "you're standing on it!");
      if (why === 'EBUSY') return w('door', 'that one holds up the roof');
      return why === 'ENOENT' ? w('nothing', lost) : w('locked door', "that's not our door");
    case 'cp':
      if (why === 'omit') return w('door', 'I only do files. try it with -r');
      if (why === 'same') return w(here, "but that's the same one!");
      if (why === 'inside') return w('door', "it won't fit inside itself");
      if (why === 'clash') return w(here, 'that name is taken');
      if (why === 'twice') return w(here, 'two with the same name?');
      if (why === 'EACCES') return p(locked, 'no photos, please');
      return why === 'ENOTDIR' ? p('file', "I'm a file, not a folder") : w('nothing', lost);
    case 'mv':
      if (why === 'same') return w(here, "it's already there!");
      if (why === 'inside') return w('door', 'into itself? but how?');
      if (why === 'clash' || why === 'ENOTEMPTY') return w(here, 'that spot is taken');
      if (why === 'twice') return w(here, 'two with the same name?');
      if (why === 'EBUSY') return w('door', 'too heavy! the street needs it');
      if (why === 'EACCES' || why === 'EPERM') return w(locked, "it won't budge");
      return why === 'ENOTDIR' ? p('file', "I'm a file, not a folder") : w('nothing', lost);
    case 'rm':
      if (why === 'EISDIR') return p('door', "I'm a folder. I can't fly");
      if (why === 'EBUSY') return p('door', 'the street needs me');
      if (why === 'refuse') return p('door', 'oh no, not this one!');
      if (why === 'ENOTEMPTY') return p('full', 'hey! we live here');
      if (why === 'EACCES' || why === 'EPERM') return p(locked, "I'm staying right here");
      break;
    case 'touch':
      if (why === 'EACCES') return p(locked, 'please do not touch');
      break;
  }
  if (why === 'EACCES') return { prop: 'locked door', words: "it's locked. not your house", by: 'you' };
  if (why === 'ENOTDIR') return p('file', command === 'cd' ? "I'm a file, not a door" : "I'm a file, not a folder");
  if (why === 'EISDIR') return p('door', "I'm a folder, not a file");
  return command === 'cd' ? { prop: 'wall', words: `ouch. no door called ${name}`, by: 'you' } : { prop: 'nothing', words: `no ${name} in here`, by: 'nobody' };
}

export function oopsScene(ctx: Ctx, command: string, why: Trouble, typed: string): Scene {
  // Only one part of a path fits in a sentence: the last, or the first one that isn't there.
  const parts = typed.replace(/\/+$/, '').split('/');
  const cwd = ctx.fs.dir(ctx.cwd);
  const lost = why === 'ENOENT' ? parts.findIndex((_, i) => !ctx.fs.find(parts.slice(0, i + 1).join('/') || '/', cwd, 'root')) : -1;
  const last = parts[lost < 0 ? parts.length - 1 : lost] || '/';
  const name = [...last].length > 16 ? [...last].slice(0, 15).join('') + '…' : last;
  const cols = Math.min(ctx.cols - 1, 56);
  const w = cols * 10;
  const room = roomFor(ctx.cwd, w / PX, 26, 'none');
  const lit = ctx.lit.has(ctx.cwd);
  const left = 5;
  const top = 10;
  const ground = top + HEIGHT;

  const node = ctx.fs.find(parts.join('/') || '/', cwd, 'root');
  const { prop, words, by } = casting(command, why, name, node?.kind === 'dir');
  const worker = WORKERS.get(command);
  const wall = prop === 'wall';
  const locked = prop.startsWith('locked');
  const door = prop.endsWith('door') || prop === 'full';
  const art = prop === 'nothing' || wall ? null : door ? doorArt(14, 17, prop === 'full') : locked ? paper.shy() : node ? artFor(last, node) : paper.plain();

  const x0 = left + w * 0.16;
  const propX = left + w * (worker ? 0.42 : 0.62);
  const x1 = wall ? left + w - 20 : worker || !art ? x0 : propX - (door ? 56 : 46);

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
    exit: { x: wall ? x1 - 34 : x1, y: ground },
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

      const hit = wall ? hump(bump.at(t)) : 0;
      frame(stage, left, top, w, HEIGHT, { title: nameOf(ctx.cwd), shown, alpha: lit ? 0.9 : 0.6, floor: false });
      stage.floor(left, left + shown * w, () => ground, () => (lit ? 0.9 : 0.6));
      if (hit > 0) stage.path([[left + w + 1, top], [left + w + 1 + hit * 5, ground - 40], [left + w + 1, ground]], 0.6);

      if (art && shown >= 1) {
        const shake = locked ? Math.sin(bump.at(t) * Math.PI * 6) * 3 : 0;
        const y = (door ? top + 10 + room.floor * PX : ground) - art.height * PX;
        const nod = prop === 'file' ? hump(speech.at(t)) * 8 : 0;
        stage.image(art, propX - (art.width * PX) / 2 + shake, y - nod);
        if (prop === 'full') {
          // Whoever still lives there comes to the door.
          const up = smooth(bump.at(t));
          g.save();
          g.beginPath();
          g.rect(propX - 30, y + 5, 60, art.height * PX - 5);
          g.clip();
          [paper.notes(), paper.plain()].forEach((p, i) => stage.image(p, propX - 29 + i * 25, y + art.height * PX - p.height * 4 * up + (i ? 6 : 0) - hump(seg(t, speech.from + i * 0.12, speech.from + 0.35 + i * 0.12)) * 8, 4));
          g.restore();
        }
        if (locked) stage.image(padlock(), propX - 10 + shake, y + (door ? 34 : 26), 4);
      }

      if (worker && shown >= 1) {
        const k = smooth(seg(t, 0.3, bump.from));
        const talking = by === 'worker' && t > speech.from && t < speech.to && Math.floor(t * 11) % 2 === 1;
        const picture = worker(k < 1 ? Math.floor(t * 9) : -1, talking);
        const cx = mix(left + w + 40, propX + 34 + (picture.width * PX) / 2 + (art && door ? 8 : 0), k);
        const step = k < 1 && command !== 'cat' ? Math.abs(Math.sin(t * 14)) * 5 : 0;
        const turn = k >= 1 && prop === 'nothing' && t < speech.from ? Math.round(Math.sin(bump.at(t) * Math.PI * 2)) * 4 : 0;
        g.save();
        g.beginPath();
        g.rect(left, top, w, HEIGHT);
        g.clip();
        stage.image(picture, cx - (picture.width * PX) / 2 + turn, ground - picture.height * PX - step - (by === 'worker' && command !== 'cat' ? hump(seg(t, speech.from, speech.from + 0.25)) * 6 : 0));
        g.restore();
        if (k >= 1 && by === 'worker') say(stage, words, cx, ground - picture.height * PX - 27, speech.at(t), INK.lamp);
      }

      if (t >= enter.to) {
        const k = run.at(t);
        const back = wall ? smooth(seg(t, bump.from, bump.to)) * 34 : 0;
        const x = mix(x0, x1, k) - back;
        const going = k > 0 && k < 1 && x1 !== x0;
        const searching = prop === 'nothing' && !worker;
        hero(g, x, ground - hit * 14, {
          step: going ? x / 14 + 400 : undefined,
          look: going ? 1 : searching ? (bump.at(t) > 0 && bump.at(t) < 0.5 ? -1 : bump.at(t) < 1 ? 1 : 0) : worker ? 1 : 0,
          hat: ctx.hat,
          squash: hump(seg(t, enter.to, enter.to + 0.15)) * 0.16 - hit * 0.18,
          blink: wall && t > bump.from && t < bump.to + 0.25 ? true : now % 2.9 > 2.78,
        });
        if (wall && t > bump.from) {
          const s = seg(t, bump.from, bump.from + 0.9);
          if (s < 1) for (let i = 0; i < 3; i++) stage.text('*', x - 5 + Math.cos(s * 7 + i * 2.1) * 24, ground - 86 + Math.sin(s * 7 + i * 2.1) * 6, { color: INK.lamp, alpha: 1 - s });
        }
        if (by === 'worker') return;
        const above = ground - 90 - (ctx.hat ? 12 : 0);
        if (by === 'prop') say(stage, words, propX, ground - (door ? 128 : 84), speech.at(t), INK.lamp);
        else say(stage, words, wall ? x - 60 : x, above, speech.at(t), by === 'nobody' ? INK.lamp : INK.cream);
      }
    },
  };
}
