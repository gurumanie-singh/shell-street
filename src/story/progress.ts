// What the player has done so far, and how it's kept between visits.

import type { Session } from '../linux/shell';

export interface Progress {
  /** Folders with the light on. */
  lit: Set<string>;
  /** Folders the player has seen the door of. */
  known: Set<string>;
  read: Set<string>;
  been: Set<string>;
  /** Commands that have worked at least once. */
  used: Set<string>;
  /** One-off remarks that have been made. */
  told: Set<string>;
  /** How far the hints have got, for each step. */
  hints: Record<string, number>;
  step: number;
  finished: boolean;
}

export const fresh = (): Progress => ({
  lit: new Set(),
  known: new Set(['/home/player']),
  read: new Set(),
  been: new Set(['/home/player']),
  used: new Set(),
  told: new Set(),
  hints: {},
  step: 0,
  finished: false,
});

export interface Saved {
  v: 1;
  born: number;
  sessions: Session[];
  history: string[];
  progress: Omit<Progress, 'lit' | 'known' | 'read' | 'been' | 'used' | 'told'> & Record<'lit' | 'known' | 'read' | 'been' | 'used' | 'told', string[]>;
}

const KEY = 'shell-street';
const SETS = ['lit', 'known', 'read', 'been', 'used', 'told'] as const;

export function save(data: { born: number; sessions: Session[]; history: string[]; progress: Progress }): void {
  const p = data.progress;
  const lists = Object.fromEntries(SETS.map((k) => [k, [...p[k]]])) as Record<(typeof SETS)[number], string[]>;
  const progress: Saved['progress'] = { step: p.step, hints: p.hints, finished: p.finished, ...lists };
  try {
    localStorage.setItem(KEY, JSON.stringify({ v: 1, born: data.born, sessions: data.sessions, history: data.history.slice(-200), progress } satisfies Saved));
  } catch {
    // Private windows can refuse to store anything. The game still works, it just forgets.
  }
}

export function load(): { born: number; sessions: Session[]; history: string[]; progress: Progress } | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null;
    if (raw?.v !== 1 || !raw.sessions.length) return null;
    const sets = Object.fromEntries(SETS.map((k) => [k, new Set(raw.progress[k])])) as Record<(typeof SETS)[number], Set<string>>;
    const { step, hints, finished } = raw.progress;
    if (!Number.isInteger(step) || !Number.isFinite(raw.born)) return null;
    const progress: Progress = { step, hints: hints ?? {}, finished: Boolean(finished), ...sets };
    return { born: raw.born, sessions: raw.sessions, history: raw.history ?? [], progress };
  } catch {
    return null;
  }
}

export function forget(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing was stored, so there's nothing to forget.
  }
}
