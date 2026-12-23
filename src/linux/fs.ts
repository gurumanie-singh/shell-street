// A small, honest model of a Linux filesystem: folders, files, owners and permissions.
// Nothing here knows about the game. It only answers the questions a real shell would ask.

export type ErrorCode = 'ENOENT' | 'ENOTDIR' | 'EACCES' | 'EISDIR' | 'EEXIST' | 'ENOTEMPTY' | 'EPERM' | 'EBUSY' | 'EINVAL' | 'ENOSPC' | 'ENAMETOOLONG';

export const ERROR_TEXT: Record<ErrorCode, string> = {
  ENOENT: 'No such file or directory',
  ENOTDIR: 'Not a directory',
  EACCES: 'Permission denied',
  EISDIR: 'Is a directory',
  EEXIST: 'File exists',
  ENOTEMPTY: 'Directory not empty',
  EPERM: 'Operation not permitted',
  EBUSY: 'Device or resource busy',
  EINVAL: 'Invalid argument',
  ENOSPC: 'No space left on device',
  ENAMETOOLONG: 'File name too long',
};

export class FsError extends Error {
  readonly code: ErrorCode;
  constructor(code: ErrorCode) {
    super(ERROR_TEXT[code]);
    this.code = code;
  }
}

interface Common {
  name: string;
  owner: string;
  mode: number;
  mtime: Date;
  parent: Dir;
  /** Part of the street itself. Linux keeps folders like this in place, even for root. */
  fixed?: boolean;
}

export interface File extends Common {
  kind: 'file';
  text: string;
}

export interface Dir extends Common {
  kind: 'dir';
  children: Map<string, Node>;
}

export type Node = File | Dir;
export type Access = 'read' | 'write' | 'enter';

const BIT: Record<Access, number> = { read: 4, write: 2, enter: 1 };

/** How the starting files are written down: a string is a file, an object is a folder. */
export interface Sprout {
  owner?: string;
  mode?: number;
  mtime?: string;
  fixed?: boolean;
  text?: string;
  dir?: Record<string, Sprout | string>;
}

/** How many files and folders the disk has space for. */
const DISK = 600;
/** The longest a name can be, and a whole path. Linux counts in bytes, so an emoji takes four. */
const LONGEST = { name: 255, path: 4095 };
const bytes = new TextEncoder();
export const tooLong = (text: string, what: 'name' | 'path'): boolean => bytes.encode(text).length > LONGEST[what];

export class FileSystem {
  readonly root: Dir;

  constructor(seed: Record<string, Sprout | string>, readonly born: Date) {
    const root = {
      kind: 'dir',
      name: '',
      owner: 'root',
      mode: 0o755,
      mtime: born,
      children: new Map(),
    } as unknown as Dir;
    root.parent = root;
    this.root = root;
    this.plant(root, seed);
  }

  private plant(into: Dir, seed: Record<string, Sprout | string>): void {
    for (const [name, raw] of Object.entries(seed)) {
      const s: Sprout = typeof raw === 'string' ? { text: raw } : raw;
      const common = {
        name,
        owner: s.owner ?? into.owner,
        mtime: s.mtime ? new Date(s.mtime) : this.born,
        parent: into,
        ...(s.fixed && { fixed: true }),
      };
      if (s.dir) {
        const dir: Dir = { ...common, kind: 'dir', mode: s.mode ?? 0o755, children: new Map() };
        into.children.set(name, dir);
        this.plant(dir, s.dir);
      } else {
        into.children.set(name, { ...common, kind: 'file', mode: s.mode ?? 0o644, text: s.text ?? '' });
      }
    }
  }

  /** Can this user do this? Groups are left out, so everyone who isn't the owner is "other". */
  can(user: string, node: Node, what: Access): boolean {
    if (user === 'root') return true;
    const shift = node.owner === user ? 6 : 0;
    return ((node.mode >> shift) & BIT[what]) !== 0;
  }

