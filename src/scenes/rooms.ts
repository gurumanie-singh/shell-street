// How each folder looks once its light is on. Sizes here are in fat pixels, not units.
// A folder with no entry of its own still gets a room, picked from its name.

import { INK, fill, sheet, type Pen } from './stage';
import { residents, type Art, type Resident } from './sprites';

type Prop = (g: Pen, x: number, floor: number, w: number) => void;

interface Look {
  wall: string;
  stripe: string;
  resident: () => Resident;
  left: { draw: Prop; w: number; narrow: number; perch: (r: Resident, w: number, floor: number) => [number, number] };
  right?: { draw: Prop; w: number };
  outdoors?: boolean;
  /** Anything special about the wall or the floor, painted before the furniture goes in. */
  extra?: (g: Pen, w: number, h: number, floor: number) => void;
}

export interface Room {
  art: Art;
  w: number;
  h: number;
  /** Where the floorboards start. Feet go a few pixels lower. */
  floor: number;
  feet: number;
  resident: Resident;
  perch: [number, number];
  /** The stretch of floor nobody else is using. */
  free: [number, number];
  /** Where that stretch starts when the resident is out at work. */
  clear: number;
  lamp: [number, number];
}

const BOOKS = ['#D1495B', '#EDAE49', '#66A182', '#F4E9CD', '#7C93E0'];

const shelf: Prop = (g, x, floor, w) => {
  const top = floor - 16;
  fill(g, x, top, w, 16, '#8A5A3C');
  fill(g, x + 1, top + 1, w - 2, 14, '#38231A');
  let seed = 11;
  for (const base of [top + 7, top + 15]) {
    let bx = x + 2;
    while (bx < x + w - 3) {
      seed = (seed * 73 + 41) % 997;
      const bw = 2 + (seed % 2);
      const bh = 3 + (seed % 3);
      if (seed % 8) fill(g, bx, base - bh, Math.min(bw, x + w - 2 - bx), bh, BOOKS[seed % 5]);
      bx += bw + (seed % 3 ? 0 : 1);
    }
    fill(g, x + 1, base, w - 2, 1, '#8A5A3C');
  }
};

const bed: Prop = (g, x, floor, w) => {
  fill(g, x, floor - 9, 2, 13, '#8A5A3C');
  fill(g, x + w - 2, floor - 4, 2, 8, '#8A5A3C');
  fill(g, x + 2, floor - 3, w - 4, 5, '#D1495B');
  fill(g, x + 2, floor - 3, w - 4, 1, '#E87585');
  for (let i = x + 5; i < x + w - 4; i += 5) fill(g, i, floor - 1, 2, 2, '#E87585');
  fill(g, x + 2, floor - 5, 7, 3, '#F4E9CD');
};

const crates: Prop = (g, x, floor, w) => {
  const crate = (cx: number, cy: number, cw: number, ch: number, arrow: boolean) => {
    fill(g, cx, cy, cw, ch, '#B5793F');
    fill(g, cx, cy, cw, 1, '#D9A066');
    fill(g, cx, cy + Math.floor(ch / 2), cw, 1, '#8F5B2C');
    if (arrow) {
      const m = cx + Math.floor(cw / 2);
      fill(g, m, cy + 2, 1, 5, INK.glow);
      fill(g, m - 2, cy + 5, 5, 1, INK.glow);
      fill(g, m - 1, cy + 6, 3, 1, INK.glow);
    }
  };
  const big = Math.min(14, w);
  crate(x, floor - 7, big, 9, true);
  if (w > 18) {
    crate(x + big + 1, floor - 4, w - big - 1, 7, false);
    fill(g, x + big + 4, floor - 7, 3, 3, '#7CC6D6');
    fill(g, x + big + 8, floor - 6, 2, 2, '#D1495B');
  }
};

const desk: Prop = (g, x, floor, w) => {
  fill(g, x, floor - 9, w, 2, '#A06B45');
  fill(g, x + 1, floor - 7, 2, 10, '#7A4E32');
  fill(g, x + w - 3, floor - 7, 2, 10, '#7A4E32');
  fill(g, x + 3, floor - 11, 8, 2, '#F4E9CD');
  fill(g, x + 4, floor - 13, 8, 2, '#FFFFFF');
  if (w > 18) {
    fill(g, x + w - 6, floor - 12, 3, 3, '#1A1020');
    fill(g, x + w - 5, floor - 15, 1, 3, '#F4E9CD');
  }
};

