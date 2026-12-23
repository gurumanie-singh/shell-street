// The end of a house: whoever lives next door comes out, you hand them something, and the sky joins in.

import type { Ctx } from './box';
import { beaver, crab, elephant, fox, hero, paper, plane, type Art } from './sprites';
import { CELL_W, INK, PX, Timeline, hop, hump, mix, seg, smooth, type Scene, type Stage } from './stage';
import { EVERYONE, LANTERN, LIGHTHOUSE, Town, type Camera } from './town';

const ROWS = 12;

interface Sky {
  stage: Stage;
  now: number;
  /** Seconds since the party started, on the scene's clock and on the endless one. */
  since: number;
  ground: number;
  lantern: [number, number];
}

function fireflies({ stage, now, since, ground }: Sky): void {
  const { width, height } = stage;
  for (let i = 0; i < 26; i++) {
    const age = since - (i / 26) * 2.2;
    if (age <= 0) continue;
    const x = ((i * 137) % 97) / 97;
    const rise = (age * 0.11 + ((i * 53) % 31) / 200) % 1;
    stage.rect(
      Math.round(width * (0.05 + x * 0.9) + Math.sin(now * 1.3 + i) * 12),
      Math.round(ground - 26 - rise * (height - 70) + Math.cos(now * 1.7 + i * 2) * 6),
      4,
      4,
      i % 4 ? INK.lamp : INK.glow,
      (0.45 + 0.55 * Math.sin(now * 3 + i * 1.7) ** 2) * Math.min(1, age * 4, rise * 8, (1 - rise) * 5),
    );
  }
}

function shootingStars({ stage, since }: Sky): void {
  for (let i = 0; i < 7; i++) {
    const wait = 2.9;
    const age = since - i * 0.41;
    if (age <= 0) continue;
    const k = (age % wait) / 0.75;
    if (k >= 1) continue;
    const round = Math.floor(age / wait) + i * 3;
    const x0 = stage.width * (0.25 + (((round * 61) % 89) / 89) * 0.8);
    const y0 = 6 + ((round * 37) % 47);
    for (let n = 0; n < 9; n++) {
      const back = k - n * 0.045;
      if (back <= 0) continue;
      stage.rect(Math.round((x0 - back * 190) / 2) * 2, Math.round((y0 + back * 74) / 2) * 2, n ? 4 : 5, n ? 3 : 5, n < 2 ? '#FFFFFF' : '#A9DDE8', (1 - n / 9) * Math.min(1, (1 - k) * 4));
    }
  }
}

function planes({ stage, since, ground }: Sky): void {
  const papers: [string, string][] = [['#F7DC7C', '#C99A3B'], ['#BFD4F2', '#5B6FA8'], ['#F6D3C4', '#D1495B'], ['#F5F1E6', '#A9A08C'], ['#CDE8A8', '#6FAF5C']];
  for (let i = 0; i < 8; i++) {
    const age = since - i * 0.33;
    if (age <= 0) continue;
    const pace = 0.13 + (i % 3) * 0.035;
    const k = (age * pace) % 1.15;
    const high = 26 + ((i * 53) % 97);
    const y = high + Math.sin(k * 9 + i * 2) * 13 - k * 12;
    const art = plane(...papers[i % papers.length]);
    const { g } = stage;
    g.save();
    g.translate(k * (stage.width + 120) - 60, Math.min(ground - 60, y + 20));
    g.rotate(Math.cos(k * 9 + i * 2) * 0.35 - 0.1);
    stage.image(art, (-art.width * 3) / 2, (-art.height * 3) / 2, 3);
    g.restore();
  }
}

/** The big lamp tries. It really does. */
function sputter({ stage, now, since, lantern: [x, y] }: Sky): void {
  const beat = since % 2.6;
  const on = [0.1, 0.32, 0.5, 1.25].some((at) => beat > at && beat < at + 0.09 + (at > 1 ? 0.35 : 0));
  if (!on || since < 0) return;
  const { g } = stage;
  g.fillStyle = INK.lamp;
  for (const r of [18, 34]) {
    g.globalAlpha = 0.16;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  }
  g.globalAlpha = 1;
  stage.rect(x - 8, y - 8, 16, 16, INK.lamp);
  for (let i = 0; i < 4; i++) stage.rect(x + Math.cos(now * 9 + i * 2) * 26, y + Math.sin(now * 9 + i * 2) * 20, 3, 3, INK.glow, 0.8);
}

interface Meeting {
  /** Who comes out. */
  host: () => Art;
  gift: () => Art;
  sky: (s: Sky) => void;
  label: string;
}

