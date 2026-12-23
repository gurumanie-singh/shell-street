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

const mirrored = new Map<Art, Art>();

/** The same picture, facing the other way. */
export function flip(art: Art): Art {
  const hit = mirrored.get(art);
  if (hit) return hit;
  const g = sheet(art.width, art.height);
  g.translate(art.width, 0);
  g.scale(-1, 1);
  g.drawImage(art, 0, 0);
  mirrored.set(art, g.canvas);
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
  /** Nothing on it yet. Only the folded corner has a colour. */
  blank: () => sprite(PAPER.map((r, y) => (y > 5 ? r.replaceAll('b', 'a') : r)), { a: '#F7F9FF', b: '#9AA7C4', k: INK.dusk }),
  ledger: () => sprite(PAPER, { a: '#E9DCC0', b: '#B5533F', k: INK.dusk }),
  letter: () => sprite(PAPER, { a: '#F6D3C4', b: '#D1495B', k: INK.dusk }),
  shy: () => sprite(PAPER, { a: '#8F86A8', b: '#6A6185', k: '#1F1830' }),
  photo: () => sprite(PAPER, { a: '#BFD4F2', b: '#5B6FA8', k: INK.dusk }),
  stars: () =>
    sprite(['aaaaa..', 'aasaab.', 'saaaabb', 'akaakaa', 'akaakas', 'aaaaaaa', 'asaasaa', 'aaaaaaa', 'aaasaaa', '.a...a.', '.a...a.'], { a: '#5468BC', b: '#A9B8F0', s: INK.glow, k: '#141A3A' }),
  receipt: () => sprite(['aaaaa', 'aaaaa', 'kaaka', 'kaaka', 'aaaaa', 'abbba', 'aaaaa', 'abbaa', 'aaaaa', 'abbba', 'a.a.a', '.a.a.'], { a: '#F5F1E6', b: '#A9A08C', k: INK.dusk }),
  crumbs: () => sprite(['.........', '...a..b..', '.........', '..aa.aaa.', '.akaaakaa', 'aakaaakab', '.abaaaba.', '..b..b...'], { a: '#E0A45C', b: '#B97C3A', k: INK.dusk }),
  cobweb: () =>
    sprite(['s....s....s', '.s...s...s.', '..sssssss..', '.s.s.s.s.s.', '.s..sss..s.', 'ssssksksss.', '.s..sss..s.', '.s.s.s.s.s.', '..sssssss..', '.s...s...s.', 's....s....s'], { s: '#C9CDD6', k: INK.dusk }),
  lens: () => sprite(['..ggggg..', '.gbbbbbg.', 'gbwbbbbbg', 'gbbkbkbbg', 'gbbkbkbbg', 'gbbbbbbbg', '.gbbbbbg.', '..ggggg..', '..g...g..', '..g...g..'], { g: '#D9B24C', b: '#A9DDE8', w: '#FFFFFF', k: INK.dusk }),
  oil: () => sprite(['...ggg...', '...g.....', '..ggggg..', '.gyyyyyg.', '.gykykyg.', '.gykykyg.', '.gyyyyyg.', '.gyyyyyg.', '.ggggggg.', '..g...g..'], { g: '#7D8C99', y: '#F2B632', k: INK.dusk }),
  wick: () => sprite(['..w..', '..w..', '.www.', '.kwk.', '.kwk.', '.www.', '.wbw.', '.www.', '.w.w.'], { w: '#F6EBD2', b: '#D8C7A0', k: INK.dusk }),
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

/** A file that has decided to leave. It keeps the colour it had as a sheet of paper. */
export const plane = (light = '#E9EDF7', dark = '#9AA7C4'): Art =>
  sprite(['a..........', 'aaaa.......', '.aaaaaaa...', '.aaaaaaaaaa', '..bbbaaaa..', '...bbb.....', '....b......'], { a: light, b: dark });

/** The two colours of a file, for the plane it folds into. */
export function colours(art: Art): [string, string] {
  const { data } = art.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, art.width, art.height);
  const seen = new Map<string, number>();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 255) continue;
    const c = `rgb(${data[i]},${data[i + 1]},${data[i + 2]})`;
    seen.set(c, (seen.get(c) ?? 0) + 1);
  }
  const [first, second] = [...seen].sort((a, b) => b[1] - a[1]).map(([c]) => c);
  return [first ?? '#E9EDF7', second ?? '#9AA7C4'];
}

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
  fox: (): Resident => ({
    art: fox(),
    eyes: { at: [[2, 5], [7, 5]], w: 2, h: 2, color: '#A9DDE8', pupil: [1, 1] },
    line: 'fine, one small light',
    blink: '#C9D3EC',
  }),
  bat: (): Resident => ({
    art: sprite(
      [
        '....f..f....',
        '...bbbbbb...',
        '.wwbbbbbbww.',
        'wwwbbbbbbwww',
        'wwwbccccbwww',
        'wwwbbbbbbwww',
        '.wbyybbyybw.',
        '..bykbbkyb..',
        '...bbnnbb...',
        '...bb..bb...',
      ],
      { b: '#8B6FA8', w: '#5E4A7A', c: '#B49BCB', f: '#C9A06A', y: '#FFFFFF', k: INK.pupil, n: '#3A2A4A' },
    ),
    eyes: { at: [[3, 6], [7, 6]], w: 2, h: 2, color: '#FFFFFF', pupil: [0, 1] },
    line: 'careful! this is a darkroom',
    blink: '#5E4A7A',
  }),
  elephant: (): Resident => ({
    art: elephant(),
    eyes: { at: [[5, 4], [10, 4]], w: 2, h: 2, color: '#FFFFFF', pupil: [1, 1] },
    line: 'I know the switch is here',
    blink: '#71849F',
  }),
  penguin: (): Resident => ({
    art: sprite(
      [
        '..bbbbbb..',
        '.bbbbbbbb.',
        '.bwwbbwwb.',
        '.bwkwwkwb.',
        '.bwwoowwb.',
        'bbbwoowbbb',
        'bbwwwwwwbb',
        'bbwwwwwwbb',
        'b.wwwwww.b',
        '.bwwwwwwb.',
        '..bbbbbb..',
        '..oo..oo..',
      ],
      { b: '#2B3658', w: '#F4F7FF', k: INK.pupil, o: '#E8893A' },
    ),
    eyes: { at: [[2, 2], [6, 2]], w: 2, h: 2, color: '#F4F7FF', pupil: [0, 1] },
    line: 'runway lights, on!',
    blink: '#2B3658',
  }),
  moth: (): Resident => ({
    art: sprite(
      [
        '...a.....a...',
        '....a...a....',
        'ww...bbb...ww',
        'wwwbbbbbbbwww',
        'wowwyybyywwow',
        'wwwwykbkywwww',
        '.wwwbbbbbwww.',
        '..ww.bbb.ww..',
        '.....bbb.....',
      ],
      { a: '#8A7D70', b: '#A08B74', w: '#E3D3B4', o: '#C98A5B', y: '#FFFFFF', k: INK.pupil },
    ),
    eyes: { at: [[4, 4], [7, 4]], w: 2, h: 2, color: '#FFFFFF', pupil: [1, 1] },
    line: 'oh! a lamp!',
    blink: '#8A7D70',
  }),
  crab: (): Resident => ({
    art: crab(),
    eyes: { at: [[9, 0], [13, 0]], w: 2, h: 2, color: '#FFFFFF', pupil: [1, 1] },
    line: 'wait, I only have claws',
    blink: '#B8462F',
  }),
  gull: (): Resident => ({
    art: sprite(
      [
        '..wwwww.....',
        '.wwwwwww....',
        '.wyywyyw....',
        '.wykwyko....',
        '.wwwwwooo...',
        '.wwwwwww....',
        'wwwwwwwggg..',
        'wwwwwwgggggg',
        'wwwwwwwgggkk',
        '.wwwwwwww...',
        '...o..o.....',
        '..oo.oo.....',
      ],
      { w: '#F6F7FB', y: '#F6DE8C', k: INK.pupil, o: '#E8893A', g: '#9AA7B8' },
    ),
    eyes: { at: [[2, 2], [5, 2]], w: 2, h: 2, color: '#F6DE8C', pupil: [1, 1] },
    line: "I wasn't eating anything",
    blink: '#C9CDD6',
  }),
  firefly: (): Resident => ({
    art: sprite(
      [
        '..a...a..',
        '...a.a...',
        '..ddddd..',
        '.dwwdwwd.',
        '.dwkdwkd.',
        'llddddddl',
        'lllyyylll',
        '.lyyyyyl.',
        '..yyyyy..',
        '...ggg...',
      ],
      { a: '#6A5A4A', d: '#5A4632', w: '#FFFFFF', k: INK.pupil, l: '#B9C7D6', y: INK.lamp, g: INK.glow },
    ),
    eyes: { at: [[2, 3], [5, 3]], w: 2, h: 2, color: '#FFFFFF', pupil: [1, 1] },
    line: "I've kept it warm for you",
    blink: '#3F2F20',
  }),
  chick: (): Resident => ({
    art: sprite(
      ['....y....', '..yyyyy..', '.yyyyyyy.', '.ywwywwy.', '.ywkywky.', 'yyyyoyyyy', 'dyyyyyyyd', '.yyyyyyy.', '..yyyyy..', '...o.o...'],
      { y: '#F6D860', d: '#D9B24C', w: '#FFFFFF', k: INK.pupil, o: '#E8893A' },
    ),
    eyes: { at: [[2, 3], [5, 3]], w: 2, h: 2, color: '#FFFFFF', pupil: [1, 1] },
    line: 'I just moved in!',
    blink: '#D9B24C',
  }),
  frog: (): Resident => ({
    art: sprite(
      ['.gg.....gg.', 'gwwg...gwwg', 'gwkg...gwkg', 'ggggggggggg', 'ggggggggggg', 'gmgggggggmg', 'ggmmmmmmmgg', '.glllllllg.', 'gg.lllll.gg', 'gg.gg.gg.gg'],
      { g: '#6FAF5C', l: '#CDE8A8', w: '#FFFFFF', k: INK.pupil, m: '#3F6B33' },
    ),
    eyes: { at: [[1, 1], [8, 1]], w: 2, h: 2, color: '#FFFFFF', pupil: [1, 1] },
    line: 'it smells of fresh paint',
    blink: '#4F8A40',
  }),
  hedgehog: (): Resident => ({
    art: sprite(
      ['..s.s.s.s..', '.sssssssss.', 'sSsssSsssSs', 'ssscccccsss', 'sscwwcwwcss', 'sscwkcwkcss', 'ssccccccccs', '.sscnnncss.', '..ccccccc..', '..cc...cc..'],
      { s: '#7A5A44', S: '#9A7A5E', c: '#EBD3AE', w: '#FFFFFF', k: INK.pupil, n: '#3A2418' },
    ),
    eyes: { at: [[3, 4], [6, 4]], w: 2, h: 2, color: '#FFFFFF', pupil: [1, 1] },
    line: 'nice walls! very sturdy',
    blink: '#C9A97C',
  }),
};

