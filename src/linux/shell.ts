// The command engine. It takes a typed line and answers with exactly what a real
// terminal would print, plus a note of what happened so the scenes can act it out.

import { cp, mkdir, mv, rm, rmdir, touch, type Bench } from './change';
import { ERROR_TEXT, FileSystem, FsError, pathOf, type Dir, type ErrorCode, type Node } from './fs';
import { columns, entriesOf, longListing, plain, type Entry, type Line } from './listing';
import { asNeeded, escaped, quoted } from './quote';
import { split } from './words';

export interface Session {
  user: string;
  cwd: string;
  old: string | null;
  login: boolean;
}

export interface Listed {
  path: string;
  entries: Entry[];
}

/** Why something didn't work: a real error code, or one of the things cp, mv and rm refuse by themselves. */
export type Trouble = ErrorCode | 'same' | 'omit' | 'inside' | 'clash' | 'twice' | 'refuse';

/** A file that was already there when it was touched. */
export interface Woken {
  path: string;
  before: Date;
}
/** Something that was copied or moved. `over` means it took the place of something else. */
export interface Copied {
  from: string;
  to: string;
  node: Node;
  over: boolean;
}
/** Something that was removed, and the files that were in it. */
export interface Gone {
  path: string;
  node: Node;
  inside: Node[];
}

/** What a command did, in terms the scenes and the story understand. */
export type Act =
  | { kind: 'quiet' }
  | { kind: 'pwd'; at: string }
  | { kind: 'ls'; folders: Listed[]; hidden: boolean }
  | { kind: 'cd'; from: string; to: string }
  | { kind: 'cat'; files: string[] }
  | { kind: 'ask'; user: string }
  | { kind: 'su'; from: string; to: string; ok: boolean; at: string }
  | { kind: 'exit'; from: string; to: string }
  | { kind: 'mkdir'; made: string[] }
  | { kind: 'touch'; made: string[]; woken: Woken[] }
  | { kind: 'cp'; copies: Copied[] }
  | { kind: 'mv'; moves: Copied[] }
  | { kind: 'rm'; gone: Gone[] }
  | { kind: 'rmdir'; gone: Gone[] }
  | { kind: 'clear' }
  | { kind: 'fail'; command: string; why: Trouble; name: string; path: string | null }
  | { kind: 'unknown'; command: string }
  | { kind: 'later'; command: string }
  | { kind: 'game'; command: string; args: string[] };

export interface Outcome {
  command: string;
  args: string[];
  lines: Line[];
  status: number;
  act: Act;
}

/** What a command answers with, before it's known how it was typed. */
export type Result = Omit<Outcome, 'command' | 'args'>;

export interface Account {
  password: string | null;
  home: string;
}

/** Commands that belong to the game, not to Linux. */
export const GAME = ['hint', 'map', 'help', 'restart'];
/** Real Linux commands this street can act out or answer. */
export const REAL = (
  'pwd ls cd cat su exit logout whoami echo clear history mkdir touch cp mv rm rmdir'
).split(' ');
/** Real Linux commands nobody on the street does yet. */
export const LATER = (
  'man less more head tail grep find tree nano vim vi emacs sudo chmod chown ssh wc ' +
  'sort uniq date uname ps kill top htop df du ping curl wget apt tar zip unzip ln file which type alias export ' +
  'env id groups hostname sleep seq diff sed awk git python python3 node make bash sh passwd stat tee xargs'
).split(' ');

const CD_USAGE = 'cd: usage: cd [-L|[-P [-e]] [-@]] [dir]';

/** For each command that changes things: the options that work here, and the ones only a real Linux has. */
const CHANGES = new Map<string, { run: (at: Bench, names: string[]) => Result; known: string; real: string }>([
  ['mkdir', { run: mkdir, known: 'pv', real: 'mZ' }],
  ['touch', { run: touch, known: 'c', real: 'adfhmrt' }],
  ['cp', { run: cp, known: 'rRafpv', real: 'bdHiLlnPsStTuxZ' }],
  ['mv', { run: mv, known: 'fv', real: 'binStTuZ' }],
  ['rm', { run: rm, known: 'rRfdv', real: 'iI' }],
  ['rmdir', { run: rmdir, known: 'pv', real: '' }],
]);

