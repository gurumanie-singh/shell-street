// Keeps track of where you are in the story and decides what to say next.

import { subfolders } from '../linux/fs';
import type { Outcome, Shell } from '../linux/shell';
import type { Progress } from './progress';
import { discovery, remark, roomsIn } from './remarks';
import { ENDING, STEPS, type Now, type Step } from './steps';

const PLAYER = '/home/player';

export class Story {
  private wandering = 0;

  constructor(
    private shell: Shell,
    readonly progress: Progress,
  ) {}

  private get now(): Now {
    return { cwd: this.shell.now.cwd, user: this.shell.user, progress: this.progress };
  }

  get step(): Step | null {
    return STEPS[this.progress.step] ?? null;
  }

  darkRooms(): number {
    return roomsIn(this.shell, PLAYER).filter((r) => !this.progress.lit.has(r)).length;
  }

  /** Writes down what just happened. */
  private learn(out: Outcome): void {
    const p = this.progress;
    const { act } = out;
    if (act.kind === 'pwd') p.used.add('pwd');
    if (act.kind === 'ls') {
      p.used.add('ls');
      for (const { path } of act.folders) {
        p.lit.add(path);
        p.known.add(path);
        for (const d of subfolders(this.shell.fs.dir(path))) p.known.add(`${path === '/' ? '' : path}/${d.name}`);
      }
    }
    if (act.kind === 'cd') {
      p.used.add('cd');
      p.been.add(act.to);
      p.known.add(act.to);
    }
    if (act.kind === 'cat') {
      p.used.add('cat');
      act.files.forEach((f) => p.read.add(f));
    }
    if (act.kind === 'su' && act.ok) {
      p.used.add('su');
      p.been.add(act.at);
      p.known.add(act.at);
    }
  }

  /** Everything the game has to say after a command, in order. `finale` is true once, when the house is done. */
  after(out: Outcome): { lines: string[]; finale: boolean } {
    const p = this.progress;
    const wasDark = this.darkRooms();
    this.learn(out);

    const said: string[] = [];
    const note = remark(out, this.shell) ?? discovery(out, this.shell, p);
    if (note) said.push(note);

    // Someone who already knows Linux can jump ahead, so look for the furthest step that's done.
    let reached = p.step;
    for (let i = p.step; i < STEPS.length; i++) if (STEPS[i].done(this.now)) reached = i + 1;
    if (reached > p.step) {
      const finished = STEPS[reached - 1];
      p.step = reached;
      this.wandering = 0;
      if (finished.after) said.push(...finished.after);
      if (this.step) said.push(...this.step.brief);
      else if (!p.finished) {
        p.finished = true;
        return { lines: ENDING(this.darkRooms()), finale: true };
      }
    } else if (this.step && !note && out.command && out.act.kind !== 'game') {
      this.wandering++;
      if (this.wandering % 5 === 0) said.push(`By the way, you were about to ${this.step.goal}. If you're stuck, type \`hint\`.`);
    }
    if (wasDark > 0 && this.darkRooms() === 0) said.unshift('That was the last dark room. Every light in your house is on!');
    return { lines: said, finale: false };
  }

  hint(): string {
    const step = this.step;
    if (!step) return "You've done everything there is to do for now. Look around as much as you like, and try `map` to see the street.";
    const hints = step.hints(this.now);
    // Some steps have several parts, and each part starts again from its first hint.
    const id = `${step.id}:${hints[2]}`;
    const n = Math.min(2, this.progress.hints[id] ?? 0);
    this.progress.hints[id] = n + 1;
    this.wandering = 0;
    return hints[n] + (n < 2 ? ` (Type \`hint\` again for a bigger one.)` : '');
  }

  help(): string[] {
    const known = ['pwd', 'ls', 'cat', 'cd', 'su'].filter((c) => this.progress.used.has(c));
    return [
      known.length
        ? `Commands you've used so far: ${known.map((c) => `\`${c}\``).join(', ')}.`
        : "You haven't used any commands yet. That's what the street is for!",
      'Three words only work in this game: `hint` gives you a nudge, `map` shows the street, and `restart` starts over.',
      'Two keys save a lot of typing: Tab finishes a name for you, and the up arrow brings back what you typed before.',
    ];
  }

  map(): string {
    const rooms = roomsIn(this.shell, PLAYER);
    const lit = rooms.filter((r) => this.progress.lit.has(r)).length;
    return lit === rooms.length ? `All ${rooms.length} rooms in your house are lit.` : `Your house: ${lit} of ${rooms.length} rooms lit.`;
  }
}