/** Nova. */
export function fox(): Art {
  return sprite(
    [
      '.w.......w......',
      '.ww.....ww......',
      '.wpw...wpw......',
      '.wwwwwwwww...ww.',
      'wwwwwwwwwww.wwwd',
      'wwbbwwwbbww.wwdd',
      'wwbkwwwbkww.wwdd',
      '.wwwwnwwww..wwdd',
      '..dwwwwwd..wwwd.',
      '..sssssss.wwwdd.',
      '.wwwwswwwwwwwd..',
      '.wwwwswwwwwwd...',
      '.wwwwwwwwwdd....',
      '.ww.....ww......',
    ],
    { w: '#F7F9FF', d: '#C2CDEA', p: '#E7A6B5', b: '#A9DDE8', k: INK.pupil, n: '#2B2140', s: '#5B8DEF' },
  );
}

/** Remy. */
export function elephant(): Art {
  return sprite(
    [
      '.....ggggggg.....',
      '.eee.ggggggg.eee.',
      'eeeeegggggggeeeee',
      'eppeegggggggeeppe',
      'eppegwwgggwwgeppe',
      'eppegwkgggwkgeppe',
      'eppeggggggggeeppe',
      '.eeeggggdgggeeee.',
      '..eegtggdggtgee..',
      '....gtggdggtg....',
      '...gggggdgggggg..',
      '..ggggggdggggggg.',
      '..gggggg.ddggggg.',
      '..ggg.gggg..gggg.',
      '..gll.......gll..',
    ],
    { g: '#93A8C6', d: '#71849F', e: '#7F95B4', p: '#D9A3B4', w: '#FFFFFF', k: INK.pupil, t: '#FFFDF5', l: '#E9E3D3' },
  );
}

