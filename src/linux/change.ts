// The commands that change things: mkdir, touch, cp, mv, rm and rmdir. They follow GNU coreutils
// down to the order things are checked in, because that decides which complaint you get.

import { ERROR_TEXT, FsError, clone, newDir, newFile, pathOf, tooLong, within, type Dir, type FileSystem, type Node } from './fs';
import { plain, type Line } from './listing';
import { curly, quoted } from './quote';
import type { Act, Copied, Gone, Result, Trouble, Woken } from './shell';

/** What a command has to work with. */
export interface Bench {
  fs: FileSystem;
  cwd: Dir;
  user: string;
  now: Date;
  flags: Set<string>;
}

/** Collects what a command prints, and remembers the first thing that went wrong. */
class Report {
  private lines: Line[] = [];
  private status = 0;
  private failed: Act | null = null;
  constructor(private command: string) {}

  say(text: string): void {
    this.lines.push(plain(text));
  }

  /** `command: what: why`, or only `command: what` when the reason is already in there. */
  complain(what: string, error: unknown, name: string, node: Node | null = null): void {
    const why: Trouble = error instanceof FsError ? error.code : (error as Trouble);
    const text = why in ERROR_TEXT ? `: ${ERROR_TEXT[why as keyof typeof ERROR_TEXT]}` : '';
    this.say(`${this.command}: ${what}${text}`);
    this.status = 1;
    this.failed ??= { kind: 'fail', command: this.command, why, name, path: node && pathOf(node) };
  }

  done(act: Act | null): Result {
    return { lines: this.lines, status: this.status, act: act ?? this.failed ?? { kind: 'quiet' } };
  }
}

/** Typed without the names it needs. */
const alone = (command: string, what: string): Result => ({
  lines: [plain(`${command}: ${what}`), plain(`Try '${command} --help' for more information.`)],
  status: 1,
  act: { kind: 'game', command: 'alone', args: [command] },
});

interface Aim {
  /** The folder it's in, or would be in. */
  dir: Dir;
  name: string;
  node: Node | null;
  /** Typed with a slash at the end, which only suits a folder. */
  slash: boolean;
}

/** Works out where a path points, even if there's nothing there yet. */
function aim(at: Bench, path: string): Aim {
  if (path === '') throw new FsError('ENOENT');
  const slash = path.length > 1 && path.endsWith('/');
  const bare = path.replace(/\/+$/, '') || '/';
  const cut = bare.lastIndexOf('/');
  const name = bare.slice(cut + 1);
  if (name === '' || name === '.' || name === '..') {
    const node = at.fs.resolve(bare, at.cwd, at.user);
    return { dir: node.parent, name: node.name, node, slash };
  }
  const dir = cut < 0 ? at.cwd : at.fs.resolve(bare.slice(0, cut) || '/', at.cwd, at.user);
  if (dir.kind !== 'dir') throw new FsError('ENOTDIR');
  if (!at.fs.can(at.user, dir, 'enter')) throw new FsError('EACCES');
  if (tooLong(name, 'name') || tooLong(path, 'path')) throw new FsError('ENAMETOOLONG');
  return { dir, name, node: dir.children.get(name) ?? null, slash };
}

/** Adding to a folder, or taking from it, takes permission to write in it. */
function mayChange(at: Bench, dir: Dir, taking: Node | null = null): void {
  if (!at.fs.can(at.user, dir, 'write') || !at.fs.can(at.user, dir, 'enter')) throw new FsError('EACCES');
  // In a folder like /tmp everybody may add things, but you can only take away your own.
  if (taking && dir.mode & 0o1000 && ![taking.owner, dir.owner, 'root'].includes(at.user)) throw new FsError('EPERM');
  if (taking?.fixed) throw new FsError('EBUSY');
}

const lastPart = (path: string): string => path.replace(/\/+$/, '').split('/').pop()!;
const joined = (dir: string, name: string): string => (dir.endsWith('/') ? dir + name : `${dir}/${name}`);

/* ---------- making things ---------- */

