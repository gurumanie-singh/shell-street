// What the player has changed on the street, written down small enough to keep between visits.
// Only the differences are stored, so new houses still show up in an old saved game.

import { newDir, newFile, type Dir, type FileSystem, type Node } from './fs';

/** Something that's gone, or something that's new or different. Without a text, it's a folder. */
export type Change = { gone: string } | { at: string; owner: string; mode: number; mtime: number; text?: string };

const note = (path: string, n: Node): Change => ({
  at: path,
  owner: n.owner,
  mode: n.mode,
  mtime: n.mtime.getTime(),
  ...(n.kind === 'file' && { text: n.text }),
});

const same = (a: Node, b: Node): boolean =>
  a.kind === b.kind &&
  a.owner === b.owner &&
  a.mode === b.mode &&
  a.mtime.getTime() === b.mtime.getTime() &&
  (a.kind === 'dir' || b.kind === 'dir' || a.text === b.text);

export function changes(was: FileSystem, is: FileSystem): Change[] {
  const out: Change[] = [];
  const add = (node: Node, path: string): void => {
    out.push(note(path, node));
    if (node.kind === 'dir') for (const c of node.children.values()) add(c, `${path}/${c.name}`);
  };
  const compare = (a: Dir, b: Dir, path: string): void => {
    for (const old of a.children.values()) {
      const now = b.children.get(old.name);
      if (now?.kind !== old.kind) out.push({ gone: `${path}/${old.name}` });
    }
    for (const now of b.children.values()) {
      const old = a.children.get(now.name);
      const here = `${path}/${now.name}`;
      if (old?.kind !== now.kind) add(now, here);
      else {
        if (!same(old, now)) out.push(note(here, now));
        if (old.kind === 'dir' && now.kind === 'dir') compare(old, now, here);
      }
    }
  };
  compare(was.root, is.root, '');
  return out;
}

export function apply(fs: FileSystem, list: Change[]): void {
  const times: [Node, number][] = [];
  for (const c of list) {
    const path = 'gone' in c ? c.gone : c.at;
    const cut = path.lastIndexOf('/');
    const dir = fs.at(path.slice(0, cut) || '/');
    // The street may have been rebuilt since. If the place is gone, so is the change.
    if (dir?.kind !== 'dir') continue;
    const name = path.slice(cut + 1);
    const old = dir.children.get(name);
    if ('gone' in c) {
      if (old && !old.fixed) fs.remove(old, dir.mtime);
      continue;
    }
    const kind = c.text === undefined ? 'dir' : 'file';
    let node = old;
    if (node?.kind !== kind) {
      if (node?.fixed) continue;
      node = kind === 'dir' ? newDir(c.owner, dir.mtime) : newFile(c.owner, '', dir.mtime);
      fs.add(dir, name, node, dir.mtime);
    }
    node.owner = c.owner;
    node.mode = c.mode;
    if (node.kind === 'file') node.text = c.text!;
    times.push([node, c.mtime]);
  }
  for (const [node, time] of times) node.mtime = new Date(time);
}

const PATH = /^(\/(?!\.{1,2}(\/|$))[^/\0]{1,255}){1,600}$/;

/** Saved games can be edited by hand, so nothing in them is taken on trust. */
export function isChange(v: unknown, users: string[]): v is Change {
  const c = v as Record<string, unknown> | null;
  if (typeof c !== 'object' || c === null) return false;
  if ('gone' in c) return typeof c.gone === 'string' && PATH.test(c.gone);
  return (
    typeof c.at === 'string' &&
    PATH.test(c.at) &&
    typeof c.owner === 'string' &&
    users.includes(c.owner) &&
    Number.isInteger(c.mode) &&
    (c.mode as number) >= 0 &&
    (c.mode as number) <= 0o7777 &&
    Number.isFinite(c.mtime) &&
    Math.abs(c.mtime as number) < 8e15 &&
    (c.text === undefined || typeof c.text === 'string')
  );
}