export class Shell {
  sessions: Session[];
  width = 80;
  status = 0;
  history: string[] = [];
  /** Commands the player hasn't been shown yet. */
  locked: ReadonlySet<string> = new Set();
  /** True when the last command took away the folder you were standing in. */
  fell = false;
  private asking: { user: string; login: boolean } | null = null;

  constructor(
    readonly fs: FileSystem,
    readonly accounts: Record<string, Account>,
    sessions: Session[],
  ) {
    this.sessions = sessions;
  }

  get now(): Session {
    return this.sessions[this.sessions.length - 1];
  }

  /** Somebody who lives here, or null. Names are typed by the player, so nothing else may answer to them. */
  private account(name: string): Account | null {
    return Object.hasOwn(this.accounts, name) ? this.accounts[name] : null;
  }
  get user(): string {
    return this.now.user;
  }
  get home(): string {
    return this.accounts[this.user].home;
  }
  get cwd(): Dir {
    return this.fs.dir(this.now.cwd);
  }

  /** The current folder as the prompt shows it, with ~ for home. */
  get place(): string {
    const { cwd } = this.now;
    if (cwd === this.home) return '~';
    return cwd.startsWith(this.home + '/') ? '~' + cwd.slice(this.home.length) : cwd;
  }

  parse(line: string) {
    return split(line, {
      fs: this.fs,
      cwd: this.cwd,
      user: this.user,
      vars: {
        HOME: this.home,
        USER: this.user,
        PWD: this.now.cwd,
        OLDPWD: this.now.old ?? '',
        '?': String(this.status),
      },
      homeOf: (u) => this.account(u)?.home ?? null,
    });
  }

  run(line: string): Outcome {
    this.fell = false;
    const text = line.trim();
    if (text) this.history.push(line);
    const parsed = this.parse(text);
    if (!parsed.ok) {
      return this.finish({
        command: text.split(/\s+/)[0],
        args: [],
        lines: [],
        status: 2,
        act: { kind: 'game', command: parsed.why, args: 'what' in parsed ? [parsed.what] : [] },
      });
    }
    const [command, ...args] = parsed.words;
    if (command === undefined) return this.finish({ command: '', args, lines: [], status: this.status, act: { kind: 'quiet' } });
    return this.finish({ command, args, ...this.dispatch(command, args) });
  }

  private finish(o: Outcome): Outcome {
    this.status = o.status;
    return o;
  }

  private dispatch(command: string, args: string[]): Result {
    if (this.locked.has(command)) return { lines: [], status: 127, act: { kind: 'later', command } };
    if (CHANGES.has(command)) return this.change(command, args);
    switch (command) {
      case 'pwd':
        return { lines: [plain(this.now.cwd)], status: 0, act: { kind: 'pwd', at: this.now.cwd } };
      case 'ls':
        return this.ls(args);
      case 'cd':
        return this.cd(args);
      case 'cat':
        return this.cat(args);
      case 'su':
        return this.su(args);
      case 'exit':
      case 'logout':
        return this.exit(command);
      case 'whoami':
        return { lines: [plain(this.user)], status: 0, act: { kind: 'quiet' } };
      case 'echo':
        return { lines: [plain(args.join(' '))], status: 0, act: { kind: 'quiet' } };
      case 'history':
        return {
          lines: this.history.map((h, i) => plain(`${String(i + 1).padStart(5)}  ${h}`)),
          status: 0,
          act: { kind: 'quiet' },
        };
      case 'clear':
        return { lines: [], status: 0, act: { kind: 'clear' } };
    }
    if (GAME.includes(command)) return { lines: [], status: 0, act: { kind: 'game', command, args } };
    if (LATER.includes(command)) return { lines: [], status: 127, act: { kind: 'later', command } };
    if (command.includes('/')) return this.runPath(command);
    return {
      lines: [plain(`bash: ${command}: command not found`)],
      status: 127,
      act: { kind: 'unknown', command },
    };
  }

  /** Typing a path on its own asks bash to run it as a program. */
  private runPath(command: string): Result {
    let why = 'Permission denied';
    let status = 126;
    try {
      const node = this.fs.resolve(command, this.cwd, this.user);
      if (node.kind === 'dir') why = 'Is a directory';
    } catch (e) {
      const code = (e as FsError).code;
      why = ERROR_TEXT[code];
      status = code === 'EACCES' ? 126 : 127;
    }
    return { lines: [plain(`bash: ${command}: ${why}`)], status, act: { kind: 'unknown', command } };
  }

