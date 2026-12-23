// Splits a typed line into words the way bash does: quotes, backslashes, ~, $NAME, * and ?.

import { byName, FileSystem, type Dir } from './fs';

export interface Surroundings {
  fs: FileSystem;
  cwd: Dir;
  user: string;
  vars: Record<string, string>;
  homeOf(user: string): string | null;
}

export type Parsed =
  | { ok: true; words: string[] }
  | { ok: false; why: 'quote' }
  | { ok: false; why: 'operator'; what: string };

interface Piece {
  text: string;
  /** Glob characters typed without quotes still mean something. */
  live: boolean;
}

const OPERATORS = ['&&', '||', '>>', '<<', '|', '>', '<', '&', ';', '(', ')', '`'];

export function split(line: string, at: Surroundings): Parsed {
  const words: Piece[][] = [];
  let word: Piece[] | null = null;
  const add = (text: string, live: boolean) => {
    word ??= [];
    const last = word[word.length - 1];
    if (last && last.live === live) last.text += text;
    else word.push({ text, live });
  };
  const variable = (from: number): [string, number] | null => {
    const m = /^\$(?:\{(\w+)\}|(\w+|\?))/.exec(line.slice(from));
    if (!m) return null;
    return [at.vars[m[1] ?? m[2]] ?? '', m[0].length];
  };

  let i = 0;
  while (i < line.length) {
    const c = line[i];
    if (c === ' ' || c === '\t') {
      if (word) words.push(word);
      word = null;
      i++;
    } else if (c === "'") {
      const end = line.indexOf("'", i + 1);
      if (end < 0) return { ok: false, why: 'quote' };
      add(line.slice(i + 1, end), false);
      i = end + 1;
    } else if (c === '"') {
      add('', false);
      i++;
      while (i < line.length && line[i] !== '"') {
        if (line[i] === '\\' && /["\\$`]/.test(line[i + 1] ?? '')) {
          add(line[i + 1], false);
          i += 2;
        } else if (line[i] === '$') {
          const v = variable(i);
          add(v ? v[0] : '$', false);
          i += v ? v[1] : 1;
        } else {
          add(line[i], false);
          i++;
        }
      }
      if (i >= line.length) return { ok: false, why: 'quote' };
      i++;
    } else if (c === '\\') {
      if (i + 1 < line.length) add(line[i + 1], false);
      i += 2;
    } else if (c === '#' && !word) {
      break;
    } else if (c === '$') {
      if (line[i + 1] === '(') return { ok: false, why: 'operator', what: '$(' };
      const v = variable(i);
      add(v ? v[0] : '$', true);
      i += v ? v[1] : 1;
    } else {
      const op = OPERATORS.find((o) => line.startsWith(o, i));
      if (op) return { ok: false, why: 'operator', what: op };
      if (c === '~' && !word) {
        const name = /^~([a-z][\w-]*)?(?=\/|\s|$)/.exec(line.slice(i));
        const home = name && (name[1] ? at.homeOf(name[1]) : at.vars.HOME);
        if (name && home) {
          add(home, false);
          i += name[0].length;
          continue;
        }
      }
      add(c, true);
      i++;
    }
  }
  if (word) words.push(word);
  return { ok: true, words: words.flatMap((w) => expand(w, at)) };
}

/** Turns *.txt into the files it matches. No match leaves the word as typed, like bash. */
function expand(word: Piece[], at: Surroundings): string[] {
  const text = word.map((p) => p.text).join('');
  if (!word.some((p) => p.live && /[*?]/.test(p.text))) return [text];
  const slash = text.lastIndexOf('/');
  const folder = text.slice(0, slash + 1);
  const escape = (s: string) => s.replace(/[.+^${}()|[\]\\*?]/g, '\\$&');
  const pattern = word
    .map((p) => (p.live ? escape(p.text).replace(/\\\*/g, '[^/]*').replace(/\\\?/g, '[^/]') : escape(p.text)))
    .join('')
    .slice(escape(folder).length);
  if (/[*?]/.test(folder)) return [text];
  const dir = at.fs.find(folder || '.', at.cwd, at.user);
  if (dir?.kind !== 'dir' || !at.fs.can(at.user, dir, 'read')) return [text];
  const re = new RegExp(`^${pattern}$`);
  const wantsHidden = text.slice(slash + 1).startsWith('.');
  const hits = [...dir.children.keys()]
    .filter((n) => re.test(n) && (wantsHidden || !n.startsWith('.')))
    .sort(byName);
  return hits.length ? hits.map((h) => folder + h) : [text];
}
