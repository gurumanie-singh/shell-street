// The party in the room you built. It's dark when you walk in, but you aren't the first.

import { frame, say, type Ctx } from './box';
import { roomFor } from './rooms';
import { beaver, cat, eyesInTheDark, flip, ant, hero, paper, residents, type Resident } from './sprites';
import { CELL_W, INK, PX, Timeline, hump, mix, seg, smooth, type Scene, type Stage } from './stage';

const TALL = 44;
const ROWS = 13;

interface Guest {
  who: Resident;
  /** Middle and feet, in fat pixels. */
  x: number;
  y: number;
  /** When in the beat they jump, and how high. */
  phase: number;
  jump: number;
  hangs?: boolean;
}

export function partyScene(ctx: Ctx): Scene {
  const cols = Math.min(ctx.cols, 76);
  const wide = (cols - 1) * 2;
  const big = wide > 104;
  const room = roomFor('/home/alex/party', wide, TALL, 'none');
  const left = CELL_W / 2;
  const top = 10;
  const inside = 20;
  const feet = room.feet;

  const seat = (name: keyof typeof residents, x: number, y: number, phase: number, jump = 3): Guest => ({ who: residents[name](), x: x * wide, y, phase, jump });
  const back = feet - 12;
  // The front row dances, the back row stands on a table so everybody can see.
  const guests: Guest[] = big
    ? [
        seat('bunny', 0.36, back, 0.1),
        seat('owl', 0.45, back, 0.6),
        seat('raccoon', 0.545, back, 0.35),
        seat('mouse', 0.645, back, 0.85),
        seat('penguin', 0.735, back, 0.2),
        seat('gull', 0.82, back, 0.7),
        seat('chick', 0.9, back, 0.45),
        { ...seat('spider', 0.26, 13, 0.3, 2), hangs: true },
        { ...seat('bat', 0.95, 11, 0.8, 1), hangs: true },
        { ...seat('moth', 0.7, 14, 0.5, 3), hangs: true },
        { ...seat('firefly', 0.4, 15, 0.9, 3), hangs: true },
        seat('beaver', 0.3, feet, 0),
        seat('fox', 0.46, feet, 0.5),
        seat('elephant', 0.68, feet, 0.25, 2),
        seat('crab', 0.87, feet, 0.75),
      ]
    : [
        seat('owl', 0.33, back, 0.6),
        seat('raccoon', 0.5, back, 0.35),
        seat('bunny', 0.68, back, 0.1),
        seat('chick', 0.86, back, 0.45),
        { ...seat('spider', 0.16, 13, 0.3, 2), hangs: true },
        { ...seat('moth', 0.8, 13, 0.5, 3), hangs: true },
        seat('beaver', 0.33, feet, 0),
        seat('fox', 0.515, feet, 0.5),
        seat('elephant', 0.705, feet, 0.25, 2),
        seat('crab', 0.89, feet, 0.75),
      ];
  const you = big ? 0.13 * wide : 0.12 * wide;

  const T = new Timeline();
  const outline = T.next(0.4);
  const walk = T.next(0.9, 0.3);
  const hello = T.next(0.35, 0.1);
  T.wait(0.7);
  const shout = T.next(0.18);
  const light = T.next(0.4, -0.15);
  T.wait(2.6);

  const x = (px: number) => left + px * PX;
  const y = (px: number) => inside + px * PX;
  const confetti = ['#D1495B', '#EDAE49', '#66A182', '#7CC6D6', '#E7A6B5', '#5B8DEF', '#FFF6E0'];

  return {
    cols: ctx.cols,
    rows: ROWS,
    end: T.end,
    exit: { x: x(you), y: y(feet) },
    hat: ctx.hat,
    label: 'You walk into the dark party room, and it is full of eyes. "Surprise!" The light comes on, and all the neighbours are there, dancing under a rain of confetti.',
    draw(stage: Stage, t: number, now: number): void {
      const { g } = stage;
      const shown = outline.at(t);
      const lit = smooth(light.at(t));
      const party = t > light.from ? now : 0;
      const beat = now * 1.9;

      if (lit > 0) {
        g.save();
        g.beginPath();
        g.rect(left, inside - 9, wide * PX, room.h * PX + 9);
        g.clip();
        stage.image(room.art, left, inside, PX, lit);
        // Coloured lights wander over the wall.
        ['#5B8DEF', '#F6C453', '#E7A6B5', '#66A182'].forEach((c, i) => {
          const sway = Math.sin(party * (0.8 + i * 0.13) + i * 1.7);
          const from = x(wide * (0.2 + i * 0.2));
          for (let n = 0; n < room.floor; n += 2) {
            const w = 6 + n * 2.1;
            stage.rect(from + sway * n * 5 - w / 2, y(n), w, PX * 2, c, 0.09 * lit);
          }
        });
        // The long table at the back.
        const [tx, tw] = [wide * (big ? 0.31 : 0.24), wide * (big ? 0.655 : 0.72)];
        stage.rect(x(tx), y(back), tw * PX, 10, '#F4F0E4', lit);
        for (let i = 0; i < tw; i += 4) stage.rect(x(tx + i), y(back) + 10, 10, 10, '#F4F0E4', lit);
        stage.rect(x(tx), y(back) + 10, tw * PX, 5, '#D8CDB4', lit * 0.6);
        g.restore();
      }

      for (const [i, o] of guests.entries()) {
        const { art } = o.who;
        const px = x(o.x) - (art.width * PX) / 2;
        const swing = o.hangs ? Math.sin(beat * Math.PI * 0.5 + i) * 6 : 0;
        const up = lit > 0 ? Math.abs(Math.sin((beat / 2 + o.phase) * Math.PI)) * o.jump * PX * Math.min(1, lit) : 0;
        const py = y(o.y) - art.height * PX - (o.hangs ? -up * 0.5 : up);
        if (lit > 0) {
          if (o.hangs && o.who.art === residents.spider().art) stage.rect(px + (art.width * PX) / 2 - 1, y(0), 2, Math.max(0, py - y(0) + 12), '#8B8FA0', lit * 0.8);
          stage.image(o.who.art === beaver(false) ? beaver(true) : art, px + swing, py, PX, lit);
        } else if (shown >= 1 && t < light.from) {
          const wake = seg(t, 0.35 + i * 0.09, 0.45 + i * 0.09);
          const held = t > hello.from;
          if (wake > 0 && (held || (now + i * 0.37) % 2.1 > 0.14)) eyesInTheDark(stage, o.who, px, py, PX, wake);
        }
      }

      if (lit > 0) {
        // The rest of the crowd: the cat, the ants and a few files who came along.
        const bob = (p: number) => Math.abs(Math.sin((beat / 2 + p) * Math.PI)) * 12;
        const sit = cat(Math.floor(beat) % 2 ? 'read' : 'sit');
        const cx = big ? 0.575 : 0.42;
        stage.image(sit, x(wide * cx) - 32, y(feet) - sit.height * PX - bob(0.4) * 0.5 + 6, PX, lit);
        const files: [HTMLCanvasElement, number][] = big ? [[paper.blueprint(), 0.205], [paper.notes(), 0.378], [paper.letter(), 0.96]] : [[paper.blueprint(), 0.215]];
        files.forEach(([f, at], i) => stage.image(f, x(wide * at) - 17, y(feet) - f.height * PX - bob(0.2 + i * 0.3) + 8, PX, lit));
        if (big) stage.image(flip(ant(Math.floor(beat * 2))), x(wide * 0.775) - 40, y(feet) - 45 + 9, PX, lit);
      }

      // You come in from the left, and jump when they do.
      const k = walk.at(t);
      const hx = mix(x(-6), x(you), smooth(k));
      const walking = k > 0 && k < 1;
      const startle = hump(seg(t, shout.from, shout.from + 0.35)) * 26;
      const dance = lit >= 1 ? Math.abs(Math.sin((beat / 2 + 0.15) * Math.PI)) * 14 : 0;
      if (k > 0) {
        g.save();
        g.beginPath();
        g.rect(left, 0, stage.width, stage.height);
        g.clip();
        hero(g, hx, y(feet) - startle - dance, {
          hat: ctx.hat,
          step: walking ? hx / 14 + 400 : undefined,
          look: t < hello.from ? 1 : t < shout.from ? Math.round(Math.sin(t * 5)) : lit < 1 ? 1 : Math.round(Math.sin(now * 1.1)),
          blink: now % 3.1 > 2.98,
          squash: startle > 0 ? -0.08 : 0,
        });
        g.restore();
      }

      if (lit > 0) {
        g.save();
        g.beginPath();
        g.rect(left, inside, wide * PX, room.h * PX);
        g.clip();
        const since = t < T.end ? t - light.from : now;
        for (let i = 0; i < (big ? 70 : 42); i++) {
          const pace = 0.16 + ((i * 29) % 17) / 110;
          const fall = since * pace - (i % 9) * 0.03;
          if (fall < 0) continue;
          const f = fall % 1;
          const cxx = ((i * 83) % 101) / 101;
          stage.rect(
            Math.round(x(cxx * wide) + Math.sin(now * 2.2 + i) * 9),
            Math.round(y(-2) + f * (room.h + 4) * PX),
            Math.sin(now * 5 + i * 1.3) > 0 ? 5 : 3,
            Math.sin(now * 5 + i * 1.3) > 0 ? 3 : 5,
            confetti[i % confetti.length],
            Math.min(1, (1 - f) * 6),
          );
        }
        g.restore();
      }

      frame(stage, left, top, wide * PX, inside + room.h * PX - top, { title: 'party', shown, alpha: 0.6 + 0.35 * lit });
      if (hello.at(t) > 0 && t < shout.from) say(stage, 'hello?', x(you), y(feet) - 90, hello.at(t));
      if (t > shout.from) {
        const words = 'surprise!';
        const grow = seg(t, shout.from, shout.to);
        const at = x(wide * (big ? 0.6 : 0.58));
        stage.centred(words.slice(0, Math.ceil(grow * words.length)), at, y(1), { color: INK.lamp, solid: true, bounce: (bx) => -Math.abs(Math.sin(now * 3 + bx * 0.03)) * 4 });
      }
    },
  };
}
