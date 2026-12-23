// Every character on the street, drawn as text. One letter is one fat pixel.

import { INK, PX, fill, sheet, type Pen, type Stage } from './stage';

type Palette = Record<string, string>;
export type Art = HTMLCanvasElement;

const cache = new Map<string, Art>();

export function sprite(rows: string[], palette: Palette): Art {
  const key = rows.join('/') + JSON.stringify(palette);
  const hit = cache.get(key);
  if (hit) return hit;
  const g = sheet(Math.max(...rows.map((r) => r.length)), rows.length);
  rows.forEach((row, y) =>
    [...row].forEach((c, x) => {
      if (palette[c]) fill(g, x, y, 1, 1, palette[c]);
    }),
  );
  cache.set(key, g.canvas);
  return g.canvas;
}

/* ---------- files ---------- */

const PAPER = [
  'aaaaa..',
  'aaaaab.',
  'aaaaabb',
  'akaakaa',
  'akaakaa',
  'aaaaaaa',
  'abbbbaa',
  'aaaaaaa',
  'abbbaaa',
  '.a...a.',
  '.a...a.',
];

export const paper = {
  notes: () => sprite(PAPER, { a: '#F7DC7C', b: '#C99A3B', k: INK.dusk }),
  blueprint: () => sprite(PAPER, { a: '#5B8DEF', b: '#C9DBFF', k: '#10204A' }),
  plain: () => sprite(PAPER, { a: '#E9EDF7', b: '#9AA7C4', k: INK.dusk }),
  ledger: () => sprite(PAPER, { a: '#E9DCC0', b: '#B5533F', k: INK.dusk }),
  letter: () => sprite(PAPER, { a: '#F6D3C4', b: '#D1495B', k: INK.dusk }),
  shy: () => sprite(PAPER, { a: '#8F86A8', b: '#6A6185', k: '#1F1830' }),
};

export const picture = (): Art =>
  sprite(
    [
      'ffffffffff',
      'fssssssssf',
      'fsossssosf',
      'fsoooooosf',
      'fsokookosf',
      'fsoooooosf',
      'fssoooossf',
      'ffffffffff',
      '..f....f..',
      '..f....f..',
    ],
    { f: '#E0B98C', s: '#7CC6D6', o: '#E8893A', k: INK.dusk },
  );

export const program = (): Art =>
  sprite(
    [
      '...yy...',
      '...gg...',
      '.gggggg.',
      '.gkggkg.',
      '.gkggkg.',
      '.gggggg.',
      '.gwwwwg.',
      '.gggggg.',
      '..g..g..',
      '..g..g..',
    ],
    { g: '#8FB3A3', k: INK.dusk, w: '#D7EBDF', y: INK.lamp },
  );

/* ---------- residents ---------- */

export interface Resident {
  art: Art;
  /** The two eyes you see before the light comes on: top left corners, in pixels. */
  eyes: { at: [number, number][]; w: number; h: number; color: string; pupil: [number, number] | null };
  /** What they say when they find the switch. */
  line: string;
  blink: string;
}

