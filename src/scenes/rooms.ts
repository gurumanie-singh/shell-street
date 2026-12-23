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

const onTop =
  (drop: number) =>
  (r: Resident, w: number, floor: number): [number, number] => [Math.max(0, Math.round((w - r.art.width) / 2)), floor - drop - r.art.height];

const LOOKS: Record<string, Look> = {
  '/home/player': {
    wall: '#4E3766',
    stripe: '#453059',
    resident: residents.bunny,
    left: { draw: bed, w: 27, narrow: 18, perch: (r, w, f) => [w - r.art.width - 2, f - 3 - r.art.height + 1] },
    right: { draw: plant(true), w: 8 },
  },
  '/home/player/docs': {
    wall: '#1F5F6B',
    stripe: '#1B5560',
    resident: residents.owl,
    left: { draw: shelf, w: 27, narrow: 15, perch: onTop(16) },
    right: { draw: plant(false), w: 7 },
  },
  '/home/player/docs/drafts': {
    wall: '#3D4A7A',
    stripe: '#36426D',
    resident: residents.spider,
    left: { draw: desk, w: 25, narrow: 15, perch: (r, w) => [Math.round((w - r.art.width) / 2) + 1, 0] },
    right: { draw: basket, w: 8 },
  },
  '/home/player/downloads': {
    wall: '#7A3F3A',
    stripe: '#6D3733',
    resident: residents.raccoon,
    left: { draw: crates, w: 27, narrow: 14, perch: (r, _w, f) => [0, f - 7 - r.art.height] },
    right: { draw: boxes, w: 9 },
  },
  '/home/alex': {
    wall: '#8A6A2F',
    stripe: '#7C5F29',
    resident: residents.beaver,
    left: { draw: bench, w: 24, narrow: 13, perch: (r, w, f) => [w - 3, f + 4 - r.art.height] },
    right: { draw: planks, w: 9 },
  },
  '/home/alex/workshop': {
    wall: '#3F6B4F',
    stripe: '#386147',
    resident: residents.mouse,
    left: { draw: bench, w: 24, narrow: 13, perch: onTop(7) },
    right: { draw: planks, w: 9 },
  },
  '/home': {
    wall: '#17203F',
    stripe: '#17203F',
    resident: residents.mouse,
    left: { draw: streetlamp, w: 12, narrow: 12, perch: (r, w, f) => [w, f + 4 - r.art.height] },
    outdoors: true,
  },
  '/': {
    wall: '#17203F',
    stripe: '#17203F',
    resident: residents.owl,
    left: { draw: streetlamp, w: 12, narrow: 12, perch: (r, w, f) => [w, f + 4 - r.art.height] },
    outdoors: true,
  },
  '/etc': {
    wall: '#4F5D57',
    stripe: '#47544E',
    resident: residents.mouse,
    left: { draw: cabinet, w: 13, narrow: 13, perch: onTop(16) },
    right: { draw: plant(false), w: 7 },
  },
};

const FALLBACK: [string, string][] = [
  ['#5B3F5E', '#523855'],
  ['#2F5D62', '#295357'],
  ['#6B4B32', '#60432C'],
  ['#38507A', '#32486E'],
  ['#5A6135', '#50572F'],
];

function lookOf(path: string): Look {
  const known = LOOKS[path];
  if (known) return known;
  let n = 7;
  for (const c of path) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  const [wall, stripe] = FALLBACK[n % FALLBACK.length];
  const props = [shelf, crates, desk];
  const draw = props[(n >> 3) % props.length];
  return {
    wall,
    stripe,
    resident: residents.mouse,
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

  const room: Room = { art: g.canvas, w, h, floor, feet: floor + 4, resident, perch, free, lamp: [lampX, 4] };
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
