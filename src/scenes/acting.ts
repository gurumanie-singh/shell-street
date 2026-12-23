// Decides which scenes act out a command. The game and the lab both ask here.

import type { Act } from '../linux/shell';
import type { Ctx } from './box';
import { buildScene } from './build';
import { moveScene } from './carry';
import { copyScene } from './copy';
import { flyScene } from './fly';
import { lookScene } from './look';
import { oopsScene } from './oops';
import { readScene } from './read';
import type { Scene } from './stage';
import { tapScene } from './tap';
import { unbuildScene } from './unbuild';
import { walkScene } from './walk';
import { whereScene } from './where';

export interface Playing {
  scene: Scene;
  /** 1 is the full performance. Higher is quicker. */
  rate: number;
}

/** `ctx` is asked for each kind of scene separately, because the first of each kind gets more time. */
export function scenesFor(act: Act, ctx: (kind: string) => Ctx): Playing[] {
  const once = (kind: string, make: (c: Ctx) => Scene, again: number | ((c: Ctx) => number)): Playing[] => {
    const c = ctx(kind);
    return [{ scene: make(c), rate: c.first ? 1 : typeof again === 'number' ? again : again(c) }];
  };
  switch (act.kind) {
    case 'pwd':
      return once('pwd', whereScene, 1.8);
    case 'ls':
      return act.folders.slice(0, 3).flatMap((f) => once('ls', (c) => lookScene(c, f.path, f.entries), (c) => (c.lit.has(f.path) ? 1.5 : 1.15)));
    case 'cd':
      return once('cd', (c) => walkScene(c, act.from, act.to), 1.45);
    case 'cat':
      return once('cat', (c) => readScene(c, act.files), 1.4);
    case 'mkdir':
      return once('mkdir', (c) => buildScene(c, act.made), 1.6);
    case 'touch':
      return once('touch', (c) => tapScene(c, act.made, act.woken), 1.5);
    case 'cp':
      return once('cp', (c) => copyScene(c, act.copies), 1.5);
    case 'mv':
      return once('mv', (c) => moveScene(c, act.moves), 1.45);
    case 'rm':
      return once('rm', (c) => flyScene(c, act.gone), 1.4);
    case 'rmdir':
      return once('rmdir', (c) => unbuildScene(c, act.gone), 1.5);
    case 'fail':
      return [{ scene: oopsScene(ctx('oops'), act.command, act.why, act.name), rate: 1.2 }];
  }
  return [];
}
