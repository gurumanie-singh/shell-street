// Plays scenes in the scrollback. A finished scene stays behind as a still picture,
// so scrolling up is a comic strip of everything you've done.

import { CELL_W, Stage, seg, type Point, type Scene } from '../scenes/stage';
import type { Terminal } from './terminal';
import type { Spot, Walker } from './walker';

interface Played {
  scene: Scene;
  box: HTMLElement;
  canvas: HTMLCanvasElement;
  stage: Stage;
  t: number;
  now: number;
  done: boolean;
  near: boolean;
}

export interface PlayOptions {
  /** 1 is the full performance. Higher is quicker. */
  rate?: number;
  /** Called each time the scene reaches a line of output. */
  onPrint?: (index: number) => void;
  onHold?: () => void;
  onEnd?: () => void;
  /** Keep blinking and twinkling after the end, until something else plays. */
  linger?: boolean;
  still?: boolean;
}

export class Player {
  private strip: Played[] = [];
  private current: { played: Played; finish: () => void; released: boolean } | null = null;
  private lingering: Played | null = null;
  private watcher: IntersectionObserver;

  constructor(
    private term: Terminal,
    private walker: Walker,
  ) {
    // Pictures that are far off screen give their memory back until you scroll near them again.
    this.watcher = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const p = this.strip.find((s) => s.box === e.target);
          if (!p) continue;
          p.near = e.isIntersecting;
          if (!p.done) continue;
          if (p.near) this.draw(p);
          else p.canvas.width = p.canvas.height = 0;
        }
      },
      { root: term.screen, rootMargin: '100% 0px' },
    );
  }

  private draw(p: Played): void {
    const dpr = window.devicePixelRatio || 1;
    const unit = this.term.grid.cw / CELL_W;
    const w = Math.round(p.stage.width * unit * dpr);
    const h = Math.round(p.stage.height * unit * dpr);
    if (p.canvas.width !== w || p.canvas.height !== h) {
      p.canvas.width = w;
      p.canvas.height = h;
    }
    p.stage.begin(unit * dpr);
    p.scene.draw(p.stage, p.t, p.now);
  }

  private size(p: Played): void {
    const { cw } = this.term.grid;
    // A picture made for a wider window shrinks to fit a narrower one.
    const fit = Math.min(1, this.term.grid.cols / p.scene.cols);
    p.box.style.width = `${p.scene.cols * cw * fit}px`;
    p.box.style.height = `${p.scene.rows * cw * 2 * fit}px`;
    p.box.style.marginBottom = p.scene.settles && !p.done ? `${-cw * 2}px` : p.scene.settles ? `${-cw * 2 * fit}px` : '';
  }

  /** Called when the window changes size. */
  resize(): void {
    for (const p of this.strip) {
      this.size(p);
      if (p.done && p.near) this.draw(p);
    }
  }

  forget(): void {
    this.lingering = null;
    this.strip.forEach((p) => this.watcher.unobserve(p.box));
    this.strip = [];
  }

  /** Jumps to the end of whatever is playing, or up to the door if it's waiting for a password. */
  hurry(): void {
    const c = this.current;
    if (!c) return;
    const { scene } = c.played;
    if (scene.hold !== undefined && !c.released) {
      c.played.t = Math.max(c.played.t, scene.hold);
      return;
    }
    c.finish();
  }

  poke(): void {
    const p = this.current?.played;
    p?.scene.poke?.(p.now);
  }

  /** The scene stopped at a door. This opens it, or doesn't. */
  release(ok: boolean): void {
    const c = this.current;
    if (!c || c.released) return;
    c.released = true;
    c.played.scene.answer?.(ok);
  }

  /** Turns a point in a scene into a place on the page. */
  private spot(p: Played, at: Point): Spot {
    return () => {
      const r = p.box.getBoundingClientRect();
      const unit = r.width / p.stage.width;
      return { x: r.left + at.x * unit, y: r.top + at.y * unit, asleep: false };
    };
  }

  private cell(el: () => DOMRect | null): Spot {
    return () => {
      const r = el();
      // A sleeping cursor has no legs, so it sits a little lower than where its feet would be.
      return r ? { x: r.left + r.width / 2, y: r.bottom + r.height * 0.16, asleep: true } : null;
    };
  }

  exitSpot(): Spot | null {
    const p = this.strip[this.strip.length - 1];
    return p?.scene.exit ? this.spot(p, p.scene.exit) : null;
  }

  caretSpot(): Spot {
    return this.cell(() => this.term.caret());
  }

  play(scene: Scene, o: PlayOptions = {}): Promise<void> {
    this.settle();
    const box = document.createElement('div');
    box.className = 'scene';
    const canvas = document.createElement('canvas');
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', scene.label);
    box.append(canvas);
    const stage = new Stage(canvas.getContext('2d')!, scene.cols, scene.rows);
    const played: Played = { scene, box, canvas, stage, t: 0, now: 0, done: false, near: true };
    this.strip.push(played);
    this.size(played);
    this.term.place(box);
    this.watcher.observe(box);

    const rate = o.rate ?? 1;
    const from = this.term.leftFrom;
    const start = this.cell(() => from?.getBoundingClientRect() ?? null);
    let printed = 0;
    let held = false;

    return new Promise((resolve) => {
      let last = performance.now();
      let over = false;
      const prints = () => {
        while (scene.prints && printed < scene.prints.length && played.t >= scene.prints[printed]) o.onPrint?.(printed++);
      };
      const finish = () => {
        if (over) return;
        over = true;
        played.t = scene.end;
        prints();
        this.walker.hide();
        played.done = true;
        this.size(played);
        this.draw(played);
        canvas.setAttribute('aria-label', scene.label);
        this.current = null;
        if (o.linger) this.lingering = played;
        o.onEnd?.();
        resolve();
        if (o.linger) requestAnimationFrame(idle);
      };
      const idle = (at: number) => {
        if (this.lingering !== played) return;
        played.now += Math.min(0.05, (at - last) / 1000);
        last = at;
        if (played.near && !document.hidden) this.draw(played);
        requestAnimationFrame(idle);
      };
      this.current = { played, finish, released: false };
      const me = this.current;

      const frame = (at: number) => {
        if (over) return;
        const dt = Math.min(0.05, (at - last) / 1000);
        last = at;
        played.now += dt;
        played.t += dt * rate;
        const waiting = scene.hold !== undefined && !me.released;
        if (waiting && played.t >= scene.hold!) {
          played.t = scene.hold!;
          if (!held) {
            held = true;
            o.onHold?.();
          }
        }
        prints();
        this.draw(played);
        const e = scene.enter;
        if (e && from && played.t < e.to) {
          const k = seg(played.t, e.from, e.to);
          // Wide awake first, then the jump.
          this.walker.show(start, this.spot(played, e.land), k, this.term.grid.cw, scene.hat ?? false);
        } else this.walker.hide();
        if (!waiting && played.t >= scene.end) return finish();
        requestAnimationFrame(frame);
      };

      if (o.still) {
        if (scene.hold !== undefined) {
          played.t = scene.hold;
          this.draw(played);
          held = true;
          o.onHold?.();
          const poll = () => (me.released ? finish() : requestAnimationFrame(poll));
          poll();
        } else finish();
        return;
      }
      this.draw(played);
      requestAnimationFrame((at) => {
        last = at;
        frame(at);
      });
    });
  }

  /** Stops the last picture from twinkling. */
  settle(): void {
    this.lingering = null;
  }
}