export const residents = {
  owl: (): Resident => ({
    art: sprite(
      [
        '.b.......b.',
        '.bbbbbbbbb.',
        'bbyyybyyybb',
        'bbykybykybb',
        'bbyyybyyybb',
        'bbbbbobbbbb',
        'bwcccccccwb',
        'bwcccccccwb',
        '.bbcccccbb.',
        '...o...o...',
      ],
      { b: '#9A6A4F', w: '#7C5340', y: INK.lamp, k: INK.pupil, o: '#E8893A', c: '#EBD3AE' },
    ),
    eyes: { at: [[2, 2], [6, 2]], w: 3, h: 3, color: INK.lamp, pupil: [1, 1] },
    line: 'let me get the light',
    blink: '#7C5340',
  }),
  bunny: (): Resident => ({
    art: sprite(
      [
        '..bb...bb..',
        '..bp...pb..',
        '..bp...pb..',
        '.bbbbbbbbb.',
        'bbwwbbbwwbb',
        'bbwkbbbkwbb',
        'bbbbbnbbbbb',
        'bcbbbbbbbcb',
        '.bbcbbbcbb.',
        '..b.bbb.b..',
      ],
      { b: '#B7AFCB', c: '#D9D3E6', p: '#E7A6B5', w: '#FFFFFF', k: INK.pupil, n: '#E7A6B5' },
    ),
    eyes: { at: [[2, 4], [7, 4]], w: 2, h: 2, color: '#FFFFFF', pupil: [1, 1] },
    line: "oh! you're up. here you go",
    blink: '#9D94B5',
  }),
  raccoon: (): Resident => ({
    art: sprite(
      [
        '.g......g....',
        '.gg....gg....',
        '.gggggggg....',
        'gmmmggmmmg...',
        'gmwkmmkwmg...',
        'ggmmwwmmgg...',
        '.gwwnnwwg....',
        '..gggggg..mm.',
        '.gggccggg.gg.',
        '.gggccggggmm.',
        '..gg..gg..g..',
      ],
      { g: '#8C93A3', m: '#343A4A', w: '#F1F3F8', k: INK.pupil, n: INK.pupil, c: '#C3C9D6' },
    ),
    eyes: { at: [[2, 4], [6, 4]], w: 2, h: 1, color: '#F1F3F8', pupil: null },
    line: 'just looking after it!',
    blink: '#343A4A',
  }),
  spider: (): Resident => ({
    art: sprite(
      [
        '.....s.....',
        '.....s.....',
        '.l.l.s.l.l.',
        'l.lbbbbbl.l',
        '..bwwbwwb..',
        'l.bwkbkwb.l',
        '.lbbbbbbbl.',
        'l..bpppb..l',
        '...l...l...',
      ],
      { s: '#8B8FA0', l: '#6C5A86', b: '#8B76AB', w: '#FFFFFF', k: INK.pupil, p: '#E7A6B5' },
    ),
    eyes: { at: [[3, 4], [6, 4]], w: 2, h: 2, color: '#FFFFFF', pupil: [0, 1] },
    line: "mind the web, it isn't finished",
    blink: '#6C5A86',
  }),
  beaver: (): Resident => ({
    art: beaver(false),
    eyes: { at: [[2, 5], [7, 5]], w: 2, h: 2, color: '#FFFFFF', pupil: [1, 1] },
    line: 'come in, come in!',
    blink: '#6F4A33',
  }),
  mouse: (): Resident => ({
    art: sprite(
      [
        '.gg....gg....',
        'gppg..gppg...',
        'gppggggppg...',
        '.gggggggg....',
        '.gwwggwwg....',
        '.gwkggkwg....',
        '..ggnngg....t',
        '.gggggggg..t.',
        '.gggccggggt..',
        '..gg..gg.....',
      ],
      { g: '#A79A8C', p: '#E7A6B5', w: '#FFFFFF', k: INK.pupil, n: '#D1495B', c: '#CFC4B6', t: '#E7A6B5' },
    ),
    eyes: { at: [[2, 4], [6, 4]], w: 2, h: 2, color: '#FFFFFF', pupil: [1, 1] },
    line: 'a visitor! one second',
    blink: '#8A7D70',
  }),
};

export function beaver(hat: boolean): Art {
  return sprite(
    [
      hat ? '..yyyyyy.....' : '.............',
      hat ? '.yyyyyyyy....' : '.b......b....',
      hat ? 'yyyyyyyyyy...' : 'bbbbbbbbbb...',
      '.bbbbbbbb....',
      '.bbbbbbbb....',
      '.bwwbbwwb....',
      '.bwkbbkwb....',
      '.bbbnnbbb....',
      '.bccccccb....',
      '..bcttcb.....',
      '.bbbbbbbb.dd.',
      '.bbccccbb.ddd',
      '.bbccccbbdddd',
      '..bb..bb..dd.',
    ],
    { y: INK.hat, b: '#8A5B3D', w: '#FFFFFF', k: INK.pupil, n: '#3A2418', c: '#C99C74', t: '#FFFDF5', d: '#5B3A28' },
  );
}

/* ---------- the cat that is `cat` ---------- */

export function cat(pose: 'walk1' | 'walk2' | 'sit' | 'read' | 'blink'): Art {
  const palette = { o: '#E39A54', d: '#B96F35', w: '#FFF3E0', k: INK.pupil, n: '#E7A6B5', g: '#F5F7FF', m: '#7A2E3A' };
  if (pose === 'walk1' || pose === 'walk2') {
    const legs = pose === 'walk1' ? ['..oo.oo.oo.oo.', '..o...o.o...o.'] : ['..oo.oo.oo.oo.', '...o.o...o.o..'];
    return sprite(
      [
        '.o...o........o.',
        'ooo.ooo......oo.',
        'ooooooo......o..',
        'okooko.o....oo..',
        'ooonoooooooooo..',
        'oowwwoodoodooo..',
        '.oooooodoodoo...',
        '..oooooooooo....',
        ...legs,
      ],
      palette,
    );
  }
  const face =
    pose === 'blink'
      ? ['.ooooooooo...', '.okkoookko...']
      : ['.ogggogggo...', '.ogkgogkgo...'];
  const mouth = pose === 'read' ? ['.owwwnwwwo...', '.owwmmmwwo...'] : ['.owwwnwwwo...', '.owwwwwwwo...'];
  return sprite(
    [
      '.o.......o...',
      '.oo.....oo...',
      '.ooododooo...',
      ...face,
      ...mouth,
      '..ooooooo....',
      '..owwwwwoo..o',
      '..owwwwwooo.o',
      '.oowwwwwoodoo',
      '.ooowwwooodo.',
      '.oo.ooo.oooo.',
    ],
    palette,
  );
}

/* ---------- you ---------- */

