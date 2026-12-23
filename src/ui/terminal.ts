// The window itself: scrollback, prompt, block cursor and keyboard.

import type { Line } from '../linux/listing';
import { measure, type Grid } from './grid';

const byId = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

export interface Handlers {
  /** Enter was pressed on a full line. */
  line(text: string): void;
  /** A key was pressed while something was still playing. */
  hurry(): void;
  /** A key was pressed while typing a password. */
  whisper(): void;
  /** The screen was tapped or clicked, and nothing was being selected. */
  tap(): void;
  complete(line: string): { from: number; matches: string[] };
  history(): string[];
  resize(grid: Grid): void;
}

export class Terminal {
  readonly screen = byId('screen');
  readonly log = byId('log');
  private live = byId('live');
  private keys = byId<HTMLInputElement>('keys');
  grid: Grid = { cols: 80, rows: 24, cw: 10 };

  private mode: 'busy' | 'prompt' | 'password' = 'busy';
  private label: Line = [];
  private past = -1;
  private draft = '';
  private busySince = 0;
  private caretAway = false;
  private follow = true;

  constructor(private on: Handlers) {
    this.keys.addEventListener('input', () => this.typed());
    this.keys.addEventListener('keydown', (e) => this.key(e));
    // Some phone keyboards send the form instead of an Enter key.
    byId('typing').addEventListener('submit', (e) => {
      e.preventDefault();
      this.enter();
    });
    document.addEventListener('selectionchange', () => this.paint());
    document.addEventListener('keydown', (e) => {
      if (document.activeElement !== this.keys && !e.metaKey && !e.ctrlKey && !e.altKey) this.focus();
    });
    this.screen.addEventListener('click', () => {
      if (window.getSelection()?.toString()) return;
      this.focus();
      this.on.tap();
    });
    this.screen.addEventListener('scroll', () => {
      this.follow = this.screen.scrollTop + this.screen.clientHeight >= this.screen.scrollHeight - this.grid.cw * 3;
    });
    const fit = () => this.fit();
    window.addEventListener('resize', fit);
    window.visualViewport?.addEventListener('resize', fit);
    window.visualViewport?.addEventListener('scroll', fit);
    this.fit();
    new ResizeObserver(() => this.toBottom()).observe(this.log);
  }

  focus(): void {
    this.keys.focus({ preventScroll: true });
  }

  private fit(): void {
    const view = window.visualViewport;
    const height = view?.height ?? window.innerHeight;
    // A phone keyboard makes the window shorter. That shouldn't shrink the letters.
    const tall = window.innerWidth < 700 ? Math.max(height, 600) : height;
    const grid = measure(window.innerWidth, tall, window.devicePixelRatio || 1);
    const root = document.documentElement.style;
    root.setProperty('--view', `${height}px`);
    this.screen.style.transform = view?.offsetTop ? `translateY(${view.offsetTop}px)` : '';
    grid.rows = Math.floor(height / (grid.cw * 2));
    if (grid.cw !== this.grid.cw || grid.cols !== this.grid.cols || grid.rows !== this.grid.rows) {
      this.grid = grid;
      root.setProperty('--cw', `${grid.cw}px`);
      root.setProperty('--ch', `${grid.cw * 2}px`);
      root.setProperty('--cols', String(grid.cols));
      this.on.resize(grid);
    }
    this.toBottom();
  }

  toBottom(force = false): void {
    if (force) this.follow = true;
    if (this.follow) this.screen.scrollTop = this.screen.scrollHeight;
  }

  /* ---------- writing ---------- */

  private spans(line: Line, into: HTMLElement): void {
    for (const s of line) {
      if (!s.tone) into.append(s.text);
      else {
        const el = document.createElement('span');
        el.className = s.tone === 'dir' ? 'folder' : s.tone;
        el.textContent = s.text;
        into.append(el);
      }
    }
  }

  /** What a real terminal would print. */
  print(line: Line): void {
    const el = document.createElement('div');
    el.className = 'line';
    this.spans(line, el);
    this.log.append(el);
    this.toBottom();
  }