/** The keeper of the lighthouse. */
export function crab(): Art {
  return sprite(
    [
      '.........ww..ww..',
      '...ssss..wk..wk..',
      '..sSSSSs..r...r..',
      '.sSssssSs.r...r..',
      'sSssSSssSsrrrrrr.',
      'sSsSssSssSrrrrrrr',
      'sSsSsSSssSrrkkkrr',
      'sSssSsssSsrrrrrrr',
      '.sSssSSSssrrrrrr.',
      '..sSSssss.RR...RR',
      '...sssss.RRRR.RRR',
      '..r..r..r.RR...RR',
    ],
    { s: '#EBC79A', S: '#C07F55', r: '#E2644A', R: '#F0866A', w: '#FFFFFF', k: INK.pupil },
  );
}

/** Carries things from one folder to the next, and new names to old files. */
export function ant(step = 0): Art {
  const legs = step % 2 ? ['...a..a...a.....', '...a...a...a....'] : ['....a..a..a.....', '...a..a....a....'];
  return sprite(
    [
      '..............aa',
      '.............a..',
      '..........bbbb..',
      '..aaaa...abbbbb.',
      '.aaaaaa.aaaawka.',
      '.aAAAAaaaaaawka.',
      '..aaaa.aaa.aaa..',
      ...legs,
    ],
    { a: '#C4573F', A: '#9A3F2D', b: '#5B8DEF', w: '#FFFFFF', k: INK.pupil },
  );
}