/** What happens at the next front door, for each house you finish. */
const MEETINGS = new Map<string, Meeting & { door: string }>([
  ['player', {
    door: 'alex', host: () => beaver(true), gift: paper.blueprint, sky: fireflies,
    label: 'Alex, a beaver, comes out of his front door and you hand him his blueprint. You both jump for joy, and fireflies rise over the street.',
  }],
  ['alex', {
    door: 'nova', host: fox, gift: paper.letter, sky: shootingStars,
    label: 'Nova, a white fox, comes out of her tower and you hand her an invitation. You both jump for joy, and shooting stars cross the sky.',
  }],
  ['nova', {
    door: 'remy', host: elephant, gift: () => plane('#F6D3C4', '#D1495B'), sky: planes,
    label: 'Remy, an elephant, comes out of his house and catches his own paper plane. You both jump for joy, and paper planes fill the sky.',
  }],
  ['remy', {
    door: 'root', host: crab, gift: paper.shy, sky: sputter,
    label: 'The lighthouse keeper, a hermit crab, comes out and you hand him his secret note. Above you, the big lamp flickers and goes out again.',
  }],
]);

export function finaleScene(ctx: Ctx, ended: string): Scene {
  const { door, host, gift, sky, label } = MEETINGS.get(ended) ?? MEETINGS.get('player')!;
  const town = new Town(ctx);
  const width = ctx.cols * CELL_W;
  const height = ROWS * 20;
  const house = EVERYONE.find((h) => h.name === door)!;
  const wide = width > 600;
  const s = house === LIGHTHOUSE ? 1.72 : wide ? 2 : 1.7;
  const cam: Camera = { s, cx: house.x + house.door - (wide ? 88 : 58), cy: (height / 2 - (height - 30)) / s };
  const at = (x: number, y: number) => town.toStage({ width, height }, cam, x, y);
  const [doorX, ground] = at(house.x + house.door, 0);
  const them = host();
  const present = gift();
  const him = doorX - 46;
  // What you brought ends up right in front of whoever it's for.
  const spot = him - (them.width * PX) / 2 - present.width * 2 + 8;
  const you = spot - present.width * 2 - 26;

  const T = new Timeline();
  const fade = T.next(0.35);
  const outside = T.next(0.55, 0.1);
  const pass = T.next(0.55, 0.25);
  const cheer = T.next(0.5, 0.05);
  const again = T.next(0.45, 0.05);
  T.wait(1.1);

  return {
    cols: ctx.cols,
    rows: ROWS,
    end: T.end,
    exit: { x: you, y: ground },
    hat: ctx.hat,
    label,
    draw(stage: Stage, t: number, now: number): void {
      const { g } = stage;
      const k = smooth(fade.at(t));
      town.draw(stage, cam, { t: now, others: k, only: house, stars: k });
      sky({ stage, now, since: now - pass.to, ground, lantern: at(LANTERN.x, LANTERN.y) });

      const dw = 16 * s;
      const dh = 24 * s;
      const lx = doorX + 13 * s;
      g.globalAlpha = 0.1 * k;
      g.fillStyle = INK.lamp;
      for (const r of [40, 70, 104]) {
        g.beginPath();
        g.arc(lx + 8, ground - dh + 12, r, 0, 7);
        g.fill();
      }
      g.globalAlpha = 1;
      stage.rect(doorX - dw / 2, ground - dh, dw, dh, INK.lamp, 0.85 * k);
      stage.rect(lx, ground - dh, 16, 22, INK.lamp, k);
      stage.rect(lx + 4, ground - dh + 5, 8, 11, INK.glow, k);

      const joy = (phase: number) => hump(cheer.at(t)) * 20 + hump(seg(t, again.from + phase, again.to + phase)) * 13;
      hero(g, you, ground - joy(0), { hat: ctx.hat, look: 1, blink: now % 3 > 2.88, squash: hump(seg(t, cheer.to, cheer.to + 0.12)) * 0.12 });

      const out = smooth(outside.at(t));
      if (out > 0) {
        const x = doorX + (him - doorX) * out;
        const steps = out > 0 && out < 1 ? Math.abs(Math.sin(t * 16)) * 5 : 0;
        const w = them.width * PX;
        // Bigger neighbours have to squeeze through the door.
        const squeeze = mix(Math.min(1, (dw + 14) / w), 1, smooth(seg(out, 0.3, 0.9)));
        g.imageSmoothingEnabled = false;
        g.drawImage(them, x - (w * squeeze) / 2, ground - them.height * PX - steps - joy(0.08), w * squeeze, them.height * PX);
      }

      const p = hop({ x: you + 24, y: ground - 20 }, { x: spot, y: ground - joy(0.04) }, smooth(pass.at(t)), 52);
      if (t > fade.to) stage.image(present, p.x - present.width * 2, p.y - present.height * 4, 4);
      if (house === LIGHTHOUSE) stage.path([[-5, ground], [stage.width + 5, ground]], 0.5);
    },
  };
}