  /** The game's own voice. `like this` picks out something you'd type. Returns how long it takes to arrive. */
  tell(text: string, delay = 0): number {
    const el = document.createElement('div');
    el.className = 'line game';
    let i = delay;
    for (const part of text.split(/(`[^`]+`)/)) {
      const code = part.startsWith('`') && part.endsWith('`') && part.length > 2;
      const box = code ? document.createElement('code') : el;
      for (const word of (code ? part.slice(1, -1) : part).split(/(?<=\s)/)) {
        if (!word) continue;
        const w = document.createElement('span');
        w.className = 'word';
        w.style.setProperty('--i', String(i++));
        w.textContent = word;
        box.append(w);
      }
      if (code) el.append(box);
    }
    this.log.append(el);
    this.toBottom();
    return i;
  }

  place(el: HTMLElement): void {
    this.log.append(el);
    this.toBottom(true);
  }

  clear(): void {
    this.log.replaceChildren();
    this.follow = true;
  }

  /* ---------- prompt ---------- */

  /** Shows a prompt. Anything typed while things were playing is already in it. */
  prompt(label: Line, password = false): void {
    this.label = label;
    this.mode = password ? 'password' : 'prompt';
    this.past = -1;
    if (password) this.keys.value = '';
    this.live.hidden = false;
    this.paint();
    this.toBottom(true);
  }

  /** The cell the cursor sits in, for whoever needs to walk to it. */
  caret(): DOMRect | null {
    return this.live.querySelector('.caret')?.getBoundingClientRect() ?? null;
  }

  /** Leaves the cursor's cell empty while it's on its way back. */
  awaitCaret(away: boolean): void {
    this.caretAway = away;
    this.paint();
  }

  /** Turns the prompt into a line of history. Returns the spot where the cursor was sitting. */
  private commit(text: string, tail = ''): HTMLElement {
    const el = document.createElement('div');
    el.className = 'line';
    this.spans(this.label, el);
    el.append(text);
    if (tail) el.append(tail);
    const spot = document.createElement('span');
    spot.className = 'cell';
    el.append(spot);
    this.log.append(el);
    this.live.hidden = true;
    return spot;
  }

  /** The place where the cursor was when Enter was last pressed. */
  leftFrom: HTMLElement | null = null;

  private paint(): void {
    if (this.mode === 'busy') return;
    const value = this.mode === 'password' ? '' : this.keys.value;
    const at = this.mode === 'password' ? 0 : (this.keys.selectionStart ?? value.length);
    const caret = document.createElement('span');
    const under = value[at] ?? '';
    caret.className = 'cell caret' + (this.caretAway ? ' away' : ' idle');
    caret.textContent = under;
    this.live.replaceChildren();
    this.spans(this.label, this.live);
    this.live.append(value.slice(0, at), caret, value.slice(at + 1));
  }

  private typed(): void {
    if (this.mode === 'busy') {
      this.on.hurry();
      return;
    }
    if (this.mode === 'password') this.on.whisper();
    this.past = -1;
    this.paint();
    this.toBottom(true);
  }

  private key(e: KeyboardEvent): void {
    // 229 means the key belongs to an input method, which still has a word open.
    if (e.isComposing && e.keyCode === 229) return;
    if (this.mode === 'busy') {
      // A finger still resting on Enter shouldn't skip the scene it just started.
      const quick = performance.now() - this.busySince < 350;
      if (e.key === 'Enter' || e.key === 'Tab') e.preventDefault();
      if (!e.repeat && !quick && !['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(e.key)) this.on.hurry();
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      this.enter();
      return;
    }
    if (e.ctrlKey && !e.metaKey && !e.altKey) {
      const k = e.key.toLowerCase();
      if (k === 'c' && !window.getSelection()?.toString()) {
        e.preventDefault();
        const text = this.mode === 'password' ? '' : this.keys.value;
        this.keys.value = '';
        this.commit(text, '^C');
        this.mode = 'busy';
        this.on.line('\u0003');
      } else if (k === 'l') {
        e.preventDefault();
        this.clear();
        this.paint();
      } else if (k === 'u') {
        e.preventDefault();
        this.set(this.keys.value.slice(this.keys.selectionStart ?? 0), 0);
      } else if (k === 'k') {
        e.preventDefault();
        this.set(this.keys.value.slice(0, this.keys.selectionStart ?? 0));
      } else if (k === 'a') {
        e.preventDefault();
        this.set(this.keys.value, 0);
      } else if (k === 'e') {
        e.preventDefault();
        this.set(this.keys.value);
      } else if (k === 'w') {
        e.preventDefault();
        const at = this.keys.selectionStart ?? 0;
        const cut = this.keys.value.slice(0, at).replace(/\S+\s*$/, '');
        this.set(cut + this.keys.value.slice(at), cut.length);
      }
      return;
    }
    if (this.mode === 'password') return;
    if (e.key === 'Tab') {
      e.preventDefault();
      this.tab();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const list = this.on.history();
      if (e.key === 'ArrowUp') {
        if (this.past < 0) {
          if (!list.length) return;
          this.draft = this.keys.value;
          this.past = list.length;
        }
        this.past = Math.max(0, this.past - 1);
        this.set(list[this.past]);
      } else if (this.past >= 0) {
        this.past++;
        if (this.past >= list.length) {
          this.past = -1;
          this.set(this.draft);
        } else this.set(list[this.past]);
      }
    }
  }

  /** Sends the line, as if Enter was pressed. */
  enter(): void {
    if (this.mode === 'busy') {
      this.on.hurry();
      return;
    }
    const text = this.keys.value;
    this.keys.value = '';
    this.leftFrom = this.commit(this.mode === 'password' ? '' : text);
    this.mode = 'busy';
    this.busySince = performance.now();
    this.caretAway = false;
    this.toBottom(true);
    this.on.line(text);
  }

  private set(value: string, caret = value.length): void {
    this.keys.value = value;
    this.keys.setSelectionRange(caret, caret);
    this.paint();
    this.toBottom(true);
  }

  private tab(): void {
    const at = this.keys.selectionStart ?? this.keys.value.length;
    const before = this.keys.value.slice(0, at);
    const { from, matches } = this.on.complete(before);
    if (!matches.length) return;
    let shared = matches[0];
    for (const m of matches) while (!m.startsWith(shared)) shared = shared.slice(0, -1);
    const tail = matches.length === 1 && !shared.endsWith('/') ? ' ' : '';
    if (from + shared.length + tail.length > before.length) {
      const next = before.slice(0, from) + shared + tail;
      this.set(next + this.keys.value.slice(at), next.length);
    } else if (matches.length > 1) {
      // Nothing left to fill in, so show the choices, like a second Tab in bash.
      const keep = this.keys.value;
      this.commit(keep);
      this.print([{ text: matches.map((m) => m.replace(/^.*\/(?=[^/])/, '')).join('  ') }]);
      this.live.hidden = false;
      this.set(keep, at);
    }
  }
}