const bench: Prop = (g, x, floor, w) => {
  fill(g, x, floor - 7, w, 2, '#C08A55');
  fill(g, x + 1, floor - 5, 2, 8, '#8F5B2C');
  fill(g, x + w - 3, floor - 5, 2, 8, '#8F5B2C');
  fill(g, x + 3, floor - 9, 5, 2, '#9AA7B8');
  fill(g, x + 5, floor - 11, 1, 2, '#D1495B');
  if (w > 16) {
    fill(g, x + 10, floor - 8, 8, 1, '#E9DCC0');
    fill(g, x + 9, floor - 20, 1, 7, '#9AA7B8');
    fill(g, x + 8, floor - 22, 4, 2, '#D1495B');
    fill(g, x + 15, floor - 21, 5, 2, '#9AA7B8');
    fill(g, x + 17, floor - 19, 1, 6, '#8F5B2C');
  }
};

const cabinet: Prop = (g, x, floor, w) => {
  const cw = Math.min(w, 13);
  fill(g, x, floor - 16, cw, 19, '#7D8C99');
  for (let i = 0; i < 3; i++) {
    fill(g, x + 1, floor - 15 + i * 6, cw - 2, 5, '#93A3B1');
    fill(g, x + Math.floor(cw / 2) - 1, floor - 13 + i * 6, 3, 1, '#4C5A66');
  }
};

const streetlamp: Prop = (g, x, floor) => {
  fill(g, x + 5, floor - 20, 2, 24, '#5A6478');
  fill(g, x + 3, floor + 2, 6, 2, '#5A6478');
  fill(g, x + 3, floor - 26, 6, 1, '#5A6478');
  fill(g, x + 3, floor - 25, 6, 5, INK.lamp);
  fill(g, x + 4, floor - 24, 4, 3, INK.glow);
};

const plant =
  (thirsty: boolean): Prop =>
  (g, x, floor) => {
    fill(g, x + 1, floor - 3, 5, 6, '#C4573F');
    fill(g, x, floor - 4, 7, 1, '#D9705A');
    const [leaf, tip] = thirsty ? ['#8A9A55', '#A3B26B'] : ['#66A182', '#7DBB9A'];
    if (thirsty) {
      fill(g, x + 3, floor - 10, 1, 6, leaf);
      fill(g, x, floor - 10, 3, 1, tip);
      fill(g, x - 1, floor - 9, 1, 3, tip);
      fill(g, x + 4, floor - 11, 3, 1, leaf);
      fill(g, x + 7, floor - 10, 1, 4, leaf);
    } else {
      fill(g, x + 3, floor - 11, 1, 7, leaf);
      fill(g, x, floor - 10, 3, 2, leaf);
      fill(g, x + 4, floor - 12, 3, 2, tip);
      fill(g, x + 2, floor - 14, 2, 3, tip);
    }
  };

const boxes: Prop = (g, x, floor) => {
  fill(g, x, floor - 5, 9, 8, '#A9774A');
  fill(g, x, floor - 5, 9, 1, '#CE9B66');
  fill(g, x + 4, floor - 4, 1, 7, '#7F5630');
  fill(g, x + 2, floor - 9, 6, 4, '#C08A55');
  fill(g, x + 3, floor - 11, 2, 2, '#D9B24C');
};

const basket: Prop = (g, x, floor) => {
  fill(g, x + 1, floor - 3, 6, 6, '#7A6A94');
  fill(g, x, floor - 4, 8, 1, '#9486B0');
  fill(g, x + 2, floor - 6, 2, 2, '#F4E9CD');
  fill(g, x + 4, floor - 7, 3, 3, '#FFFFFF');
  fill(g, x - 3, floor + 1, 2, 2, '#F4E9CD');
};

