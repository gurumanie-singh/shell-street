// What the player changes on the street has to come back exactly the same on the next visit.

import { describe, expect, it } from 'vitest';
import { apply, changes, isChange } from '../src/linux/diff';
import type { FileSystem, Node } from '../src/linux/fs';
import { Shell } from '../src/linux/shell';
import { ACCOUNTS, buildStreet } from '../src/linux/world';

const born = new Date('2026-12-01T20:00:00Z');

/** Everything there is to know about a street, as text. */
function whole(fs: FileSystem): string[] {
  const list = (n: Node, path: string): string[] => [
    `${path} ${n.kind} ${n.owner} ${n.mode.toString(8)} ${n.mtime.getTime()} ${n.kind === 'file' ? JSON.stringify(n.text) : ''}`,
    ...(n.kind === 'dir' ? [...n.children.values()].flatMap((c) => list(c, `${path}/${c.name}`)) : []),
  ];
  return list(fs.root, '').sort();
}

function play(user: string, lines: string[]): FileSystem {
  const fs = buildStreet(born);
  const shell = new Shell(fs, ACCOUNTS, [{ user, cwd: ACCOUNTS[user].home, old: null, login: true }]);
  for (const l of lines) shell.run(l);
  return fs;
}

function reload(fs: FileSystem): FileSystem {
  const saved = JSON.parse(JSON.stringify(changes(buildStreet(born), fs))) as unknown[];
  for (const c of saved) expect(isChange(c, Object.keys(ACCOUNTS)), JSON.stringify(c)).toBe(true);
  const again = buildStreet(born);
  apply(again, saved as never);
  return again;
}

describe('the street between two visits', () => {
  it('needs no notes when nothing has changed', () => {
    expect(changes(buildStreet(born), buildStreet(born))).toEqual([]);
  });

  it.each([
    ['new folders and files', 'alex', ['mkdir party', 'touch party/guest-list.txt', 'mkdir -p a/b/c', 'touch "a/b/my file.txt"']],
    ['copies', 'nova', ['cp star-map.txt spare-map.txt', 'cp -r album pictures', 'cp to-do.txt star-map.txt']],
    ['moved things', 'nova', ['mv untitled.txt comet.txt', 'mv comet.txt album', 'mv album pictures', 'mv pictures /tmp']],
    ['things that are gone', 'remy', ['rm crumbs.txt', 'rm receipt*', 'rmdir shoebox', 'rm -r hangar']],
    ['a file that became a folder, and the other way around', 'remy', ['rm crumbs.txt', 'mkdir crumbs.txt', 'touch crumbs.txt/x', 'rmdir shoebox', 'touch shoebox']],
    ['a folder with an old name and new things in it', 'nova', ['mv album x', 'mkdir album', 'touch album/new.txt', 'mv x/moon.txt album']],
    ['long names and deep folders', 'alex', [`mkdir ${'x'.repeat(255)}`, `mkdir -p ${Array(80).fill('deep').join('/')}`, `touch '${'\u{1f98a}'.repeat(63)}'`, `touch ${'x'.repeat(256)}`]],
    ['root sweeping everything clean', 'root', ['rm -r /home/* /bin /etc /tmp /root', 'touch /tmp/it-was-me']],
  ])('remembers %s', (_, user, lines) => {
    const fs = play(user, lines);
    expect(changes(buildStreet(born), fs).length).toBeGreaterThan(0);
    expect(whole(reload(fs))).toEqual(whole(fs));
  });

  it('remembers a long, messy evening', () => {
    const verbs = ['mkdir -p', 'touch', 'cp -r', 'mv', 'rm -r', 'rmdir'];
    const names = ['a', 'b', 'a/b', 'b/a', 'a/b/c', 'hangar', 'shoebox', 'hangar/a', 'crumbs.txt', '~', '/tmp', '/tmp/a'];
    let n = 7;
    const pick = <T>(list: T[]): T => list[(n = (n * 73 + 41) % 9973) % list.length];
    for (let round = 0; round < 25; round++) {
      const lines = Array.from({ length: 30 }, () => {
        const verb = pick(verbs);
        return verb === 'cp -r' || verb === 'mv' ? `${verb} ${pick(names)} ${pick(names)}` : `${verb} ${pick(names)}`;
      });
      const fs = play(round % 2 ? 'remy' : 'root', lines);
      expect(whole(reload(fs)), lines.join('\n')).toEqual(whole(fs));
    }
  });

  it('skips what no longer fits, instead of falling over', () => {
    const fs = buildStreet(born);
    apply(fs, [
      { at: '/home/player/gone/away.txt', owner: 'player', mode: 0o644, mtime: 0, text: 'x' },
      { gone: '/home/player/never-was' },
      { gone: '/home' },
      { at: '/home/alex', owner: 'alex', mode: 0o644, mtime: 0, text: 'not a house' },
    ]);
    expect(whole(fs)).toEqual(whole(buildStreet(born)));
  });
});
