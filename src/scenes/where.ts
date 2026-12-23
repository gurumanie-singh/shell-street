// pwd: the view pulls back from your folder to the house, the street and everything above it.
// Each step hands over its name, and the names line up into the path.

import { nameOf, say, talk, type Ctx } from './box';
import { hero } from './sprites';
import { CELL_H, CELL_W, INK, Stage, Timeline, hop, hump, mix, seg, smooth, swing, type Beat, type Point, type Scene } from './stage';
import { HOUSES, Town, type Camera, type Frame } from './town';

const QUESTION = 'where am I?';
const ROWS = 15;

interface Piece {
  name: string;
  /** Where the name starts in the printed path. */
  col: number;
  slash: boolean;
  camera: 0 | 1 | 2;
  at: (frame: Frame, cam: Camera) => Point;
  pop: Beat;
  fly: Beat;
}

export function whereScene(ctx: Ctx): Scene {
  const town = new Town(ctx);
  const path = ctx.cwd;
  const parts = path.split('/').filter(Boolean);
  const plot = town.plotOf(path);
  const house = town.houseOf(path);
  const width = ctx.cols * CELL_W;
  // The last row is kept for the path, so the picture is one row shorter.
  const canvas: Frame = { width, height: (ROWS - 1) * CELL_H };

  const wide = town.wide(canvas, 74);
  let near: Camera = wide;
  let mid: Camera = wide;
  if (plot && house) {
    near = { s: Math.min(4.5, (width - 24) / plot.w), cx: plot.x + plot.w / 2, cy: plot.y + plot.h / 2 - 2 };
    const { top, bottom } = town.extent(house);
    const s = Math.min(1.9, (canvas.height - 56) / (bottom - top));
    mid = { s, cx: house.x + house.w / 2, cy: (top + bottom) / 2 - 12 / s };
  }

  const T = new Timeline();
  const enter = { from: 0.1, to: 0.55, land: { x: 0, y: 0 } };
  T.end = 0.65;
  const ask = ctx.first ? T.next(talk(QUESTION), 0.05) : null;
  if (ask) T.wait(0.45);

  // A long way down shouldn't mean a long wait.
  const pace = Math.min(1, 4 / parts.length);
  const pieces: Piece[] = [];
  const moves: (Beat | null)[] = [null, null, null];
  let camera: 0 | 1 | 2 = plot ? 0 : 2;
  const goTo = (c: 0 | 1 | 2) => {
    if (c === camera) return;
    camera = c;
    moves[c] = T.next(c === 2 ? 1.15 : 0.95);
  };
  const add = (name: string, col: number, slash: boolean, at: Piece['at']) => {
    const pop = T.next(0.15 * pace, 0.05 * pace);
    const fly = T.next(0.45, 0.28 * pace);
    T.end = fly.from + 0.2 * pace;
    pieces.push({ name, col, slash, camera, at, pop, fly });
  };
  for (let n = parts.length; n >= 1; n--) {
    const here = '/' + parts.slice(0, n).join('/');
    const col = ('/' + parts.slice(0, n - 1).join('/') + (n > 1 ? '/' : '')).length;
    const slash = n < parts.length;
    const spot = town.plotOf(here);
    if (spot && house) {
      const isHouse = here === house.path;
      if (isHouse || n < parts.length) goTo(1);
      add(nameOf(here), col, slash, (stage, cam) => {
        const [x, y] = town.toStage(stage, cam, spot.x + spot.w / 2, isHouse ? house.top : spot.y - 2);
        return { x, y: Math.max(2, y - (isHouse ? 22 : 10)) };
      });
    } else {
      goTo(2);
      if (here === '/home') {
        add('home', col, slash, (stage, cam) => {
          const [a] = town.toStage(stage, cam, HOUSES[0].x + HOUSES[0].w / 2, 0);
          const [b] = town.toStage(stage, cam, HOUSES[HOUSES.length - 1].x + HOUSES[HOUSES.length - 1].w / 2, 0);
          return { x: (a + b) / 2, y: 30 };
        });
      } else {
        const stand = town.footing(here);
        add(nameOf(here), col, slash, (stage, cam) => {
          const [x, y] = town.toStage(stage, cam, stand.x, stand.y);
          return { x, y: y - 50 };
        });
      }
    }
  }
  goTo(2);
  add('/', 0, false, () => ({ x: 0, y: 4 }));
  T.end = pieces[pieces.length - 1].fly.to;
  T.wait(0.3);

  const camAt = (t: number): Camera => {
    const blend = (a: Camera, b: Camera, k: number): Camera => {
      if (k <= 0) return a;
      if (k >= 1) return b;
      const s = Math.exp(mix(Math.log(a.s), Math.log(b.s), k));
      // Keep the zoom centred: move in step with how much the picture has shrunk.
      const p = a.s === b.s ? k : (a.s - s) / (a.s - b.s);
      return { s, cx: mix(a.cx, b.cx, p), cy: mix(a.cy, b.cy, p) };
    };
    const first = blend(near, mid, moves[1] ? swing(moves[1].at(t)) : 0);
    return blend(first, wide, moves[2] ? swing(moves[2].at(t)) : plot ? 0 : 1);
  };

  const stand = town.footing(path);
  const landing = town.toStage(canvas, camAt(0), stand.x, stand.y);
  enter.land = { x: landing[0], y: landing[1] };
  const leaving = town.toStage(canvas, camAt(T.end), stand.x, stand.y);

  return {
    cols: ctx.cols,
    rows: ROWS,
    end: T.end,
    enter,
    exit: { x: leaving[0], y: leaving[1] },
    hat: ctx.hat,
    settles: true,
    label: `The view pulls back from ${nameOf(path)} to the whole street, and the names line up as ${path}.`,
    draw(stage: Stage, t: number): void {
      const { g } = stage;
      const cam = camAt(t);
      const outer = moves[2] ? moves[2].at(t) : 1;
      const picture = new Stage(g, stage.cols, ROWS - 1);
      g.save();
      g.beginPath();
      g.rect(0, 0, width, canvas.height);
      g.clip();
      town.draw(picture, cam, { t, only: house, others: smooth(seg(outer, 0.15, 0.75)), stars: 0.35 + 0.65 * outer, ground: plot ? seg(cam.s, 4.4, 2.6) + (cam.s < 2.6 ? 1 : 0) : 1 });

      const homePiece = pieces.find((p) => p.name === 'home' && p.camera === 2);
      const rootPiece = pieces[pieces.length - 1];
      const mine = pieces.find((p) => house && p.name === house.name && p.camera === 1);
      const tree = outer > 0.9 ? town.tree(picture, cam, {
        names: seg(outer, 0.9, 1),
        home: smooth(seg(t, (homePiece ?? rootPiece).pop.from, (homePiece ?? rootPiece).pop.to + 0.2)),
        root: smooth(seg(t, rootPiece.pop.from, rootPiece.pop.to + 0.2)),
        bright: house?.name,
      }) : null;

      for (const p of pieces) {
        const pop = p.pop.at(t);
        const outside = !plot && p.name !== '/' && p !== homePiece;
        if (pop <= 0 || (p.fly.at(t) > 0 && !outside)) continue;
        if (p.name === '/' || p === homePiece) continue;
        const spot = p.at(picture, cam);
        stage.centred(p.name, spot.x, spot.y - hump(pop) * 6, { color: INK.folder, solid: true });
      }
      if (mine && mine.fly.at(t) > 0 && outer < 0.9) {
        const spot = mine.at(picture, cam);
        stage.centred(mine.name, spot.x, spot.y, { color: INK.folder, solid: true, alpha: 1 - seg(outer, 0.1, 0.5) });
      }

      if (t >= enter.to) {
        const [x, y] = town.toStage(picture, cam, stand.x, stand.y);
        const curious = ask && t > ask.to && t < ask.to + 0.45;
        hero(g, x, y, {
          px: Math.max(1.15, cam.s),
          hat: ctx.hat,
          squash: hump(seg(t, enter.to, enter.to + 0.15)) * 0.16,
          look: curious ? (t < ask.to + 0.22 ? -1 : 1) : 0,
          blink: t % 2.9 > 2.78,
        });
        if (ask && t < ask.to + 0.45) say(stage, QUESTION, x, y - 86, ask.at(t));
      }
      g.restore();

      // Once it's done, the real output takes over the last row.
      if (t >= T.end) return;
      const row = canvas.height;
      for (const p of pieces) {
        const k = p.fly.at(t);
        if (k <= 0) continue;
        const done = k >= 1;
        const from = p.name === '/' && tree ? tree.root : p === homePiece && tree ? tree.home : p.at(picture, camAt(p.fly.from));
        const to = { x: p.col * CELL_W + (p.name.length * CELL_W) / 2, y: row };
        const at = hop(from, to, swing(k), 16);
        const color = t > T.end - 0.15 ? INK.cream : INK.folder;
        stage.centred(p.name, at.x, at.y, { color, solid: !done });
        if (done && p.slash) stage.text('/', (p.col + p.name.length) * CELL_W, row, { color });
      }
    },
  };
}
