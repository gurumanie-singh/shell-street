// A place to look at one scene, frame by frame, without playing up to it.
// It isn't part of the published site. Run `npm run dev` and open for example:
//
//   /lab/?scene=ls&path=~/docs&lit=~
//   /lab/?scene=cd&from=~/docs&to=~/downloads&lit=~,~/docs&t=0.5,1,2
//   /lab/?scene=su&ok=1&lit=~&cols=43
//
// lit     folders with the light on          known  folders whose door has been seen
// t       moments to show, in seconds        cols   how many letters wide the terminal is
// first=0 skip the long first-time version   k      zoom

import '../src/style.css';
import type { ErrorCode } from '../src/linux/fs';
import { entriesOf } from '../src/linux/listing';
import { buildStreet } from '../src/linux/world';
import type { Ctx } from '../src/scenes/box';
import { finaleScene } from '../src/scenes/finale';
import { knockScene } from '../src/scenes/knock';
import { lookScene } from '../src/scenes/look';
import { mapScene } from '../src/scenes/map';
import { oopsScene } from '../src/scenes/oops';
import { readScene } from '../src/scenes/read';
import { FONT, FONT_WEIGHT, Stage, type Scene } from '../src/scenes/stage';
import { titleScene } from '../src/scenes/title';
import { walkScene } from '../src/scenes/walk';
import { whereScene } from '../src/scenes/where';

const q = new URLSearchParams(location.search);
const user = q.get('user') ?? 'player';
const full = (p: string) => p.replace('~', '/home/player');
const path = (key: string, fallback = '~') => full(q.get(key) ?? fallback);
const set = (key: string, fallback = '') => new Set((q.get(key) ?? fallback).split(',').filter(Boolean).map(full));

const fs = buildStreet(new Date(Date.now() - 864e5));
const lit = set('lit');
const ctx: Ctx = {
  fs,
  lit,
  known: new Set([...set('known', '~'), ...lit]),
  cols: Number(q.get('cols') ?? 80),
  cwd: path('cwd'),
  user,
  hat: user === 'alex',
  first: q.get('first') !== '0',
};

const scenes = new Map<string, () => Scene>([
  ['pwd', () => whereScene(ctx)],
  ['ls', () => lookScene(ctx, path('path'), entriesOf(fs.dir(path('path')), q.has('a') ? 'all' : 'none'))],
  ['cd', () => walkScene(ctx, path('from'), path('to', '~/docs'))],
  ['cat', () => readScene(ctx, path('path', '~/notes.txt').split('+').map(full))],
  ['su', () => knockScene(ctx, q.get('who') ?? 'alex')],
  ['oops', () => oopsScene(ctx, q.get('command') ?? 'cd', (q.get('why') ?? 'ENOENT') as ErrorCode, q.get('name') ?? 'dosc')],
  ['map', () => mapScene(ctx)],
  ['title', () => titleScene(ctx, Number(q.get('rows') ?? 17), q.has('back'))],
  ['finale', () => finaleScene(ctx)],
]);

await document.fonts.load(`${FONT_WEIGHT} 20px ${FONT}`);
const make = scenes.get(q.get('scene') ?? 'title');
if (typeof make !== 'function') throw new Error(`There's no scene with that name. Try one of these: ${[...scenes.keys()].join(', ')}`);
const scene = make();
if (q.has('ok')) scene.answer?.(q.get('ok') === '1');

const zoom = Number(q.get('k') ?? 1);
const times = q.get('t')?.split(',').map(Number) ?? Array.from({ length: 8 }, (_, i) => (scene.end * (i + 1)) / 8);
document.getElementById('about')!.textContent = `${scene.label} (${scene.end.toFixed(1)} seconds, ${scene.rows} rows)`;
for (const t of times) {
  const canvas = document.createElement('canvas');
  canvas.width = scene.cols * 10 * zoom;
  canvas.height = scene.rows * 20 * zoom;
  const stage = new Stage(canvas.getContext('2d')!, scene.cols, scene.rows);
  stage.begin(zoom);
  scene.draw(stage, Math.min(t, scene.end), t);
  const frame = document.createElement('figure');
  frame.style.margin = '0';
  frame.append(`${Math.min(t, scene.end).toFixed(2)}s`, canvas);
  document.getElementById('frames')!.append(frame);
}
document.body.dataset.ready = 'yes';