export interface Pose {
  /** 0 is a sleeping cursor, 1 is fully awake. */
  awake?: number;
  /** Walk cycle, in steps. Leave out to stand. */
  step?: number;
  look?: number;
  blink?: boolean;
  squash?: number;
  lean?: number;
  hat?: boolean;
  /** Size of one pixel in units. */
  px?: number;
  /** Where the hat is, above the head, while it is dropping on. */
  hatLift?: number;
}

/** The cursor. x is its middle, y is the ground under its feet. */
export function hero(g: Pen, x: number, y: number, pose: Pose = {}): void {
  const awake = pose.awake ?? 1;
  const full = pose.px ?? PX;
  const u = awake >= 1 ? full : 10 / 7 + (full - 10 / 7) * awake;
  const v = awake >= 1 ? full : 20 / 12 + (full - 20 / 12) * awake;
  const bit = (a: number, d: number, w: number, h: number, color: string) => {
    g.fillStyle = color;
    g.fillRect(x + (a - 3.5) * u, y + d * v, w * u + 0.2, h * v + 0.2);
  };
  g.save();
  if (pose.lean) {
    g.translate(x, y);
    g.rotate(pose.lean);
    g.translate(-x, -y);
  }
  if (awake > 0.15) {
    const phase = pose.step === undefined ? -1 : Math.floor(pose.step) & 3;
    const legs = phase === 1 ? [[1, 2], [5, 1]] : phase === 3 ? [[1, 1], [5, 2]] : [[2, 2], [4, 2]];
    for (const [a, h] of legs) bit(a, -2, 1, h, INK.cream);
  }
  const q = pose.squash ?? 0;
  g.translate(x, y - 2 * v);
  g.scale(1 + q, 1 - q);
  g.translate(-x, -y + 2 * v);
  bit(0, -12, 7, 10, INK.cream);
  if (awake > 0.5) {
    bit(0, -3, 7, 1, INK.shade);
    bit(0, -12, 1, 10, INK.shade);
  }
  if (awake > 0.2) {
    const l = Math.round(pose.look ?? 0);
    if (pose.blink) {
      bit(2 + l, -9, 1, 1, INK.shade);
      bit(4 + l, -9, 1, 1, INK.shade);
    } else {
      bit(2 + l, -10, 1, 2, INK.dusk);
      bit(4 + l, -10, 1, 2, INK.dusk);
    }
  }
  if (pose.hat && awake > 0.3) {
    const up = pose.hatLift ?? 0;
    bit(1, -15 - up, 5, 1, INK.hat);
    bit(0, -14 - up, 7, 1, INK.hat);
    bit(-1, -13 - up, 9, 1, '#D99A1E');
    bit(3, -15 - up, 1, 2, '#FFDB7A');
  }
  g.restore();
}

export function eyesInTheDark(stage: Stage, r: Resident, x: number, y: number, px = PX, alpha = 1): void {
  for (const [ex, ey] of r.eyes.at) {
    stage.rect(x + ex * px, y + ey * px, r.eyes.w * px, r.eyes.h * px, r.eyes.color, alpha);
    if (r.eyes.pupil) stage.rect(x + (ex + r.eyes.pupil[0]) * px, y + (ey + r.eyes.pupil[1]) * px, px, px, INK.pupil, alpha);
  }
}

/** Closes a resident's eyes for a moment. */
export function shutEyes(stage: Stage, r: Resident, x: number, y: number, px = PX): void {
  for (const [ex, ey] of r.eyes.at) stage.rect(x + ex * px, y + ey * px, r.eyes.w * px, r.eyes.h * px, r.blink);
}

export const padlock = (): Art =>
  sprite(['.www.', 'w...w', 'w...w', 'yyyyy', 'yykyy', 'yykyy', 'yyyyy'], { w: '#C9CDD6', y: INK.lamp, k: INK.dusk });

/** A file opened wide enough to read. The lines are only squiggles, the words come out of the cat. */
export function openPage(name: string): Art {
  const [page, ink] = name.startsWith('blueprint')
    ? ['#5B8DEF', '#C9DBFF']
    : name.startsWith('notes')
      ? ['#F7DC7C', '#C99A3B']
      : ['#F4F0E4', '#9AA7C4'];
  const g = sheet(24, 20);
  fill(g, 0, 0, 24, 20, page);
  fill(g, 0, 0, 24, 1, '#FFFFFF');
  fill(g, 20, 0, 4, 4, ink);
  if (name.startsWith('blueprint')) {
    fill(g, 3, 4, 14, 1, ink);
    fill(g, 3, 4, 1, 9, ink);
    fill(g, 16, 4, 1, 9, ink);
    fill(g, 3, 12, 14, 1, ink);
    fill(g, 6, 8, 3, 5, ink);
  } else [4, 7, 10, 13, 16].forEach((y, i) => fill(g, 3, y, [15, 18, 12, 17, 9][i], 1, ink));
  return g.canvas;
}
