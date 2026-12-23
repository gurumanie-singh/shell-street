// Keeps track of where you are in the story and decides what to say next.

import { subfolders } from '../linux/fs';
import type { Outcome, Shell } from '../linux/shell';
import { ACCOUNTS, LETTERS, SHARED, bring, sign } from '../linux/world';
import type { Job, Now, Step } from './chapters';
import type { Progress } from './progress';
import { discovery, remark, roomsIn } from './remarks';
import { CHAPTERS, STEPS, chapterAt, lockedAt } from './steps';

const PLAYER = '/home/player';
const LEARNED = ['pwd', 'ls', 'cat', 'cd', 'su', 'mkdir', 'touch', 'cp', 'mv', 'rm', 'rmdir'];

const under = (path: string, folder: string): boolean => path === folder || path.startsWith(folder + '/');

export interface Said {
  lines: string[];
  /** Whose front door you're at now, when this was the end of a house. */
  finale: string | null;
}

export class Story {
  private wandering = 0;
  /** Which of the current step's jobs were done after the last command. */
  private finished = new Set<string>();

  constructor(
    private shell: Shell,
    readonly progress: Progress,
  ) {
    // Saved games from before a house was finished may already have done the start of it.
    const chapter = chapterAt(progress.step);
    while (this.step?.done(this.now) && chapterAt(progress.step + 1) === chapter) progress.step++;
    this.prepare();
    this.tick();
  }

  /** Ticks off the jobs that are done, and returns the new ones. */
  private tick(): Job[] {
    const done = this.step?.jobs?.filter((j) => j.done(this.now)) ?? [];
    const fresh = done.filter((j) => !this.finished.has(j.id));
    this.finished = new Set(done.map((j) => j.id));
    return fresh;
  }

  private get now(): Now {
    return { cwd: this.shell.now.cwd, user: this.shell.user, fs: this.shell.fs, progress: this.progress };
  }

  get step(): Step | null {
    return STEPS[this.progress.step] ?? null;
  }

  /** How many rooms are still dark in your own house, or in the whole street. */
  darkRooms(homes = [PLAYER]): number {
    return homes.flatMap((h) => roomsIn(this.shell, h)).filter((r) => !this.progress.lit.has(r)).length;
  }

  /** Gets the street ready for the current step. Returns what had to be brought back. */
  private prepare(): string[] {
    this.shell.locked = new Set(lockedAt(this.progress.step).keys());
    const back: string[] = [];
    for (const path of [...SHARED, ...(this.step?.needs?.(this.now) ?? [])]) {
      if (!bring(this.shell.fs, path, new Date())) continue;
      if (!LETTERS.has(path) || this.progress.told.has(`came:${path}`)) back.push(path);
      this.progress.told.add(`came:${path}`);
    }
    return back;
  }

  /** A file where a folder should be, or the other way around, would leave the player stuck. */
  private clear(): string | null {
    for (const it of [this.step, ...(this.step?.jobs ?? [])]) {
      const [path, kind] = it?.makes ?? [];
      const node = path && this.shell.fs.at(path);
      if (!node || node.kind === kind) continue;
      this.shell.fs.remove(node, new Date());
      this.rename(path, null);
      const { host } = CHAPTERS[chapterAt(this.progress.step)];
      return `\`${node.name}\` is a ${node.kind === 'dir' ? 'folder' : 'file'} now, and it has to be a ${kind === 'dir' ? 'folder' : 'file'}. ${host} clears it away, so you can have another go.`;
    }
    return null;
  }

  /** Writes down what just happened. */
  private learn(out: Outcome): void {
    const p = this.progress;
    const { act } = out;
    if (LEARNED.includes(act.kind) && !(act.kind === 'su' && !act.ok)) p.used.add(act.kind);
    switch (act.kind) {
      case 'ls':
        for (const { path, entries } of act.folders) {
          p.lit.add(path);
          p.known.add(path);
          const base = path === '/' ? '' : path;
          for (const d of subfolders(this.shell.fs.dir(path))) p.known.add(`${base}/${d.name}`);
          for (const e of entries) if (/^\.[^.]/.test(e.name)) p.told.add(`seen:${base}/${e.name}`);
        }
        break;
      case 'cd':
        p.been.add(act.to);
        p.known.add(act.to);
        break;
      case 'cat':
        act.files.forEach((f) => p.read.add(f));
        break;
      case 'su':
        if (!act.ok) break;
        p.been.add(act.at);
        p.known.add(act.at);
        break;
      case 'mkdir':
        act.made.forEach((path) => p.known.add(path));
        break;
      case 'cp':
        for (const c of act.copies) if (c.node.kind === 'dir') p.known.add(c.to);
        break;
      case 'mv':
        for (const m of act.moves) this.rename(m.from, m.to);
        break;
      case 'rm':
      case 'rmdir':
        for (const g of act.gone) if (!this.shell.fs.at(g.path)) this.rename(g.path, null);
        break;
    }
  }