const planks: Prop = (g, x, floor) => {
  ['#D9A066', '#B5793F', '#E0B98C'].forEach((c, i) => fill(g, x + i * 3, floor - 17 + i * 3, 2, 20 - i * 3, c));
};

/** Nova's telescope, pointing out of the roof. */
const telescope: Prop = (g, x, floor, w) => {
  const m = x + Math.floor(w / 2);
  for (let i = 0; i < 9; i++) {
    fill(g, m - 1 - Math.round(i * 0.7), floor - 5 + i, 1, 1, '#8F5B2C');
    fill(g, m + 1 + Math.round(i * 0.7), floor - 5 + i, 1, 1, '#8F5B2C');
    fill(g, m, floor - 5 + i, 1, 1, '#B5793F');
  }
  for (let i = 0; i < 12; i++) fill(g, m - 6 + i, floor - 6 - Math.round(i * 0.8), 3, 4, i % 11 > 8 ? '#F6DE8C' : i < 3 ? '#8F5B2C' : '#D9B24C');
  fill(g, m + 6, floor - 17, 4, 6, '#F6DE8C');
};

const bigCushion: Prop = (g, x, floor) => {
  fill(g, x, floor + 1, 9, 3, '#D1495B');
  fill(g, x + 1, floor, 7, 1, '#E87585');
};

/** Photos hung up to dry. */
const dryingLine: Prop = (g, x, floor, w) => {
  fill(g, x, floor - 21, w, 1, '#C9CDD6');
  const shades = ['#5B6FA8', '#D9B24C', '#66A182', '#D1495B'];
  for (let i = 0; i * 7 + 5 <= w; i++) {
    fill(g, x + 1 + i * 7, floor - 21, 1, 2, '#E0B98C');
    fill(g, x + i * 7, floor - 19, 5, 6, '#F4F0E4');
    fill(g, x + 1 + i * 7, floor - 18, 3, 3, shades[i % 4]);
  }
  fill(g, x, floor - 4, w - 4, 2, '#7A4E32');
  fill(g, x + 1, floor - 2, 2, 5, '#5B3A28');
  fill(g, x + w - 7, floor - 2, 2, 5, '#5B3A28');
  fill(g, x + 3, floor - 6, 7, 2, '#5B8DEF');
};

/** Everything Remy might still need one day. */
const heap: Prop = (g, x, floor, w) => {
  const rows = [w, w - 5, w - 11, w - 17];
  const colors = ['#B5793F', '#D1495B', '#7CC6D6', '#EDAE49', '#66A182', '#9486B0', '#E0B98C'];
  let n = 3;
  rows.forEach((r, i) => {
    for (let bx = 0; bx < r - 3; ) {
      n = (n * 73 + 41) % 997;
      const bw = Math.min(r - bx, 4 + (n % 4));
      fill(g, x + Math.floor((w - r) / 2) + bx, floor - 1 - i * 4, bw - 1, 4, colors[n % colors.length]);
      fill(g, x + Math.floor((w - r) / 2) + bx, floor - 1 - i * 4, bw - 1, 1, '#F4E9CD');
      bx += bw;
    }
  });
};

const rack: Prop = (g, x, floor, w) => {
  for (const y of [floor - 17, floor - 9, floor - 1]) fill(g, x, y, w, 1, '#9AA7B8');
  fill(g, x, floor - 17, 1, 21, '#7D8C99');
  fill(g, x + w - 1, floor - 17, 1, 21, '#7D8C99');
  const wings = ['#F4E9CD', '#EDAE49', '#7CC6D6', '#D1495B'];
  for (let i = 0; i * 9 + 8 < w; i++) {
    for (const [j, y] of [floor - 10, floor - 2].entries()) {
      const c = wings[(i + j * 2) % 4];
      fill(g, x + 2 + i * 9, y - 3, 6, 1, c);
      fill(g, x + 3 + i * 9, y - 2, 4, 1, c);
      fill(g, x + 4 + i * 9, y - 1, 1, 1, c);
    }
  }
};

const lid: Prop = (g, x, floor, w) => {
  fill(g, x, floor - 3, w, 6, '#C9925A');
  fill(g, x, floor - 4, w, 1, '#E0B98C');
  fill(g, x + 3, floor - 1, w - 6, 2, '#F4E9CD');
};