  /** Sorts flags from names, and stops at the first flag that isn't handled here. */
  private flags(command: string, args: string[], known: string, real: string) {
    const flags = new Set<string>();
    const names: string[] = [];
    let onlyNames = false;
    for (const a of args) {
      if (onlyNames || a === '-' || !a.startsWith('-')) names.push(a);
      else if (a === '--') onlyNames = true;
      else if (a.startsWith('--')) {
        return { flags, names, stop: { lines: [], status: 1, act: { kind: 'game', command: 'flag', args: [command, a] } as Act } };
      } else {
        for (const f of a.slice(1)) {
          if (known.includes(f)) flags.add(f);
          else if (real.includes(f)) {
            return { flags, names, stop: { lines: [], status: 1, act: { kind: 'game', command: 'flag', args: [command, '-' + f] } as Act } };
          } else {
            const status = command === 'ls' ? 2 : 1;
            return {
              flags,
              names,
              stop: {
                lines: [
                  plain(`${command}: invalid option -- '${f}'`),
                  plain(`Try '${command} --help' for more information.`),
                ],
                status,
                act: { kind: 'quiet' } as Act,
              },
            };
          }
        }
      }
    }
    return { flags, names, stop: null };
  }

  /** Runs a command that changes things, and makes sure everybody still has a floor under their feet. */
  private change(command: string, args: string[]): Result {
    const { run, known, real } = CHANGES.get(command)!;
    const { flags, names, stop } = this.flags(command, args, known, real);
    if (stop) return stop;
    const floors = this.sessions.map((s) => this.fs.at(s.cwd));
    const out = run({ fs: this.fs, cwd: this.cwd, user: this.user, now: new Date(), flags }, names);
    this.sessions.forEach((s, i) => {
      const floor = floors[i];
      // A folder that moves takes the people in it along.
      if (floor && this.fs.holds(floor)) s.cwd = pathOf(floor);
      else {
        while (this.fs.at(s.cwd)?.kind !== 'dir') s.cwd = s.cwd.slice(0, s.cwd.lastIndexOf('/')) || '/';
        if (s === this.now) this.fell = true;
      }
    });
    return out;
  }

  private ls(args: string[]): Result {
    const { flags, names, stop } = this.flags('ls', args, 'aAl1hrt', 'bBcCdDfFgGHiIkLmnNopqQRsSTuUvwxXZ');
    if (stop) return stop;
    const hidden = flags.has('a') ? 'all' : flags.has('A') ? 'almost' : 'none';
    const arrange = (entries: Entry[]) => {
      if (flags.has('t')) entries.sort((a, b) => b.node.mtime.getTime() - a.node.mtime.getTime());
      if (flags.has('r')) entries.reverse();
      return entries;
    };
    const show = (entries: Entry[], total: boolean, level: true | string[] = true): Line[] => {
      if (flags.has('l')) return longListing(entries, { human: flags.has('h'), total, now: new Date() });
      if (flags.has('1')) return entries.map((e) => columns([e], this.width, false)[0]);
      return columns(entries, this.width, level);
    };

    const errors: Line[] = [];
    const files: Entry[] = [];
    const folders: { name: string; dir: Dir }[] = [];
    let status = 0;
    let failed: Act | null = null;
    if (!names.length) folders.push({ name: '.', dir: this.cwd });
    for (const name of names) {
      try {
        const node = this.fs.resolve(name, this.cwd, this.user);
        if (node.kind === 'file') files.push({ name, node });
        else folders.push({ name, dir: node });
      } catch (e) {
        const { code } = e as FsError;
        errors.push(plain(`ls: cannot access ${quoted(name)}: ${ERROR_TEXT[code]}`));
        status = 2;
        failed ??= { kind: 'fail', command: 'ls', why: code, name, path: null };
      }
    }
    folders.sort((a, b) => a.name.localeCompare(b.name, 'en'));

    const lines: Line[] = [...errors];
    const seen: Listed[] = [];
    if (files.length) lines.push(...show(arrange(files), false, names));
    folders.forEach(({ name, dir }, i) => {
      if (!this.fs.can(this.user, dir, 'read')) {
        lines.push(plain(`ls: cannot open directory ${quoted(name)}: ${ERROR_TEXT.EACCES}`));
        status = 2;
        failed ??= { kind: 'fail', command: 'ls', why: 'EACCES', name, path: pathOf(dir) };
        return;
      }
      if (names.length > 1) {
        if (files.length || i > 0) lines.push(plain(''));
        lines.push(plain(`${asNeeded(name)}:`));
      }
      const entries = arrange(entriesOf(dir, hidden));
      lines.push(...show(entries, true));
      seen.push({ path: pathOf(dir), entries });
    });
    const act: Act = seen.length
      ? { kind: 'ls', folders: seen, hidden: hidden !== 'none' }
      : (failed ?? { kind: 'quiet' });
    return { lines, status, act };
  }

