// A small, honest model of a Linux filesystem: folders, files, owners and permissions.
// Nothing here knows about the game. It only answers the questions a real shell would ask.

export type ErrorCode = 'ENOENT' | 'ENOTDIR' | 'EACCES' | 'EISDIR';

export const ERROR_TEXT: Record<ErrorCode, string> = {
  ENOENT: 'No such file or directory',
  ENOTDIR: 'Not a directory',
  EACCES: 'Permission denied',
  EISDIR: 'Is a directory',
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
  text?: string;
  dir?: Record<string, Sprout | string>;
}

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