const wheel: Prop = (g, x, floor, w) => {
  const m = x + Math.floor(w / 2);
  const y = floor - 14;
  for (let a = 0; a < 40; a++) {
    const [c, s] = [Math.cos((a * Math.PI) / 20), Math.sin((a * Math.PI) / 20)];
    fill(g, Math.round(m + c * 6), Math.round(y + s * 6), 2, 2, '#B5793F');
    if (a % 5 === 0) for (let r = 2; r < 9; r++) fill(g, Math.round(m + c * r), Math.round(y + s * r), 1, 1, '#8F5B2C');
  }
  fill(g, m - 1, y - 1, 3, 3, '#D9B24C');
  fill(g, x, floor + 1, Math.min(w, 13), 3, '#7D8C99');
};

const barrels: Prop = (g, x, floor, w) => {
  for (let i = 0; i * 9 + 8 <= w; i++) {
    fill(g, x + i * 9, floor - 7, 8, 11, '#A9774A');
    fill(g, x + i * 9 + 1, floor - 8, 6, 1, '#CE9B66');
    fill(g, x + i * 9, floor - 5, 8, 1, '#5B3A28');
    fill(g, x + i * 9, floor + 1, 8, 1, '#5B3A28');
  }
};

/** The great lamp of the lighthouse, waiting for its parts. */
const lampStand: Prop = (g, x, floor, w) => {
  const m = x + Math.floor(w / 2);
  fill(g, m - 6, floor + 1, 13, 3, '#7D8C99');
  fill(g, m - 3, floor - 5, 7, 6, '#9AA7B8');
  fill(g, m - 5, floor - 7, 11, 2, '#C9CDD6');
  for (const dx of [-5, 5]) fill(g, m + dx, floor - 17, 1, 10, '#D9B24C');
  fill(g, m - 5, floor - 18, 11, 1, '#D9B24C');
  fill(g, m - 3, floor - 20, 7, 2, '#D9B24C');
};

const table: Prop = (g, x, floor, w) => {
  fill(g, x, floor - 6, w, 2, '#F4F0E4');
  for (let i = 0; i < w; i += 4) fill(g, x + i, floor - 4, 2, 2, '#F4F0E4');
  fill(g, x + 2, floor - 4, 1, 7, '#7A4E32');
  fill(g, x + w - 3, floor - 4, 1, 7, '#7A4E32');
  // A cake, and something to drink.
  const c = x + Math.floor(w / 2) - 4;
  fill(g, c, floor - 10, 9, 4, '#E7A6B5');
  fill(g, c, floor - 11, 9, 1, '#FFF6E0');
  for (const dx of [2, 4, 6]) {
    fill(g, c + dx, floor - 13, 1, 2, '#7CC6D6');
    fill(g, c + dx, floor - 14, 1, 1, INK.lamp);
  }
};

const balloons: Prop = (g, x, floor) => {
  for (const [dx, y, c] of [[0, 18, '#D1495B'], [5, 21, '#EDAE49'], [3, 14, '#5B8DEF']] as [number, number, string][]) {
    fill(g, x + dx, floor - y, 4, 4, c);
    fill(g, x + dx + 1, floor - y + 4, 2, 1, c);
    fill(g, x + dx + 1, floor - y + 1, 1, 1, '#FFFFFF');
    for (let i = floor - y + 5; i < floor + 2; i++) fill(g, x + 3 + (i % 5 === 0 ? 1 : 0), i, 1, 1, '#C9CDD6');
  }
};

/** Little flags on a string. */
const bunting = (g: Pen, w: number): void => {
  const flags = ['#D1495B', '#EDAE49', '#66A182', '#7CC6D6', '#E7A6B5'];
  for (let x = 0; x < w; x++) fill(g, x, 1 + Math.round(2.5 * Math.sin((x / 22) * Math.PI) ** 2), 1, 1, '#F4E9CD');
  for (let x = 2, i = 0; x < w - 4; x += 6, i++) {
    const y = 2 + Math.round(2.5 * Math.sin((x / 22) * Math.PI) ** 2);
    fill(g, x, y, 4, 1, flags[i % 5]);
    fill(g, x, y + 1, 3, 1, flags[i % 5]);
    fill(g, x + 1, y + 2, 1, 1, flags[i % 5]);
  }
};