  /** A folder that moves takes its lights along. One that's gone is forgotten. */
  private rename(from: string, to: string | null): void {
    const { lit, known, been, read } = this.progress;
    for (const set of [lit, known, been, read]) {
      for (const path of [...set]) {
        if (!under(path, from)) continue;
        set.delete(path);
        if (to) set.add(to + path.slice(from.length));
      }
    }
  }

  /** Everything the game has to say after a command, in order. */
  after(out: Outcome): Said {
    const p = this.progress;
    const wasDark = this.darkRooms();
    const all = Object.values(ACCOUNTS).map((a) => a.home);
    const wereDark = this.darkRooms(all);
    this.learn(out);

    const said: string[] = [];
    let note = remark(out, this.shell, lockedAt(p.step)) ?? discovery(out, this.shell, p);
    if (note) said.push(note);

    // Someone who already knows Linux can jump ahead, so look for the furthest step that's done.
    let reached = p.step;
    for (let i = p.step; i < STEPS.length; i++) if (STEPS[i].done(this.now)) reached = i + 1;
    if (reached > p.step) {
      const chapter = chapterAt(p.step);
      p.step = reached;
      this.wandering = 0;
      const back = this.prepare();
      this.tick();
      // The end of a chapter is told at the next front door, so it gets a scene of its own.
      if (chapterAt(reached) > chapter) {
        const ended = CHAPTERS[chapterAt(reached) - 1];
        if (chapterAt(reached) > 1) sign(this.shell.fs, chapterAt(reached) - 1, new Date());
        return { lines: [...ended.ending(this.darkRooms()), ...(this.step?.brief ?? [])], finale: ended.house };
      }
      said.push(...(STEPS[reached - 1].after ?? []), ...this.returned(back), ...(this.step?.brief ?? []));
    } else {
      const close = (out.act.kind === 'fail' ? null : this.step?.almost?.(out, this.now)) ?? this.clear();
      if (close) said.push((note = close));
      const fresh = this.tick();
      if (fresh.length) {
        const left = this.step!.jobs!.length - this.finished.size;
        said.push(`${fresh.map((j) => j.praise).join(' ')} ${left === 1 ? 'One more job to go!' : `${left} more jobs to go.`}`);
        this.wandering = 0;
      } else if (this.step && !note && out.command && out.act.kind !== 'game') {
        this.wandering++;
        if (this.wandering % 5 === 0) said.push(`By the way, you were about to ${this.step.goal}. If you're stuck, type \`hint\`.`);
      }
      said.push(...this.returned(this.prepare()));
    }
    if (wereDark > 0 && this.darkRooms(all) === 0) said.unshift('That was the very last dark room. Every single light on Shell Street is on!');
    else if (wasDark > 0 && this.darkRooms() === 0) said.unshift('That was the last dark room. Every light in your house is on!');
    return { lines: said, finale: null };
  }

  /** The raccoon looks after things that aren't his. */
  private returned(paths: string[]): string[] {
    if (!paths.length) return [];
    const some = paths.slice(0, 2).map((path) => `\`${path.split('/').pop()}\``);
    const names = paths.length > 2 ? `${some.join(', ')} and ${paths.length - 2} more` : some.join(' and ');
    return [`"You dropped this!" The raccoon has brought back ${names}, because the street can't do without ${paths.length > 1 ? 'them' : 'it'}. On a real computer, nobody would have.`];
  }

  hint(): string {
    const step = this.step;
    if (!step) return "You've done everything there is to do! Look around as much as you like, and try `map` to see the whole street.";
    const job = step.jobs?.find((j) => !j.done(this.now));
    const hints = (job ?? step).hints(this.now);
    // Some steps have several parts, and each part starts again from its first hint.
    const id = `${step.id}:${hints[2]}`;
    const n = Math.min(2, this.progress.hints[id] ?? 0);
    this.progress.hints[id] = n + 1;
    this.wandering = 0;
    return hints[n] + (n < 2 ? ` (Type \`hint\` again for a bigger one.)` : '');
  }

  help(): string[] {
    const known = LEARNED.filter((c) => this.progress.used.has(c));
    return [
      known.length
        ? `Commands you've used so far: ${known.map((c) => `\`${c}\``).join(', ')}.`
        : "You haven't used any commands yet. That's what the street is for!",
      'Three words only work in this game: `hint` gives you a nudge, `map` shows the street, and `restart` starts over.',
      'Two keys save a lot of typing: Tab finishes a name for you, and the up arrow brings back what you typed before.',
    ];
  }

  map(): string {
    if (!this.step) {
      const homes = Object.values(ACCOUNTS).map((a) => a.home);
      const dark = this.darkRooms(homes);
      const all = homes.flatMap((h) => roomsIn(this.shell, h)).length;
      return dark ? `${all - dark} of ${all} rooms on the street are lit. As root, you can look into every one of them.` : `All ${all} rooms on the street are lit!`;
    }
    const rooms = roomsIn(this.shell, PLAYER);
    const lit = rooms.filter((r) => this.progress.lit.has(r)).length;
    return lit === rooms.length ? `All ${rooms.length} rooms in your house are lit.` : `Your house: ${lit} of ${rooms.length} rooms lit.`;
  }
}
