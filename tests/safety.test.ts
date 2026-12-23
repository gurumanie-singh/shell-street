// Keeps the site closed: what the page may load, what the deploy may do, and what typed text can reach.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'vite';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Shell } from '../src/linux/shell';
import { ACCOUNTS, buildStreet } from '../src/linux/world';
import { fresh, load, save } from '../src/story/progress';
import { Story } from '../src/story/story';

const root = join(import.meta.dirname, '..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');
const files = (dir: string) => readdirSync(join(root, dir), { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name));
const street = () => new Shell(buildStreet(new Date()), ACCOUNTS, [{ user: 'player', cwd: '/home/player', old: null, login: true }]);
const text = (o: { lines: { text: string }[][] }) => o.lines.map((l) => l.map((s) => s.text).join('')).join('\n');

describe('typed text', () => {
  it.each(['constructor', '__proto__', 'toString', 'hasOwnProperty'])('%s is only a word', (word) => {
    const shell = street();
    expect(text(shell.run(`echo $${word}`))).toBe('');
    expect(text(shell.run(`su ${word}`))).toBe(`su: user ${word} does not exist or the user entry does not contain all the required fields`);
    expect(new Story(shell, fresh()).after(shell.run(word)).lines.join()).not.toMatch(/native code|\[object/);
  });

  it('no pattern can hang the page', () => {
    const start = performance.now();
    street().run(`cat ${'*'.repeat(400)}q ${'*?'.repeat(200)}q ${'*e'.repeat(200)}q`);
    expect(performance.now() - start).toBeLessThan(1000);
  });

  it('is never turned into HTML or code', () => {
    const risky = /innerHTML|outerHTML|insertAdjacentHTML|document\.write|srcdoc|\beval\(|new Function|javascript:/;
    for (const file of [...files('src'), ...files('public').filter((f) => /\.(html|svg)$/.test(f)), join(root, 'index.html')]) {
      expect(readFileSync(file, 'utf8'), file).not.toMatch(risky);
    }
  });
});

describe('a saved game', () => {
  let kept: string | null = null;
  const good = () => {
    vi.stubGlobal('localStorage', { getItem: () => kept, setItem: (_: string, v: string) => (kept = v), removeItem: () => (kept = null) });
    save({ born: Date.now(), sessions: [{ user: 'player', cwd: '/home/player/docs', old: '/home/player', login: true }], history: ['ls'], street: [{ gone: '/home/player/notes.txt' }], progress: fresh() });
    return JSON.parse(kept!);
  };
  afterEach(() => vi.unstubAllGlobals());

  it('comes back the way it was left', () => {
    good();
    expect(load()).toMatchObject({ history: ['ls'], sessions: [{ user: 'player', cwd: '/home/player/docs' }], street: [{ gone: '/home/player/notes.txt' }], progress: { step: 0 } });
  });

  it('from before the street could change still works', () => {
    const save = good();
    delete save.street;
    save.progress.finished = true;
    kept = JSON.stringify(save);
    expect(load()).toMatchObject({ street: [], progress: { step: 0 } });
  });

  it.each<[string, (s: any) => void]>([
    ['a visit that is not a visit', (s) => (s.sessions = [{ user: 1 }])],
    ['no visits', (s) => (s.sessions = [])],
    ['a history that is not text', (s) => (s.history = [{ length: 9 }])],
    ['a step that does not exist', (s) => (s.progress.step = -1)],
    ['hints that are not counts', (s) => (s.progress.hints = { a: 'b' })],
    ['rooms that are not a list', (s) => (s.progress.lit = 'all')],
    ['an impossible date', (s) => (s.born = 1e300)],
    ['a street that is not a list', (s) => (s.street = { length: 1 })],
    ['a change that climbs out of its folder', (s) => (s.street = [{ gone: '/home/player/../../etc' }])],
    ['a file without a place', (s) => (s.street = [{ at: 'notes.txt', owner: 'player', mode: 0o644, mtime: 0, text: '' }])],
    ['a file that belongs to nobody', (s) => (s.street = [{ at: '/tmp/a', owner: 'constructor', mode: 0o644, mtime: 0, text: '' }])],
    ['a file with something else in it', (s) => (s.street = [{ at: '/tmp/a', owner: 'player', mode: 0o644, mtime: 0, text: { a: 1 } }])],
  ])('is thrown away if it has %s', (_, spoil) => {
    const save = good();
    spoil(save);
    kept = JSON.stringify(save);
    expect(load()).toBeNull();
  });
});

describe('the published site', async () => {
  const made = await build({ root, logLevel: 'silent', build: { write: false } });
  const output = (Array.isArray(made) ? made[0] : made) as { output: { fileName: string; source?: string | Uint8Array }[] };
  const page = String(output.output.find((f) => f.fileName === 'index.html')!.source).replaceAll('&#39;', "'");

  it('only lets the page use its own files', () => {
    const policy = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(page)![1];
    for (const rule of ["default-src 'none'", "script-src 'self'", "style-src 'self'", "base-uri 'none'", "form-action 'none'", "require-trusted-types-for 'script'"]) {
      expect(policy).toContain(rule);
    }
    expect(policy).not.toMatch(/unsafe|\*|https?:|data:/);
    expect(page.indexOf('Content-Security-Policy')).toBeLessThan(page.search(/<script|<link/));
  });

  it.each([
    ['the game', () => page],
    ['the 404 page', () => read('public/404.html')],
  ])('%s has no scripts or styles written into it, and nothing from other sites', (_, html) => {
    expect(html()).toContain("default-src 'none'");
    expect(html()).not.toMatch(/<script(?![^>]*\ssrc=)|<style|\son\w+=|\sstyle=/i);
    for (const [, url] of html().matchAll(/<(?:script|img|link rel="(?:icon|stylesheet)")[^>]*\s(?:src|href)="([^"]+)"/g)) expect(url).toMatch(/^\.?\//);
  });

  it('publishes nothing it does not need', () => {
    expect(output.output.map((f) => f.fileName).filter((f) => !/^(index\.html|assets\/[\w.-]+\.(js|css|woff2))$/.test(f))).toEqual([]);
    expect(files('public').map((f) => f.split('/').pop()).sort()).toEqual(['404.css', '404.html', 'CNAME', 'favicon.svg', 'og.png', 'robots.txt']);
  });
});

describe('the deploy', () => {
  const flows = files('.github/workflows').map((f) => readFileSync(f, 'utf8'));

  it('gives no rights by default', () => {
    for (const flow of flows) expect(flow).toMatch(/^permissions: \{\}$/m);
  });

  it('pins every action to an exact commit', () => {
    for (const [, used] of flows.join('\n').matchAll(/uses:\s*(\S+)/g)) expect(used).toMatch(/^actions\/[\w-]+@[0-9a-f]{40}$/);
  });
});