const starry = (g: Pen, w: number, _h: number, floor: number): void => {
  let n = 11;
  for (let i = 0; i < w / 4; i++) {
    n = (n * 73 + 41) % 997;
    fill(g, n % w, ((n * 57 + 13) % 997) % (floor - 2), 1, 1, i % 4 ? '#8C9BD8' : '#FFF1C9');
  }
};

const clouds = (g: Pen, w: number): void => {
  for (let x = 6, i = 0; x < w - 10; x += 27, i++) {
    const y = i % 2 ? 6 : 11;
    fill(g, x + 2, y, 6, 1, '#7FA8C9');
    fill(g, x, y + 1, 11, 2, '#7FA8C9');
  }
};

/** Rough blocks of stone. */
const stones =
  (seam: string) =>
  (g: Pen, w: number, _h: number, floor: number): void => {
    for (let y = 0, row = 0; y < floor; y += 6, row++) {
      fill(g, 0, y, w, 1, seam);
      for (let x = row % 2 ? 4 : 10; x < w; x += 13) fill(g, x, y, 1, 6, seam);
    }
  };

const onTop =
  (drop: number) =>
  (r: Resident, w: number, floor: number): [number, number] => [Math.max(0, Math.round((w - r.art.width) / 2)), floor - drop - r.art.height];