/** The hand that comes down for `touch`. The fingertip is at the bottom, near the left. */
export const hand = (): Art =>
  sprite(
    [
      '...kkkkkkkk.',
      '...kbbbbbbk.',
      '...kbbbbbbk.',
      '...kkkkkkkk.',
      '..khhhhhhhhk',
      '.khhhhhhhhhk',
      'khhhhhhhhhhk',
      'khkhhhhhhhhk',
      '.kkhhkhhkhhk',
      '..khhkhhkhhk',
      '..khhkkkkkk.',
      '..khhk......',
      '..khhk......',
      '..khhk......',
      '...kk.......',
    ],
    { k: '#1A1020', h: '#FFF6E0', b: '#5B8DEF' },
  );
/** Where the fingertip is in the picture above, in pixels. */
export const FINGERTIP: [number, number] = [4, 15];

/** Takes a picture of a file, and hands you another one. */
export const camera = (): Art =>
  sprite(
    [
      '...rr.....',
      '..cccccff.',
      'cccccccffc',
      'ccckkkcccc',
      'cckbbbkccc',
      'cckbwbkccc',
      'cckbbbkccc',
      'ccckkkcccc',
      'cddddddddc',
    ],
    { c: '#EDE6D6', d: '#3A3350', f: INK.lamp, k: '#3A3350', b: '#5B8DEF', w: '#FFFFFF', r: '#D1495B' },
  );

export const hammer = (down: boolean): Art =>
  down
    ? sprite(['mm.....', 'mmhhhhh', 'mmhhhhh', 'mm.....'], { m: '#9AA7B8', h: '#B5793F' })
    : sprite(['mmmmm', 'mmmmm', '..h..', '..h..', '..h..', '..h..'], { m: '#9AA7B8', h: '#B5793F' });

export const suitcase = (): Art => sprite(['..kk..', 'bbbbbb', 'bybbyb', 'bbbbbb', 'bbbbbb'], { b: '#A9774A', k: '#5B3A28', y: INK.lamp });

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

/** What you wear depends on who you are. */
export type Hat = 'builder' | 'beret' | 'aviator' | 'captain';
const HATS = new Map<string, Hat>([
  ['alex', 'builder'],
  ['nova', 'beret'],
  ['remy', 'aviator'],
  ['root', 'captain'],
]);
export const hatOf = (user: string): Hat | null => HATS.get(user) ?? null;

/** Each hat as blocks: left, height above the eyes' row, width, height and colour. */
const HAT_BLOCKS: Record<Hat, [number, number, number, number, string][]> = {
  builder: [
    [1, -15, 5, 1, INK.hat],
    [0, -14, 7, 1, INK.hat],
    [-1, -13, 9, 1, '#D99A1E'],
    [3, -15, 1, 2, '#FFDB7A'],
  ],
  beret: [
    [2, -16, 1, 1, '#A83445'],
    [0, -15, 7, 1, '#D1495B'],
    [-1, -14, 9, 1, '#D1495B'],
    [0, -13, 8, 1, '#A83445'],
  ],
  aviator: [
    [1, -14, 5, 1, '#8A5B3D'],
    [0, -13, 7, 1, '#8A5B3D'],
    [-1, -12, 1, 4, '#6F4A33'],
    [7, -12, 1, 4, '#6F4A33'],
    [0, -12, 7, 1, '#3A2418'],
    [1, -13, 2, 2, '#7CC6D6'],
    [4, -13, 2, 2, '#7CC6D6'],
  ],
  captain: [
    [0, -16, 7, 1, '#FFFFFF'],
    [-1, -15, 9, 1, '#FFFFFF'],
    [0, -14, 7, 1, '#2C3E73'],
    [3, -15, 1, 2, INK.lamp],
    [-1, -13, 9, 1, '#16203F'],
  ],
};

export interface Pose {
  /** 0 is a sleeping cursor, 1 is fully awake. */
  awake?: number;
  /** Walk cycle, in steps. Leave out to stand. */
  step?: number;
  look?: number;
  blink?: boolean;
  squash?: number;
  lean?: number;
  hat?: Hat | null;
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
    for (const [a, d, w, h, color] of HAT_BLOCKS[pose.hat]) bit(a, d - up, w, h, color);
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
export function openPage(name: string, empty = false): Art {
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
  } else if (!empty) [4, 7, 10, 13, 16].forEach((y, i) => fill(g, 3, y, [15, 18, 12, 17, 9][i], 1, ink));
  return g.canvas;
}