  private cd(args: string[]): Result {
    const from = this.now.cwd;
    const names = args.filter((a, i) => !(a === '--' && i === 0) && !(['-L', '-P'].includes(a) && i === 0));
    const flag = names.find((n) => n.length > 1 && n.startsWith('-'));
    if (flag) return { lines: [plain(`bash: cd: ${flag.slice(0, 2)}: invalid option`), plain(CD_USAGE)], status: 2, act: { kind: 'quiet' } };
    if (names.length > 1) return { lines: [plain('bash: cd: too many arguments')], status: 1, act: { kind: 'game', command: 'cd-many', args: names } };
    let name = names[0] ?? this.home;
    const lines: Line[] = [];
    if (name === '-') {
      if (this.now.old === null) return { lines: [plain('bash: cd: OLDPWD not set')], status: 1, act: { kind: 'quiet' } };
      name = this.now.old;
      lines.push(plain(name));
    }
    if (name === '') return { lines: [], status: 0, act: { kind: 'cd', from, to: from } };
    const fail = (why: ErrorCode, node: Node | null) => ({
      lines: [plain(`bash: cd: ${name}: ${ERROR_TEXT[why]}`)],
      status: 1,
      act: { kind: 'fail', command: 'cd', why, name, path: node && pathOf(node) } as Act,
    });
    let node: Node;
    try {
      node = this.fs.resolve(name, this.cwd, this.user, true);
    } catch (e) {
      return fail((e as FsError).code, null);
    }
    if (node.kind !== 'dir') return fail('ENOTDIR', node);
    if (!this.fs.can(this.user, node, 'enter')) return fail('EACCES', node);
    const to = pathOf(node);
    this.now.old = from;
    this.now.cwd = to;
    return { lines, status: 0, act: { kind: 'cd', from, to } };
  }

  private cat(args: string[]): Result {
    const { flags, names, stop } = this.flags('cat', args, 'n', 'AbeEsTtuv');
    if (stop) return stop;
    if (names.length === 0) return { lines: [], status: 130, act: { kind: 'game', command: 'cat-alone', args: [] } };
    const lines: Line[] = [];
    const read: string[] = [];
    let status = 0;
    let failed: Act | null = null;
    let count = 0;
    for (const name of names) {
      let why: ErrorCode | null = null;
      let node: Node | null = null;
      try {
        node = this.fs.resolve(name, this.cwd, this.user);
        if (!this.fs.can(this.user, node, 'read')) why = 'EACCES';
        else if (node.kind === 'dir') why = 'EISDIR';
      } catch (e) {
        why = (e as FsError).code;
      }
      if (why || node?.kind !== 'file') {
        why ??= 'ENOENT';
        lines.push(plain(`cat: ${asNeeded(name)}: ${ERROR_TEXT[why]}`));
        status = 1;
        failed ??= { kind: 'fail', command: 'cat', why, name, path: node && pathOf(node) };
        continue;
      }
      const text = node.text.endsWith('\n') ? node.text.slice(0, -1) : node.text;
      if (node.text) {
        for (const l of text.split('\n')) lines.push(plain(flags.has('n') ? `${String(++count).padStart(6)}  ${l}` : l));
      }
      read.push(pathOf(node));
    }
    return { lines, status, act: read.length ? { kind: 'cat', files: read } : (failed ?? { kind: 'quiet' }) };
  }