const LOOKS = new Map<string, Look>([
  [
    '/home/player',
    {
      wall: '#4E3766',
      stripe: '#453059',
      resident: residents.bunny,
      left: { draw: bed, w: 27, narrow: 18, perch: (r, w, f) => [w - r.art.width - 2, f - 3 - r.art.height + 1] },
      right: { draw: plant(true), w: 8 },
    },
  ],
  [
    '/home/player/docs',
    {
      wall: '#1F5F6B',
      stripe: '#1B5560',
      resident: residents.owl,
      left: { draw: shelf, w: 27, narrow: 15, perch: onTop(16) },
      right: { draw: plant(false), w: 7 },
    },
  ],
  [
    '/home/player/docs/drafts',
    {
      wall: '#3D4A7A',
      stripe: '#36426D',
      resident: residents.spider,
      left: { draw: desk, w: 25, narrow: 15, perch: (r, w) => [Math.round((w - r.art.width) / 2) + 1, 0] },
      right: { draw: basket, w: 8 },
    },
  ],
  [
    '/home/player/downloads',
    {
      wall: '#7A3F3A',
      stripe: '#6D3733',
      resident: residents.raccoon,
      left: { draw: crates, w: 27, narrow: 14, perch: (r, _w, f) => [0, f - 7 - r.art.height] },
      right: { draw: boxes, w: 9 },
    },
  ],
  [
    '/home/alex',
    {
      wall: '#8A6A2F',
      stripe: '#7C5F29',
      resident: residents.beaver,
      left: { draw: bench, w: 24, narrow: 13, perch: (r, w, f) => [w - 3, f + 4 - r.art.height] },
      right: { draw: planks, w: 9 },
    },
  ],
  [
    '/home/alex/workshop',
    {
      wall: '#3F6B4F',
      stripe: '#386147',
      resident: residents.mouse,
      left: { draw: bench, w: 24, narrow: 13, perch: onTop(7) },
      right: { draw: planks, w: 9 },
    },
  ],
  [
    '/home',
    {
      wall: '#17203F',
      stripe: '#17203F',
      resident: residents.mouse,
      left: { draw: streetlamp, w: 12, narrow: 12, perch: (r, w, f) => [w, f + 4 - r.art.height] },
      outdoors: true,
    },
  ],
  [
    '/',
    {
      wall: '#17203F',
      stripe: '#17203F',
      resident: residents.owl,
      left: { draw: streetlamp, w: 12, narrow: 12, perch: (r, w, f) => [w, f + 4 - r.art.height] },
      outdoors: true,
    },
  ],
  [
    '/etc',
    {
      wall: '#4F5D57',
      stripe: '#47544E',
      resident: residents.mouse,
      left: { draw: cabinet, w: 13, narrow: 13, perch: onTop(16) },
      right: { draw: plant(false), w: 7 },
    },
  ],
  [
    '/home/alex/party',
    {
      wall: '#A8505F',
      stripe: '#9A4655',
      resident: residents.chick,
      left: { draw: table, w: 24, narrow: 14, perch: (r, w, f) => [w - 1, f + 4 - r.art.height] },
      right: { draw: balloons, w: 9 },
      extra: bunting,
    },
  ],
  [
    '/home/nova',
    {
      wall: '#2B3570',
      stripe: '#2B3570',
      resident: residents.fox,
      left: { draw: telescope, w: 22, narrow: 14, perch: (r, w, f) => [w - 2, f + 4 - r.art.height] },
      right: { draw: bigCushion, w: 9 },
      extra: starry,
    },
  ],
  [
    '/home/nova/album',
    {
      wall: '#5E2430',
      stripe: '#532029',
      resident: residents.bat,
      left: { draw: dryingLine, w: 27, narrow: 14, perch: (_r, w) => [w + 1, 1] },
      right: { draw: boxes, w: 9 },
    },
  ],
  [
    '/home/remy',
    {
      wall: '#3E6E96',
      stripe: '#3E6E96',
      resident: residents.elephant,
      left: { draw: heap, w: 25, narrow: 12, perch: (r, w, f) => [w - 4, f + 4 - r.art.height] },
      right: { draw: boxes, w: 9 },
      extra: clouds,
    },
  ],
  [
    '/home/remy/hangar',
    {
      wall: '#4F6470',
      stripe: '#475A65',
      resident: residents.penguin,
      left: { draw: rack, w: 28, narrow: 11, perch: (r, w, f) => [w - 1, f + 4 - r.art.height] },
      right: { draw: crates, w: 13 },
    },
  ],
  [
    '/home/remy/shoebox',
    {
      wall: '#B98A5A',
      stripe: '#B08152',
      resident: residents.moth,
      left: { draw: lid, w: 22, narrow: 15, perch: onTop(4) },
    },
  ],
  [
    '/root',
    {
      wall: '#5B6675',
      stripe: '#5B6675',
      resident: residents.crab,
      left: { draw: wheel, w: 20, narrow: 12, perch: (r, w, f) => [w - 3, f + 4 - r.art.height] },
      right: { draw: barrels, w: 9 },
      extra: stones('#4F5A68'),
    },
  ],
  [
    '/root/stores',
    {
      wall: '#6B5A45',
      stripe: '#6B5A45',
      resident: residents.gull,
      left: { draw: barrels, w: 26, narrow: 17, perch: onTop(8) },
      right: { draw: boxes, w: 9 },
      extra: stones('#5A4B39'),
    },
  ],
  [
    '/root/lamp',
    {
      wall: '#3B4658',
      stripe: '#3B4658',
      resident: residents.firefly,
      left: { draw: lampStand, w: 20, narrow: 13, perch: (r, w, f) => [Math.round((w - r.art.width) / 2), f - 16] },
      right: { draw: barrels, w: 9 },
      extra: stones('#313B4B'),
    },
  ],
]);

const FALLBACK: [string, string][] = [
  ['#5B3F5E', '#523855'],
  ['#2F5D62', '#295357'],
  ['#6B4B32', '#60432C'],
  ['#38507A', '#32486E'],
  ['#5A6135', '#50572F'],
];

/** What a folder looks like inside. Every name a player can think of gets a room. */
export function lookOf(path: string): Look {
  const known = LOOKS.get(path);
  if (known) return known;
  let n = 7;
  for (const c of path) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  const [wall, stripe] = FALLBACK[n % FALLBACK.length];
  const props = [shelf, crates, desk];
  const draw = props[(n >>> 3) % props.length];
  // Whoever moves in depends on the name, so the same folder always has the same neighbour.
  const newcomers = [residents.mouse, residents.frog, residents.hedgehog];
  return {
    wall,
    stripe,
    resident: newcomers[(n >>> 6) % newcomers.length],
    left: { draw, w: 24, narrow: 14, perch: onTop(draw === shelf ? 16 : draw === crates ? 7 : 9) },
    right: { draw: plant(false), w: 7 },
  };
}

