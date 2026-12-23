// Ties everything together: a typed line goes to the shell, the shell's answer becomes
// a scene, and the story decides what to say about it.

import type { Line } from './linux/listing';
import { Shell, type Outcome, type Session } from './linux/shell';
import { ACCOUNTS, buildStreet } from './linux/world';
import type { Ctx } from './scenes/box';
import { finaleScene } from './scenes/finale';
import { knockScene } from './scenes/knock';
import { lookScene } from './scenes/look';
import { mapScene } from './scenes/map';
import { oopsScene } from './scenes/oops';
import { readScene } from './scenes/read';
import type { Scene } from './scenes/stage';
import { titleScene } from './scenes/title';
import { walkScene } from './scenes/walk';
import { whereScene } from './scenes/where';
import { forget, fresh, load, save } from './story/progress';
import { HELLO } from './story/steps';
import { Story } from './story/story';
import { Player } from './ui/player';
import { Terminal } from './ui/terminal';
import { Walker, type Spot } from './ui/walker';

const START: Session[] = [{ user: 'player', cwd: '/home/player', old: null, login: true }];

const touch = () => window.matchMedia('(pointer: coarse)').matches;
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Game {
  private term: Terminal;
  private walker = new Walker();
  private player: Player;
  private shell!: Shell;
  private story!: Story;
  private born = Date.now();
  private state: 'title' | 'playing' | 'password' = 'title';
  private eager = false;
  private nudge = 0;
  private returning = false;

  constructor() {
    this.term = new Terminal({
      line: (text) => void this.line(text),
      hurry: () => {
        if (this.state === 'title') this.eager = true;
        this.player.hurry();
      },
      whisper: () => this.player.poke(),
      tap: () => {
        if (this.state === 'title') this.term.enter();
        else if (touch()) this.player.hurry();
      },
      complete: (line) => (this.state === 'playing' ? this.shell.complete(line) : { from: 0, matches: [] }),
      history: () => this.shell.history,
      resize: (grid) => {
        if (this.shell) this.shell.width = grid.cols;
        this.player?.resize();
      },
    });
    this.player = new Player(this.term, this.walker);
  }

  private boot(): void {
    const saved = load();
    this.born = saved?.born ?? Date.now();
    // The street was built the evening before, so file dates look lived in.
    const fs = buildStreet(new Date(this.born - 21 * 3600 * 1000));
    // A save from an older version might point at a folder that has since moved.
    const stands = (s: Session) => Object.hasOwn(ACCOUNTS, s.user) && fs.find(s.cwd, fs.root, 'root')?.kind === 'dir';
    const kept = saved?.sessions.every(stands) ? saved.sessions : null;
    this.returning = saved !== null;
    this.shell = new Shell(fs, ACCOUNTS, kept ?? structuredClone(START));
    this.shell.history = saved?.history ?? [];
    this.shell.width = this.term.grid.cols;
    this.story = new Story(this.shell, saved?.progress ?? fresh());
  }

  private save(): void {
    save({ born: this.born, sessions: this.shell.sessions, history: this.shell.history, progress: this.story.progress });
  }

  private ctx(kind: string): Ctx {
    const p = this.story.progress;
    const first = !p.told.has(`saw:${kind}`);
    p.told.add(`saw:${kind}`);
    return {
      fs: this.shell.fs,
      lit: new Set(p.lit),
      known: new Set(p.known),
      cols: this.term.grid.cols,
      cwd: this.shell.now.cwd,
      user: this.shell.user,
      hat: this.shell.user === 'alex',
      first,
    };
  }

  /* ---------- the opening ---------- */

  async open(): Promise<void> {
    this.boot();
    this.state = 'title';
    this.eager = false;
    this.term.clear();
    this.player.forget();
    this.term.focus();
    const rows = Math.max(12, Math.min(19, this.term.grid.rows - 5));
    const scene = titleScene(this.ctx('title'), rows, this.returning);
    await this.player.play(scene, { linger: true, still: calm() });
    this.speak(
      this.returning
        ? [`Welcome back! ${touch() ? 'Tap' : 'Press Enter'} to carry on where you left off.`]
        : ['Learn Linux by typing real commands and watching what they do.', `${touch() ? 'Tap' : 'Press Enter'} to start.`],
    );
    if (this.eager) return this.begin();
    this.term.prompt([]);
  }

  private async begin(): Promise<void> {
    const from = this.player.exitSpot();
    this.state = 'playing';
    const { step } = this.story;
    const lines = this.returning ? [] : [...HELLO];
    if (step) lines.push(...step.brief);
    else lines.push(this.story.map(), 'Look around as much as you like. `map` shows you the whole street.');
    this.speak(lines);
    this.save();
    await this.ready(from);
  }

  /* ---------- one command ---------- */

  private label(): Line {
    const { user } = this.shell;
    const where = { text: this.shell.place, tone: 'dir' as const };
    if (this.term.grid.cols < 60) return [{ text: user === 'player' ? '' : `${user}:`, tone: 'user' }, where, { text: '$ ' }];
    return [{ text: `${user}@shell-street`, tone: 'user' }, { text: ':' }, where, { text: '$ ' }];
  }

  /** Shows the prompt, and lets the cursor hop back to it from wherever it was. */
  private async ready(from: Spot | null, puzzled = false): Promise<void> {
    window.clearTimeout(this.nudge);
    this.term.prompt(this.label());
    if (from && !calm()) {
      this.term.awaitCaret(true);
      await this.walker.go(from, this.player.caretSpot(), 0.42, () => this.term.grid.cw, this.shell.user === 'alex', puzzled);
      this.term.awaitCaret(false);
    }
    const { step } = this.story;
    if (step && this.story.progress.step < 2 && !Object.keys(this.story.progress.hints).length) {
      this.nudge = window.setTimeout(() => this.term.tell('No hurry! If you\'re not sure what to type, try `hint`.'), 45000);
    }
  }

  private async line(text: string): Promise<void> {
    window.clearTimeout(this.nudge);
    if (this.state === 'title') return this.begin();
    if (this.state === 'password') return this.password(text);
    if (text === '\u0003') return this.ready(null);

    const out = this.shell.run(text);
    if (out.act.kind === 'ask') return this.knock(out.act.user);
    if (out.act.kind === 'game' && (await this.gameWord(out))) return;

    const here = this.term.leftFrom;
    let from: Spot | null = here && this.cellSpot(here);
    if (out.act.kind === 'clear') {
      this.term.clear();
      this.player.forget();
      from = null;
    }
    const played = await this.act(out);
    if (played) from = this.player.exitSpot();
    if (await this.react(out)) from = this.player.exitSpot();
    if (!out.command) from = null;
    await this.ready(from, ['unknown', 'later'].includes(out.act.kind));
  }

  private cellSpot(el: HTMLElement): Spot {
    return () => {
      if (!el.isConnected) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.bottom + r.height * 0.16, asleep: true };
    };
  }

  /** Lets the story respond. Returns whether that took another scene. */
  private async react(out: Outcome): Promise<boolean> {
    const { lines, finale } = this.story.after(out);
    this.save();
    if (finale) await this.player.play(finaleScene(this.ctx('finale')), { still: calm(), linger: true });
    this.speak(lines);
    return finale;
  }

  private speak(lines: string[]): void {
    let i = 0;
    for (const l of lines) i = this.term.tell(l, i);
  }

  /** Acts a command out and prints what real Linux would print. Returns whether there was a scene. */
  private async act(out: Outcome): Promise<boolean> {
    const { act, lines } = out;
    const scenes: { scene: Scene; rate: number }[] = [];
    const p = this.story.progress;
    if (act.kind === 'pwd') {
      const c = this.ctx('pwd');
      scenes.push({ scene: whereScene(c), rate: c.first ? 1 : 1.8 });
    } else if (act.kind === 'ls') {
      for (const f of act.folders.slice(0, 3)) {
        const c = this.ctx('ls');
        scenes.push({ scene: lookScene(c, f.path, f.entries), rate: c.first ? 1 : p.lit.has(f.path) ? 1.5 : 1.15 });
      }
    } else if (act.kind === 'cd') {
      const c = this.ctx('cd');
      scenes.push({ scene: walkScene(c, act.from, act.to), rate: c.first ? 1 : 1.45 });
    } else if (act.kind === 'cat') {
      const c = this.ctx('cat');
      scenes.push({ scene: readScene(c, act.files), rate: c.first ? 1 : 1.4 });
    } else if (act.kind === 'fail') {
      scenes.push({ scene: oopsScene(this.ctx('oops'), act.command, act.why, act.name), rate: 1.2 });
    }

    let printed = 0;
    const upTo = (n: number) => {
      while (printed < Math.min(n, lines.length)) this.term.print(lines[printed++]);
    };
    for (const [i, { scene, rate }] of scenes.entries()) {
      const last = i === scenes.length - 1;
      const oneByOne = act.kind === 'cat' && scene.prints?.length === lines.length;
      await this.player.play(scene, {
        rate,
        still: calm(),
        onPrint: (n) => {
          if (last && !scene.settles) upTo(oneByOne ? n + 1 : lines.length);
        },
        onEnd: () => {
          if (last) upTo(lines.length);
        },
      });
    }
    upTo(lines.length);
    return scenes.length > 0;
  }

  /* ---------- su ---------- */

  private async knock(user: string): Promise<void> {
    this.state = 'password';
    const c = this.ctx('su');
    const scene = knockScene(c, user);
    await this.player.play(scene, {
      rate: c.first ? 1 : 1.4,
      still: calm(),
      onHold: () => {
        this.term.prompt([{ text: 'Password: ' }], true);
        if (c.first) this.term.awaitCaret(false);
      },
    });
    this.finishKnock?.();
  }

  private finishKnock: (() => void) | null = null;

  private async password(text: string): Promise<void> {
    if (text === '\u0003') {
      this.shell.giveUp();
      this.state = 'playing';
      await new Promise<void>((done) => {
        this.finishKnock = done;
        this.player.release(false);
        this.player.hurry();
      });
      this.finishKnock = null;
      return this.ready(this.player.exitSpot());
    }
    const out = this.shell.answer(text);
    const ok = out.act.kind === 'su' && out.act.ok;
    this.state = 'playing';
    await new Promise<void>((done) => {
      this.finishKnock = done;
      this.player.release(ok);
    });
    this.finishKnock = null;
    out.lines.forEach((l) => this.term.print(l));
    await this.react(out);
    await this.ready(this.player.exitSpot());
  }

  /* ---------- words that only mean something here ---------- */

  private async gameWord(out: Outcome): Promise<boolean> {
    if (out.act.kind !== 'game') return false;
    const { command, args } = out.act;
    const here = this.term.leftFrom;
    let from: Spot | null = here && this.cellSpot(here);
    switch (command) {
      case 'hint':
        this.speak([this.story.hint()]);
        break;
      case 'help':
        this.speak(this.story.help());
        break;
      case 'map':
        await this.player.play(mapScene(this.ctx('map')), { still: calm(), linger: true });
        this.speak([this.story.map()]);
        break;
      case 'restart':
        if (args[0] === 'yes') {
          forget();
          await this.open();
          return true;
        }
        this.speak(['This turns all the lights off and starts the story again. If you\'re sure, type `restart yes`.']);
        break;
      default:
        return false;
    }
    this.save();
    await this.ready(from);
    return true;
  }
}
