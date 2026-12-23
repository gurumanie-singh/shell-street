// Drawing on the terminal's own grid. One text cell is 10 × 20 units, and one fat
// art pixel is 5 units, so letters, lines and sprites all line up with each other.

import type { Hat } from './sprites';

export const CELL_W = 10;
export const CELL_H = 20;
export const PX = 5;

export const INK = {
  night: '#000000',
  cream: '#FFF6E0',
  shade: '#D8C7A0',
  dusk: '#2B1D3B',
  tan: '#E0B98C',
  folder: '#6CA8FF',
  line: '#C9CDD6',
  dim: '#8B9099',
  lamp: '#F6C453',
  glow: '#FFF1C9',
  hat: '#F2B632',
  pupil: '#1A1020',
} as const;

export const FONT = '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
export const FONT_WEIGHT = 500;

export const clamp = (v: number, lo = 0, hi = 1): number => Math.max(lo, Math.min(hi, v));
export const mix = (a: number, b: number, x: number): number => a + (b - a) * x;
export const seg = (t: number, a: number, b: number): number => (b <= a ? (t >= b ? 1 : 0) : clamp((t - a) / (b - a)));
export const smooth = (x: number): number => (x < 0.5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2);
export const swing = (x: number): number => (x < 0.5 ? 4 * x * x * x : 1 - (2 - 2 * x) ** 3 / 2);
export const hump = (x: number): number => Math.sin(clamp(x) * Math.PI);

export interface Point {
  x: number;
  y: number;
}

/** A point on a hop from one place to another. */
export function hop(a: Point, b: Point, k: number, height: number): Point {
  return { x: mix(a.x, b.x, k), y: mix(a.y, b.y, k) - hump(k) * height };
}

/** A stretch of a scene's time. `at(t)` says how far through it we are, from 0 to 1. */
export class Beat {
  constructor(
    readonly from: number,
    readonly to: number,
  ) {}
  at(t: number): number {
    return seg(t, this.from, this.to);
  }
}

/** Lays beats one after another, so a scene reads like a list of things that happen. */
export class Timeline {
  end = 0;
  next(seconds: number, gap = 0): Beat {
    const from = this.end + gap;
    this.end = from + seconds;
    return new Beat(from, this.end);
  }
  /** Starts at a fixed time and stretches the timeline if it runs past the end. */
  place(from: number, seconds: number): Beat {
    this.end = Math.max(this.end, from + seconds);
    return new Beat(from, from + seconds);
  }
  wait(seconds: number): void {
    this.end += seconds;
  }
}

export type Pen = CanvasRenderingContext2D;

export function sheet(w: number, h: number): Pen {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas.getContext('2d')!;
}

export function fill(g: Pen, x: number, y: number, w: number, h: number, color: string): void {
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
}

interface TextOptions {
  color?: string;
  alpha?: number;
  /** Paint black cells behind the letters, as a terminal does. */
  solid?: boolean;
  /** Moves each letter up or down, given its middle. */
  bounce?: (x: number) => number;
}

export class Stage {
  /** Scale from units to device pixels. */
  scale = 1;
  constructor(
    readonly g: Pen,
    readonly cols: number,
    readonly rows: number,
  ) {}

  get width(): number {
    return this.cols * CELL_W;
  }
  get height(): number {
    return this.rows * CELL_H;
  }

  begin(scale: number): void {
    this.scale = scale;
    const { g } = this;
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.globalAlpha = 1;
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, this.width, this.height);
    g.font = `${FONT_WEIGHT} ${CELL_W / 0.6}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
  }

  /** Writes on the grid: every letter gets its own cell. x and y are the top left of the first cell. */
  text(str: string, x: number, y: number, o: TextOptions = {}): void {
    const { g } = this;
    const alpha = o.alpha ?? 1;
    if (alpha <= 0) return;
    const letters = [...str];
    if (o.solid) {
      g.globalAlpha = alpha;
      g.fillStyle = INK.night;
      letters.forEach((_, i) => {
        const dy = o.bounce?.(x + i * CELL_W + CELL_W / 2) ?? 0;
        g.fillRect(x + i * CELL_W, y + dy, CELL_W + 0.4, CELL_H);
      });
    }
    g.globalAlpha = alpha;
    g.fillStyle = o.color ?? INK.cream;
    letters.forEach((ch, i) => {
      if (ch === ' ') return;
      const mid = x + i * CELL_W + CELL_W / 2;
      g.fillText(ch, mid, y + 15 + (o.bounce?.(mid) ?? 0));
    });
    g.globalAlpha = 1;
  }

  /** The same, centred on x. */
  centred(str: string, x: number, y: number, o: TextOptions = {}): void {
    this.text(str, x - ([...str].length * CELL_W) / 2, y, o);
  }

  image(art: CanvasImageSource & { width: number; height: number }, x: number, y: number, px = PX, alpha = 1): void {
    if (alpha <= 0) return;
    this.g.globalAlpha = alpha;
    this.g.imageSmoothingEnabled = false;
    this.g.drawImage(art, x, y, art.width * px, art.height * px);
    this.g.globalAlpha = 1;
  }

  rect(x: number, y: number, w: number, h: number, color: string, alpha = 1): void {
    this.g.globalAlpha = alpha;
    fill(this.g, x, y, w, h, color);
    this.g.globalAlpha = 1;
  }

  /** A rectangle with its edges on whole screen pixels, so blocks side by side never show a gap. */
  block(x: number, y: number, w: number, h: number, color: string, alpha = 1): void {
    const at = (v: number) => Math.round(v * this.scale) / this.scale;
    this.rect(at(x), at(y), at(x + w) - at(x), at(y + h) - at(y), color, alpha);
  }

  /** A thin line through any number of points. */
  path(points: [number, number][], alpha = 0.6, color: string = INK.line, width = 1.5): void {
    if (alpha <= 0 || points.length < 2) return;
    const { g } = this;
    g.globalAlpha = alpha;
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineJoin = 'miter';
    g.lineCap = 'square';
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
    g.globalAlpha = 1;
  }

  /** A floor made of short pieces, so it can sag under whoever is standing on it. */
  floor(x0: number, x1: number, y: (x: number) => number, alpha: (x: number) => number): void {
    const { g } = this;
    g.fillStyle = INK.line;
    for (let x = x0; x < x1 - 0.01; x += CELL_W) {
      const w = Math.min(CELL_W, x1 - x);
      g.globalAlpha = alpha(x + w / 2);
      g.fillRect(x, y(x + w / 2) - 0.75, w, 1.5);
    }
    g.globalAlpha = 1;
  }
}

/** What a scene has to be able to do. Every frame is drawn from the time alone, so skipping is just jumping. */
export interface Scene {
  cols: number;
  rows: number;
  /** Read out by screen readers in place of the picture. */
  label: string;
  end: number;
  /** `t` is the scene's own time and stops at `end`. `now` keeps running, for blinking and twinkling. */
  draw(stage: Stage, t: number, now: number): void;
  /** Where the cursor lands when it hops in from the prompt, and when. */
  enter?: { from: number; to: number; land: Point };
  /** Where the cursor is standing when the scene ends. */
  exit?: Point;
  hat?: Hat | null;
  /** Times at which the next line of output is printed. Everything left over prints at the end. */
  prints?: number[];
  /** Waits here until `answer` is called. */
  hold?: number;
  answer?(ok: boolean): void;
  /** Someone pressed a key while the scene was waiting. */
  poke?(now: number): void;
  /** The bottom row sits on top of the first line of output, so words can settle into it. */
  settles?: boolean;
}