const made = new Map<string, Room>();

/** Paints a folder's room. `furnish` leaves the furniture out when there's no space for it. */
export function roomFor(path: string, w: number, h: number, furnish: 'full' | 'narrow' | 'none'): Room {
  const key = `${path}|${w}|${h}|${furnish}`;
  const hit = made.get(key);
  if (hit) return hit;

  const look = lookOf(path);
  const g = sheet(w, h);
  const floor = h - 7;
  fill(g, 0, 0, w, h, look.wall);
  if (look.outdoors) {
    let n = path.length * 7 + 5;
    for (let i = 0; i < w / 5; i++) {
      n = (n * 73 + 41) % 997;
      const m = (n * 57 + 13) % 997;
      fill(g, n % w, m % Math.max(1, floor - 6), 1, 1, i % 3 ? '#6E7BA8' : '#FFFFFF');
    }
    fill(g, 0, floor, w, h - floor, '#3A4358');
    fill(g, 0, floor, w, 1, '#58647F');
    for (let x = 3; x < w; x += 12) fill(g, x, floor + 4, 6, 1, '#58647F');
  } else {
    for (let x = 4; x < w; x += 9) fill(g, x, 0, 1, floor, look.stripe);
    look.extra?.(g, w, h, floor);
    fill(g, 0, floor, w, h - floor, '#8F5E3E');
    fill(g, 0, floor, w, 1, '#B07A52');
    fill(g, 0, floor + 3, w, 1, '#7A4D31');
    for (let x = 6; x < w; x += 17) {
      fill(g, x, floor + 1, 1, 2, '#7A4D31');
      fill(g, x + 8, floor + 4, 1, h, '#7A4D31');
    }
  }

  const resident = look.resident();
  const leftW = furnish === 'none' ? 0 : furnish === 'full' ? look.left.w : look.left.narrow;
  const lampX = Math.round(furnish === 'none' ? w / 2 : Math.max(leftW + 12, w * 0.5));
  const n = w > 100 ? 4 : 3;
  if (!look.outdoors) {
    fill(g, lampX, 0, 1, 1, INK.dusk);
    g.globalAlpha = 0.12;
    for (let y = 5; y < floor + 3; y++) {
      const spread = Math.round((y - 5) * 0.55);
      fill(g, lampX - n + 1 - spread, y, 2 * n - 1 + 2 * spread, 1, '#FFE9A8');
    }
    g.globalAlpha = 1;
    fill(g, lampX - n + 1, 1, 2 * n - 1, 1, '#F2A541');
    fill(g, lampX - n, 2, 2 * n + 1, 2, '#F2A541');
    fill(g, lampX - n + 1, 4, 2 * n - 1, 1, INK.glow);
  }

  let free: [number, number] = [2, w - 2];
  const clear = 3 + leftW;
  let perch: [number, number] = [2, floor + 4 - resident.art.height];
  if (furnish !== 'none') {
    look.left.draw(g, 2, floor, leftW);
    const [px, py] = look.left.perch(resident, leftW, floor);
    perch = [2 + px, py];
    free = [2 + Math.max(leftW, px + resident.art.width - 2) + 1, w - 2];
  }
  if (furnish === 'full' && look.right) {
    look.right.draw(g, w - 3 - look.right.w, floor, look.right.w);
    free = [free[0], w - 4 - look.right.w];
  }

  const room: Room = { art: g.canvas, w, h, floor, feet: floor + 4, resident, perch, free, clear, lamp: [lampX, 4] };
  made.set(key, room);
  return room;
}

/** A door in the back wall, for a folder inside this one. */
export function doorArt(w = 11, h = 13, open = false): Art {
  const g = sheet(w, h);
  fill(g, 0, 0, w, h, INK.tan);
  fill(g, 1, 1, w - 2, h - 1, open ? '#120B1C' : INK.dusk);
  if (!open) fill(g, w - 3, Math.round(h * 0.55), 1, 1, INK.lamp);
  return g.canvas;
}
