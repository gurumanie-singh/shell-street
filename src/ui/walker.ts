// The cursor while it's between places: hopping from the prompt into a scene, and back again.

import { hero, type Hat } from '../scenes/sprites';
import { FONT, FONT_WEIGHT, INK, hop, hump, smooth, type Point } from '../scenes/stage';

/** Where to stand, and how big one cell of the terminal is there. */
export type Spot = () => (Point & { asleep: boolean }) | null;

export class Walker {
  private canvas = document.createElement('canvas');
  private g = this.canvas.getContext('2d')!;
  private run = 0;

  constructor() {
    this.canvas.id = 'walker';
    this.canvas.hidden = true;
    this.canvas.setAttribute('aria-hidden', 'true');
    document.body.append(this.canvas);
  }

  hide(): void {
    this.run++;
    this.canvas.hidden = true;
  }

  /** Draws one moment of a hop. k runs from 0 to 1. Returns false when there's nowhere to go. */
  show(from: Spot, to: Spot, k: number, cw: number, hat: Hat | null, puzzled = false): boolean {
    const a = from();
    const b = to();
    if (!a || !b) {
      this.canvas.hidden = true;
      return false;
    }
    const unit = cw / 10;
    const dpr = window.devicePixelRatio || 1;
    const w = 70;
    const h = 100;
    const pw = Math.ceil(w * unit * dpr);
    const ph = Math.ceil(h * unit * dpr);
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw;
      this.canvas.height = ph;
      this.canvas.style.width = `${pw / dpr}px`;
      this.canvas.style.height = `${ph / dpr}px`;
    }
    // Prompt to prompt, it only wakes up for the jump.
    const awake = a.asleep && b.asleep ? hump(k) * (puzzled ? 1 : 0.7) : a.asleep ? k : b.asleep ? 1 - k : 1;
    const at = hop(a, b, a.asleep ? k * k * 0.35 + k * 0.65 : smooth(k), (a.asleep ? 26 : 34) * unit);
    this.g.setTransform(unit * dpr, 0, 0, unit * dpr, 0, 0);
    this.g.clearRect(0, 0, w, h);
    hero(this.g, w / 2, h - 10, { awake, hat, look: puzzled && k > 0.3 && k < 0.7 ? (k < 0.5 ? -1 : 1) : 0 });
    if (puzzled && awake > 0.5) {
      this.g.font = `${FONT_WEIGHT} 17px ${FONT}`;
      this.g.textAlign = 'center';
      this.g.fillStyle = INK.lamp;
      this.g.fillText('?', w / 2, h - 78);
    }
    this.canvas.style.transform = `translate(${at.x - (w / 2) * unit}px, ${at.y - (h - 10) * unit}px)`;
    this.canvas.hidden = false;
    return true;
  }

  /** Plays a whole hop by itself. */
  async go(from: Spot, to: Spot, seconds: number, cw: () => number, hat: Hat | null, puzzled = false): Promise<void> {
    const time = puzzled ? 0.8 : seconds;
    const id = ++this.run;
    const start = performance.now();
    await new Promise<void>((done) => {
      const step = (now: number) => {
        if (id !== this.run) return done();
        const k = Math.min(1, (now - start) / 1000 / time);
        if (!this.show(from, to, k, cw(), hat, puzzled) || k >= 1) {
          if (id === this.run) this.canvas.hidden = true;
          return done();
        }
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }
}