export function mkdir(at: Bench, names: string[]): Result {
  if (!names.length) return alone('mkdir', 'missing operand');
  const out = new Report('mkdir');
  const made: string[] = [];
  const make = (dir: Dir, name: string, typed: string): Dir => {
    if (tooLong(name, 'name')) throw new FsError('ENAMETOOLONG');
    mayChange(at, dir);
    const node = newDir(at.user, at.now);
    at.fs.add(dir, name, node, at.now);
    made.push(pathOf(node));
    if (at.flags.has('v')) out.say(`mkdir: created directory ${quoted(typed)}`);
    return node;
  };
  /** -p makes every folder on the way there, and doesn't mind the ones that exist. */
  const makeAll = (path: string): void => {
    const parts = path.split('/').filter(Boolean);
    let here = path.startsWith('/') ? at.fs.root : at.cwd;
    let typed = path.startsWith('/') ? '/' : '';
    parts.forEach((part, i) => {
      typed += (i ? '/' : '') + part;
      try {
        const next = part === '.' ? here : part === '..' ? here.parent : here.children.get(part);
        if (next?.kind === 'file') throw new FsError(i === parts.length - 1 ? 'EEXIST' : 'ENOTDIR');
        here = next ?? make(here, part, typed);
      } catch (e) {
        throw Object.assign(e as Error, { typed });
      }
    });
  };
  for (const name of names) {
    try {
      if (at.flags.has('p') && name !== '') makeAll(name);
      else {
        const a = aim(at, name);
        if (a.node) throw new FsError('EEXIST');
        make(a.dir, a.name, name);
      }
    } catch (e) {
      out.complain(`cannot create directory ${curly((e as { typed?: string }).typed ?? name)}`, e, name);
    }
  }
  return out.done(made.length ? { kind: 'mkdir', made } : null);
}

export function touch(at: Bench, names: string[]): Result {
  if (!names.length) return alone('touch', 'missing file operand');
  const out = new Report('touch');
  const made: string[] = [];
  const woken: Woken[] = [];
  for (const name of names) {
    let node: Node | null = null;
    let doing = 'cannot touch';
    try {
      const a = aim(at, name);
      node = a.node;
      if (a.slash && node?.kind !== 'dir') {
        doing = 'setting times of';
        throw new FsError(node ? 'ENOTDIR' : 'ENOENT');
      }
      if (node) {
        if (![node.owner, 'root'].includes(at.user) && !at.fs.can(at.user, node, 'write')) throw new FsError('EACCES');
        woken.push({ path: pathOf(node), before: node.mtime });
        node.mtime = at.now;
      } else if (!at.flags.has('c')) {
        mayChange(at, a.dir);
        const file = newFile(at.user, '', at.now);
        at.fs.add(a.dir, a.name, file, at.now);
        made.push(pathOf(file));
      }
    } catch (e) {
      out.complain(`${doing} ${quoted(name)}`, e, name, node);
    }
  }
  return out.done(made.length + woken.length ? { kind: 'touch', made, woken } : null);
}

/* ---------- copying and moving ---------- */

/** With a name this long, cp and mv already give up when they look if it exists. */
const unlooked = (e: unknown): boolean => e instanceof FsError && e.code === 'ENAMETOOLONG';

/** What cp and mv have in common: some things to take, and one place to put them. */
function carry(command: 'cp' | 'mv', at: Bench, names: string[], one: (out: Report, node: Node, from: string, to: string) => void): Report | Result {
  if (!names.length) return alone(command, 'missing file operand');
  if (names.length === 1) return alone(command, `missing destination file operand after ${quoted(names[0])}`);
  const out = new Report(command);
  const sources = names.slice(0, -1);
  const target = names[names.length - 1];
  const place = at.fs.find(target, at.cwd, at.user);
  if (sources.length > 1 && place?.kind !== 'dir') {
    let why = new FsError('ENOTDIR');
    try {
      at.fs.resolve(target, at.cwd, at.user);
    } catch (e) {
      why = e as FsError;
    }
    out.complain(`target ${quoted(target)}`, why, target);
    return out;
  }
  for (const from of sources) {
    let node: Node;
    try {
      node = at.fs.resolve(from, at.cwd, at.user);
    } catch (e) {
      out.complain(`cannot stat ${quoted(from)}`, e, from);
      continue;
    }
    one(out, node, from, place?.kind === 'dir' ? joined(target, lastPart(from) || node.name) : target);
  }
  return out;
}

