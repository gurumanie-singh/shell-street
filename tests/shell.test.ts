import { beforeEach, describe, expect, it } from 'vitest';
import { FileSystem, byName } from '../src/linux/fs';
import { Shell } from '../src/linux/shell';
import { ACCOUNTS, buildStreet } from '../src/linux/world';

const text = (o: { lines: { text: string }[][] }) => o.lines.map((l) => l.map((s) => s.text).join('')).join('\n');

let shell: Shell;
beforeEach(() => {
  shell = new Shell(buildStreet(new Date()), ACCOUNTS, [{ user: 'player', cwd: '/home/player', old: null, login: true }]);
});

describe('other people', () => {
  it('keeps you out of their houses', () => {
    expect(text(shell.run('cd /home/alex'))).toBe('bash: cd: /home/alex: Permission denied');
    expect(text(shell.run('ls /home/alex'))).toBe("ls: cannot open directory '/home/alex': Permission denied");
    expect(text(shell.run('cat /home/alex/plans.txt'))).toBe('cat: /home/alex/plans.txt: Permission denied');
    expect(text(shell.run('cat /etc/shadow'))).toBe('cat: /etc/shadow: Permission denied');
  });

  it('su - moves you in, exit brings you back', () => {
    shell.run('cd docs');
    expect(shell.run('su - alex').act).toEqual({ kind: 'ask', user: 'alex' });
    expect(text(shell.answer('lantern'))).toBe('');
    expect([shell.user, shell.now.cwd, shell.place]).toEqual(['alex', '/home/alex', '~']);
    expect(text(shell.run('ls'))).toBe('plans.txt  thank-you.txt  workshop');
    expect(text(shell.run('exit'))).toBe('logout');
    expect([shell.user, shell.place]).toEqual(['player', '~/docs']);
  });

  it('su without the dash leaves you standing where you were', () => {
    shell.run('su alex');
    shell.answer('lantern');
    expect(shell.place).toBe('/home/player');
    expect(text(shell.run('ls'))).toBe("ls: cannot open directory '.': Permission denied");
    shell.run('cd');
    expect(shell.place).toBe('~');
    expect(text(shell.run('exit'))).toBe('exit');
  });

  it('turns down a wrong password', () => {
    shell.run('su - alex');
    expect(text(shell.answer('Lantern'))).toBe('su: Authentication failure');
    expect(shell.user).toBe('player');
    shell.run('su');
    expect(text(shell.answer(''))).toBe('su: Authentication failure');
    expect(text(shell.run('su bob'))).toBe('su: user bob does not exist or the user entry does not contain all the required fields');
  });
});

describe('small things', () => {
  it('sorts the way ls does on an English system', () => {
    expect(text(shell.run('ls -a'))).toBe('.  ..  docs  downloads  notes.txt  .secret.txt');
    // Copied from Ubuntu 24.04 with its language set to English: dots and other marks don't count.
    const real = '10.txt|#1.txt|9.txt|ab|a.txt|box|b.txt|Desktop|docs|downloads|.hidden|myfile2|my file.txt|notes.txt|receipt-1.txt|receipt2|.secret.txt|_under|_z|zebra|Zed'.split('|');
    expect([...real].sort().sort(byName)).toEqual(real);
  });

  it('finishes names with Tab', () => {
    expect(shell.complete('cd do')).toEqual({ from: 3, matches: ['docs/', 'downloads/'] });
    expect(shell.complete('cat n')).toEqual({ from: 4, matches: ['notes.txt'] });
    expect(shell.complete('cat docs/l')).toEqual({ from: 4, matches: ['docs/loans.txt'] });
    expect(shell.complete('cd ~/docs/d').matches).toEqual(['~/docs/drafts/']);
    expect(shell.complete('su al').matches).toEqual(['alex']);
    expect(shell.complete('cd /home/alex/').matches).toEqual([]);
    expect(shell.complete('hi').matches).toEqual(['hint', 'history']);
  });

  it('never ends up outside the filesystem', () => {
    shell.run('cd ../../../../..');
    expect(shell.place).toBe('/');
  });

  it('copes with odd input', () => {
    for (const line of ['', '   ', '#', '~', '$', '"', "'", '\\', '|', '>', '*', '&&', '-', '..', 'cd ""', 'ls ""', 'cat ""', 'cat -', 'ls -', 'su -', '${', '$(', '<b>hi</b>', 'x'.repeat(5000)]) {
      const o = shell.run(line);
      if (o.act.kind === 'ask') shell.giveUp();
      expect(Array.isArray(o.lines), line).toBe(true);
    }
  });
});

describe('the filesystem', () => {
  it('lets root go anywhere', () => {
    const fs = new FileSystem({ secret: { mode: 0o000, dir: { 'a.txt': 'x' } } }, new Date());
    expect(fs.find('/secret/a.txt', fs.root, 'root')).not.toBeNull();
    expect(fs.find('/secret/a.txt', fs.root, 'player')).toBeNull();
  });
});
