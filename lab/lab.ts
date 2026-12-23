// A place to look at one scene, frame by frame, without playing up to it.
// It isn't part of the published site. Run `npm run dev` and open for example:
//
//   /lab/?run=ls docs&lit=~
//   /lab/?run=mkdir party&user=alex&lit=~&t=0.5,1,2
//   /lab/?run=cp star-map.txt spare-map.txt;mv untitled.txt album&user=nova
//   /lab/?scene=su&who=alex&ok=1&lit=~&cols=43
//
// run     commands to type, with ; in between. The last one is shown
// scene   or one of the scenes that don't belong to a command: see the list below
// lit     folders with the light on          known  folders whose door has been seen
// t       moments to show, in seconds        cols   how many letters wide the terminal is
// first=0 skip the long first-time version   k      zoom

import '../src/style.css';
import { Shell } from '../src/linux/shell';
import { ACCOUNTS, buildStreet } from '../src/linux/world';
import { scenesFor } from '../src/scenes/acting';
import type { Ctx } from '../src/scenes/box';
import { castScene } from './cast';
import { finaleScene } from '../src/scenes/finale';
import { knockScene } from '../src/scenes/knock';
import { lampScene } from '../src/scenes/lamp';
import { mapScene } from '../src/scenes/map';
import { partyScene } from '../src/scenes/party';
import { hatOf } from '../src/scenes/sprites';
import { FONT, FONT_WEIGHT, Stage, type Scene } from '../src/scenes/stage';
import { titleScene } from '../src/scenes/title';

const q = new URLSearchParams(location.search);
const user = q.get('user') ?? 'player';
const home = user === 'root' ? '/root' : `/home/${user}`;
const full = (p: string) => p.replace('~', home);
const set = (key: string, fallback = '') => new Set((q.get(key) ?? fallback).split(',').filter(Boolean).map(full));

const fs = buildStreet(new Date(Date.now() - 864e5));
const lit = set('lit');
const shell = new Shell(fs, ACCOUNTS, [{ user, cwd: full(q.get('cwd') ?? '~'), old: null, login: true }]);
const ctx = (): Ctx => ({
  fs,
  lit,
  known: new Set([...set('known', '~'), ...lit]),
  lamp: q.has('lamp'),
  cols: Number(q.get('cols') ?? 80),
  cwd: shell.now.cwd,
  user,
  hat: hatOf(user),
  first: q.get('first') !== '0',
});

const scenes = new Map<string, () => Scene>([
  ['su', () => knockScene(ctx(), q.get('who') ?? 'alex')],
  ['map', () => mapScene(ctx())],
  ['title', () => titleScene(ctx(), Number(q.get('rows') ?? 17), q.has('back'))],
  ['finale', () => finaleScene(ctx(), q.get('house') ?? 'player')],
  ['lamp', () => lampScene(ctx())],
  ['party', () => partyScene(ctx())],
  ['cast', () => castScene(ctx())],
]);

function pick(): Scene {
  const typed = q.get('run');
  if (typed) {
    const outs = typed.split(';').map((line) => shell.run(line));
    const playing = scenesFor(outs[outs.length - 1].act, ctx);
    if (!playing.length) throw new Error(`No scene for that: ${JSON.stringify(outs[outs.length - 1].lines)}`);
    return playing[Number(q.get('n') ?? 0)].scene;
  }
  const make = scenes.get(q.get('scene') ?? 'title');
  if (typeof make !== 'function') throw new Error(`There's no scene with that name. Try one of these: ${[...scenes.keys()].join(', ')}`);
  return make();
}

await document.fonts.load(`${FONT_WEIGHT} 20px ${FONT}`);
const scene = pick();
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