export function cp(at: Bench, names: string[]): Result {
  const copies: Copied[] = [];
  const deep = ['r', 'R', 'a'].some((f) => at.flags.has(f));
  const fresh = new Set<Node>();
  const time = at.flags.has('p') || at.flags.has('a') ? null : at.now;
  const copy = (out: Report, node: Node, from: string, to: string, top: boolean): void => {
    const making = node.kind === 'dir' ? 'directory' : 'regular file';
    let a: Aim;
    try {
      a = aim(at, to);
      if (a.slash && !a.node && node.kind === 'file') throw new FsError('ENOTDIR');
    } catch (e) {
      return out.complain(`${unlooked(e) ? 'cannot stat' : `cannot create ${making}`} ${quoted(to)}`, e, to);
    }
    if (a.node === node) return out.complain(`${quoted(from)} and ${quoted(to)} are the same file`, 'same', from, node);
    if (a.node && fresh.has(a.node)) return out.complain(`will not overwrite just-created ${quoted(to)} with ${quoted(from)}`, 'twice', from, node);
    if (node.kind === 'dir') {
      if (a.node?.kind === 'file') return out.complain(`cannot overwrite non-directory ${quoted(to)} with directory ${quoted(from)}`, 'clash', to, a.node);
      if (within(a.dir, node)) return out.complain(`cannot copy a directory, ${quoted(from)}, into itself, ${quoted(to)}`, 'inside', from, node);
    } else if (a.node?.kind === 'dir') return out.complain(`cannot overwrite directory ${quoted(to)} with non-directory`, 'clash', to, a.node);
    if (!at.fs.can(at.user, node, 'read')) {
      return out.complain(node.kind === 'dir' ? `cannot access ${quoted(from)}` : `cannot open ${quoted(from)} for reading`, new FsError('EACCES'), from, node);
    }
    const over = a.node !== null;
    let made: Node;
    try {
      if (a.node?.kind === 'file' && node.kind === 'file') {
        if (!at.fs.can(at.user, a.node, 'write')) throw new FsError('EACCES');
        a.node.text = node.text;
        a.node.mtime = time ?? node.mtime;
        made = a.node;
      } else if (a.node) made = a.node;
      else {
        mayChange(at, a.dir);
        made = node.kind === 'file' ? clone(node, at.user, time) : newDir(at.user, time ?? node.mtime);
        at.fs.add(a.dir, a.name, made, at.now);
      }
    } catch (e) {
      return out.complain(`cannot create ${making} ${quoted(to)}`, e, to, a.node);
    }
    fresh.add(made);
    if (at.flags.has('v')) out.say(`${quoted(from)} -> ${quoted(to)}`);
    if (top) copies.push({ from: pathOf(node), to: pathOf(made), node: made, over });
    if (node.kind === 'dir') for (const child of [...node.children.values()]) copy(out, child, joined(from, child.name), joined(to, child.name), false);
  };
  const out = carry('cp', at, names, (report, node, from, to) => {
    if (node.kind === 'dir' && !deep) report.complain(`-r not specified; omitting directory ${quoted(from)}`, 'omit', from, node);
    else copy(report, node, from, to, true);
  });
  return out instanceof Report ? out.done(copies.length ? { kind: 'cp', copies } : null) : out;
}

export function mv(at: Bench, names: string[]): Result {
  const moves: Copied[] = [];
  const fresh = new Set<Node>();
  const out = carry('mv', at, names, (report, node, from, to) => {
    let a: Aim;
    const cannot = `cannot move ${quoted(from)} to ${quoted(to)}`;
    try {
      a = aim(at, to);
      if (a.slash && node.kind === 'file' && a.node?.kind !== 'dir') throw new FsError('ENOTDIR');
    } catch (e) {
      return report.complain(unlooked(e) ? `cannot stat ${quoted(to)}` : cannot, e, to);
    }
    if (a.node === node) return report.complain(`${quoted(from)} and ${quoted(to)} are the same file`, 'same', from, node);
    if (a.node && fresh.has(a.node)) return report.complain(`will not overwrite just-created ${quoted(to)} with ${quoted(from)}`, 'twice', from, node);
    if (a.node?.kind === 'file' && node.kind === 'dir') return report.complain(`cannot overwrite non-directory ${quoted(to)} with directory ${quoted(from)}`, 'clash', to, a.node);
    if (a.node?.kind === 'dir' && node.kind === 'file') return report.complain(`cannot overwrite directory ${quoted(to)} with non-directory`, 'clash', to, a.node);
    if (node.kind === 'dir' && within(a.dir, node)) return report.complain(`cannot move ${quoted(from)} to a subdirectory of itself, ${quoted(to)}`, 'inside', from, node);
    try {
      mayChange(at, node.parent, node);
      mayChange(at, a.dir, a.node);
      if (a.node?.kind === 'dir' && a.node.children.size) {
        return report.complain(`cannot overwrite ${quoted(to)}`, new FsError('ENOTEMPTY'), to, a.node);
      }
      const was = pathOf(node);
      at.fs.remove(node, at.now);
      at.fs.add(a.dir, a.name, node, at.now);
      fresh.add(node);
      moves.push({ from: was, to: pathOf(node), node, over: a.node !== null });
      if (at.flags.has('v')) report.say(`renamed ${quoted(from)} -> ${quoted(to)}`);
    } catch (e) {
      report.complain(cannot, e, e instanceof FsError && !at.fs.can(at.user, a.dir, 'write') ? to : from, node);
    }
  });
  return out instanceof Report ? out.done(moves.length ? { kind: 'mv', moves } : null) : out;
}