  private su(args: string[]): Result {
    let login = false;
    const names: string[] = [];
    for (const a of args) {
      if (a === '-' || a === '-l' || a === '--login') login = true;
      else if (a.startsWith('-')) return { lines: [], status: 1, act: { kind: 'game', command: 'flag', args: ['su', a] } };
      else names.push(a);
    }
    const user = names[0] ?? 'root';
    if (!this.account(user)) {
      return {
        lines: [plain(`su: user ${user} does not exist or the user entry does not contain all the required fields`)],
        status: 1,
        act: { kind: 'game', command: 'su-nobody', args: [user] },
      };
    }
    this.asking = { user, login };
    return { lines: [], status: 0, act: { kind: 'ask', user } };
  }

  /** The answer to `Password:`. */
  answer(password: string): Outcome {
    const ask = this.asking!;
    this.asking = null;
    const from = this.user;
    const ok = this.accounts[ask.user].password === password;
    const base = { command: 'su', args: [ask.user] };
    if (!ok) {
      return this.finish({
        ...base,
        lines: [plain('su: Authentication failure')],
        status: 1,
        act: { kind: 'su', from, to: ask.user, ok, at: this.now.cwd },
      });
    }
    const cwd = ask.login ? this.accounts[ask.user].home : this.now.cwd;
    this.sessions.push({ user: ask.user, cwd, old: null, login: ask.login });
    return this.finish({ ...base, lines: [], status: 0, act: { kind: 'su', from, to: ask.user, ok, at: cwd } });
  }

  /** Ctrl+C at the password prompt. */
  giveUp(): void {
    this.asking = null;
    this.status = 130;
  }

  private exit(command: string): Result {
    if (this.sessions.length === 1) return { lines: [], status: 0, act: { kind: 'game', command: 'exit', args: [] } };
    if (command === 'logout' && !this.now.login) {
      return { lines: [plain("bash: logout: not login shell: use `exit'")], status: 1, act: { kind: 'quiet' } };
    }
    const gone = this.sessions.pop()!;
    return {
      lines: [plain(gone.login ? 'logout' : 'exit')],
      status: 0,
      act: { kind: 'exit', from: gone.user, to: this.user },
    };
  }

  /** What Tab would finish the last word with. */
  complete(line: string): { from: number; matches: string[] } {
    const { from, word, quote } = lastWord(line);
    if (from === 0 || line.slice(0, from).trim() === '') {
      const words = [...REAL, ...GAME].filter((c) => c !== 'logout' && !this.locked.has(c));
      return { from, matches: words.filter((c) => c.startsWith(word)).sort() };
    }
    const command = line.trim().split(/\s+/)[0];
    if (command === 'su') return { from, matches: Object.keys(this.accounts).filter((u) => u.startsWith(word)).sort() };
    const slash = word.lastIndexOf('/');
    const folder = word.slice(0, slash + 1);
    const start = word.slice(slash + 1);
    const base = folder.startsWith('~/') ? this.home + folder.slice(1) : folder;
    const dir = this.fs.find(base || '.', this.cwd, this.user);
    if (dir?.kind !== 'dir' || !this.fs.can(this.user, dir, 'read')) return { from, matches: [] };
    const matches = [...dir.children.values()]
      .filter((n) => n.name.startsWith(start) && (start.startsWith('.') || !n.name.startsWith('.')))
      .filter((n) => !['cd', 'rmdir', 'mkdir'].includes(command) || n.kind === 'dir')
      .map((n) => folder + n.name + (n.kind === 'dir' ? '/' : ''))
      .sort()
      // A space in a name gets a backslash, unless there's a quote mark open.
      .map((n) => (quote ? quote + n : n.startsWith('~') ? '~' + escaped(n.slice(1)) : escaped(n)));
    return { from, matches };
  }
}

/** The word being typed at the end of a line, without its quotes and backslashes. */
function lastWord(line: string): { from: number; word: string; quote: string } {
  let from = 0;
  let word = '';
  let quote = '';
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quote) {
      if (c === quote) quote = '';
      else word += c;
    } else if (c === "'" || c === '"') quote = c;
    else if (c === '\\' && i + 1 < line.length) word += line[++i];
    else if (c === ' ' || c === '\t') {
      from = i + 1;
      word = '';
    } else word += c;
  }
  return { from, word, quote };
}
