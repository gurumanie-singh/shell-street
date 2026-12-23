// Formats `ls` output the way GNU ls does, down to the column widths.

import { byName, type Dir, type Node } from './fs';
import { asNeeded } from './quote';

export interface Span {
  text: string;
  tone?: 'dir' | 'user' | 'dim';
}
export type Line = Span[];

export const plain = (text: string): Line => [{ text }];

export interface Entry {
  name: string;
  node: Node;
}

/** What one folder has to show for itself, sorted, with or without the hidden ones. */
export function entriesOf(dir: Dir, hidden: 'none' | 'almost' | 'all'): Entry[] {
  const out: Entry[] = [...dir.children.values()].map((node) => ({ name: node.name, node }));
  if (hidden === 'all') out.push({ name: '.', node: dir }, { name: '..', node: dir.parent });
  return out
    .filter((e) => hidden !== 'none' || !e.name.startsWith('.'))
    .sort((a, b) => byName(a.name, b.name));
}

/**
 * Names the way ls writes them. A name with a space in it gets quotes, and when `level` is set,
 * the others move over by one so that all the names still line up. `level` can also be the names to line up with.
 */
export function labels(entries: Entry[], level: boolean | string[]): string[] {
  const names = entries.map((e) => asNeeded(e.name));
  const odd = (Array.isArray(level) ? level : entries.map((e) => e.name)).some((n) => asNeeded(n) !== n);
  return level && odd ? names.map((n, i) => (n === entries[i].name ? ` ${n}` : n)) : names;
}

const tone = (e: Entry, label: string): Span => (e.node.kind === 'dir' ? { text: label, tone: 'dir' } : { text: label });

/** Column layout, following calculate_columns() and print_many_per_line() in coreutils' ls.c. */
export function columns(entries: Entry[], width: number, level: boolean | string[] = true): Line[] {
  const names = labels(entries, level);
  const n = entries.length;
  if (n === 0) return [];
  const MIN = 3;
  const most = Math.max(1, Math.min(n, Math.max(1, Math.floor(width / MIN))));
  let cols = 1;
  let widths: number[] = [];
  for (let tryCols = most; tryCols >= 1; tryCols--) {
    const w = new Array<number>(tryCols).fill(MIN);
    const rows = Math.ceil(n / tryCols);
    entries.forEach((_, i) => {
      const c = Math.floor(i / rows);
      w[c] = Math.max(w[c], names[i].length + (c === tryCols - 1 ? 0 : 2));
    });
    const total = w.reduce((a, b) => a + b, 0);
    if (total < width || tryCols === 1) {
      cols = tryCols;
      widths = w;
      break;
    }
  }
  const rows = Math.ceil(n / cols);
  const lines: Line[] = [];
  for (let r = 0; r < rows; r++) {
    const line: Line = [];
    for (let i = r, c = 0; i < n; i += rows, c++) {
      line.push(tone(entries[i], names[i]));
      if (i + rows < n) line.push({ text: ' '.repeat(widths[c] - names[i].length) });
    }
    lines.push(line);
  }
  return lines;
}

function permissions(node: Node): string {
  const bits = [4, 2, 1].map((_, i) => (node.mode >> (6 - i * 3)) & 7);
  const text = bits.map((b) => (b & 4 ? 'r' : '-') + (b & 2 ? 'w' : '-') + (b & 1 ? 'x' : '-')).join('');
  const sticky = node.mode & 0o1000 ? text.slice(0, 8) + (bits[2] & 1 ? 't' : 'T') : text;
  return (node.kind === 'dir' ? 'd' : '-') + sticky;
}

const sizeOf = (node: Node): number =>
  node.kind === 'dir' ? 4096 : new TextEncoder().encode(node.text).length;

const blocksOf = (node: Node): number => Math.ceil(sizeOf(node) / 4096) * 4;

const linksOf = (node: Node): number =>
  node.kind === 'dir' ? 2 + [...node.children.values()].filter((c) => c.kind === 'dir').length : 1;

function human(bytes: number): string {
  if (bytes < 1024) return String(bytes);
  const units = ['K', 'M', 'G'];
  let v = bytes;
  let u = -1;
  while (v >= 1024 && u < units.length - 1) {
    v /= 1024;
    u++;
  }
  return (v < 10 ? (Math.ceil(v * 10) / 10).toFixed(1) : String(Math.ceil(v))) + units[u];
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function stamp(d: Date, now: Date): string {
  const day = `${MONTHS[d.getMonth()]} ${String(d.getDate()).padStart(2)}`;
  const halfYear = 15778476 * 1000;
  const recent = d.getTime() > now.getTime() - halfYear && d.getTime() <= now.getTime();
  if (!recent) return `${day}  ${d.getFullYear()}`;
  return `${day} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** The `ls -l` table. `total` is only printed when listing a folder. */
export function longListing(entries: Entry[], opts: { human: boolean; total: boolean; now: Date }): Line[] {
  const size = (n: Node) => (opts.human ? human(sizeOf(n)) : String(sizeOf(n)));
  const widest = (f: (n: Node) => string) => Math.max(0, ...entries.map((e) => f(e.node).length));
  const w = {
    links: widest((n) => String(linksOf(n))),
    owner: widest((n) => n.owner),
    size: widest(size),
  };
  const names = labels(entries, true);
  const lines: Line[] = entries.map((e, i) => [
    {
      text:
        [
          permissions(e.node),
          String(linksOf(e.node)).padStart(w.links),
          e.node.owner.padEnd(w.owner),
          e.node.owner.padEnd(w.owner),
          size(e.node).padStart(w.size),
          stamp(e.node.mtime, opts.now),
        ].join(' ') + ' ',
    },
    tone(e, names[i]),
  ]);
  if (opts.total) {
    const blocks = entries.reduce((sum, e) => sum + blocksOf(e.node), 0);
    lines.unshift(plain(`total ${opts.human ? (blocks ? human(blocks * 1024) : '0') : blocks}`));
  }
  return lines;
}