/* ---------- taking things away ---------- */

export function rm(at: Bench, names: string[]): Result {
  const force = at.flags.has('f');
  const deep = at.flags.has('r') || at.flags.has('R');
  if (!names.length) return force ? { lines: [], status: 0, act: { kind: 'quiet' } } : alone('rm', 'missing operand');
  const out = new Report('rm');
  const gone: Gone[] = [];
  const tell = (node: Node, typed: string) => at.flags.has('v') && out.say(`removed ${node.kind === 'dir' ? 'directory ' : ''}${quoted(typed)}`);

  /** Empties a folder from the inside out. Returns whether everything in it is gone. */
  const empty = (dir: Dir, typed: string): boolean => {
    let all = true;
    for (const child of [...dir.children.values()]) if (!take(child, joined(typed, child.name))) all = false;
    return all;
  };
  const take = (node: Node, typed: string): boolean => {
    try {
      if (node.kind === 'dir' && node.children.size && !empty(node, typed)) return false;
      mayChange(at, node.parent, node);
      at.fs.remove(node, at.now);
      tell(node, typed);
      return true;
    } catch (e) {
      out.complain(`cannot remove ${quoted(typed)}`, e, typed, node);
      return false;
    }
  };

  for (const name of names) {
    let node: Node | null = null;
    try {
      const a = aim(at, name);
      node = a.node;
      if (!node) throw new FsError('ENOENT');
      if (a.slash && node.kind === 'file') throw new FsError('ENOTDIR');
      if (node.kind === 'dir' && !deep) {
        if (!at.flags.has('d')) throw new FsError('EISDIR');
        if (node.children.size) throw new FsError('ENOTEMPTY');
      }
      if (node.kind === 'dir' && ['.', '..'].includes(lastPart(name))) {
        out.complain(`refusing to remove '.' or '..' directory: skipping ${quoted(name)}`, 'refuse', name, node);
        continue;
      }
      if (node === at.fs.root) {
        out.complain("it is dangerous to operate recursively on '/'", 'refuse', name, node);
        out.say('rm: use --no-preserve-root to override this failsafe');
        continue;
      }
    } catch (e) {
      const { code } = e as FsError;
      if (!(force && (code === 'ENOENT' || code === 'ENOTDIR'))) out.complain(`cannot remove ${quoted(name)}`, e, name, node);
      continue;
    }
    // Remember what was inside, because the scene still has to show it leaving.
    const path = pathOf(node);
    const inside = everything(node);
    if (take(node, name) || inside.some((n) => !at.fs.holds(n))) gone.push({ path, node, inside: inside.filter((n) => !at.fs.holds(n)) });
  }
  return out.done(gone.length ? { kind: 'rm', gone } : null);
}

/** All the files in a folder, however deep. */
function everything(node: Node): Node[] {
  return node.kind === 'file' ? [] : [...node.children.values()].flatMap((c) => (c.kind === 'file' ? [c] : everything(c)));
}

export function rmdir(at: Bench, names: string[]): Result {
  if (!names.length) return alone('rmdir', 'missing operand');
  const out = new Report('rmdir');
  const gone: Gone[] = [];
  const take = (name: string, higher: boolean): boolean => {
    let node: Node | null = null;
    if (at.flags.has('v')) out.say(`rmdir: removing directory, ${quoted(name)}`);
    try {
      const last = lastPart(name);
      node = aim(at, name).node;
      if (!node) throw new FsError('ENOENT');
      if (node === at.fs.root) throw new FsError('EBUSY');
      if (last === '.') throw new FsError('EINVAL');
      if (node.kind === 'file') throw new FsError('ENOTDIR');
      if (last === '..' || node.children.size) throw new FsError('ENOTEMPTY');
      mayChange(at, node.parent, node);
      gone.push({ path: pathOf(node), node, inside: [] });
      at.fs.remove(node, at.now);
      return true;
    } catch (e) {
      out.complain(`failed to remove ${higher ? 'directory ' : ''}${quoted(name)}`, e, name, node);
      return false;
    }
  };
  for (const name of names) {
    let here = name.replace(/\/+$/, '') || '/';
    let ok = take(name, false);
    while (ok && at.flags.has('p') && here.includes('/')) {
      here = here.slice(0, here.lastIndexOf('/'));
      if (!here) break;
      ok = take(here, true);
    }
  }
  return out.done(gone.length ? { kind: 'rmdir', gone } : null);
}