  /**
   * Walks a path one name at a time, the way the kernel does. Throws FsError.
   * `cd` works on the text of the path instead, so it can always step out of a folder: that's `logical`.
   */
  resolve(path: string, from: Dir, user: string, logical = false): Node {
    if (path === '') throw new FsError('ENOENT');
    if (tooLong(path, 'path')) throw new FsError('ENAMETOOLONG');
    let here: Node = path.startsWith('/') ? this.root : from;
    for (const part of path.split('/')) {
      if (part === '') continue;
      if (here.kind !== 'dir') throw new FsError('ENOTDIR');
      const dots = part === '.' || part === '..';
      if (!(logical && dots) && !this.can(user, here, 'enter')) throw new FsError('EACCES');
      if (part === '.') continue;
      if (part === '..') {
        here = here.parent;
        continue;
      }
      if (tooLong(part, 'name')) throw new FsError('ENAMETOOLONG');
      const next: Node | undefined = here.children.get(part);
      if (!next) throw new FsError('ENOENT');
      here = next;
    }
    if (path.endsWith('/') && here.kind !== 'dir') throw new FsError('ENOTDIR');
    return here;
  }

  /** Same as resolve, but answers null instead of throwing. */
  find(path: string, from: Dir, user: string): Node | null {
    try {
      return this.resolve(path, from, user);
    } catch {
      return null;
    }
  }

  dir(path: string): Dir {
    const node = this.resolve(path, this.root, 'root');
    if (node.kind !== 'dir') throw new FsError('ENOTDIR');
    return node;
  }

  /** Whatever is at a full path, or null. */
  at(path: string): Node | null {
    return this.find(path, this.root, 'root');
  }

  /** Is this still somewhere in the tree? */
  holds(node: Node): boolean {
    let here = node;
    while (here.parent !== here) {
      if (here.parent.children.get(here.name) !== here) return false;
      here = here.parent;
    }
    return here === this.root;
  }

  /** Puts something in a folder, taking the place of whatever had that name. */
  add(dir: Dir, name: string, node: Node, now: Date, space = DISK): void {
    if (count(this.root) + count(node) > space) throw new FsError('ENOSPC');
    node.name = name;
    node.parent = dir;
    dir.children.set(name, node);
    dir.mtime = now;
  }

  remove(node: Node, now: Date): void {
    node.parent.children.delete(node.name);
    node.parent.mtime = now;
  }
}

const count = (node: Node): number => (node.kind === 'file' ? 1 : [...node.children.values()].reduce((n, c) => n + count(c), 1));

export const newFile = (owner: string, text: string, now: Date): File => ({ kind: 'file', name: '', owner, mode: 0o644, mtime: now, text, parent: null as unknown as Dir });
export const newDir = (owner: string, now: Date): Dir => ({ kind: 'dir', name: '', owner, mode: 0o755, mtime: now, children: new Map(), parent: null as unknown as Dir });

/** A copy with everything in it. It belongs to whoever made it. */
export function clone(node: Node, owner: string, now: Date | null): Node {
  const copy: Node = node.kind === 'file' ? newFile(owner, node.text, now ?? node.mtime) : newDir(owner, now ?? node.mtime);
  copy.mode = node.mode;
  if (node.kind === 'dir' && copy.kind === 'dir') {
    for (const child of node.children.values()) {
      const c = clone(child, owner, now);
      c.name = child.name;
      c.parent = copy;
      copy.children.set(child.name, c);
    }
  }
  return copy;
}

/** Is `node` the folder itself, or anywhere inside it? */
export function within(node: Node, dir: Node): boolean {
  let here = node;
  while (here !== dir) {
    if (here.parent === here) return false;
    here = here.parent;
  }
  return true;
}

/** The full path of a node, starting from /. */
export function pathOf(node: Node): string {
  const parts: string[] = [];
  let here: Node = node;
  while (here.parent !== here) {
    parts.unshift(here.name);
    here = here.parent;
  }
  return '/' + parts.join('/');
}

export function subfolders(dir: Dir): Dir[] {
  return [...dir.children.values()].filter((n): n is Dir => n.kind === 'dir');
}

/** File names in the order `ls` shows them on an English system: letters first, dots and case ignored. */
export function byName(a: string, b: string): number {
  const key = (s: string) => s.replace(/[^\p{L}\p{N}]/gu, '');
  const [x, y] = [key(a), key(b)];
  return x.localeCompare(y, 'en', { sensitivity: 'base' }) || x.localeCompare(y, 'en') || a.length - b.length;
}
