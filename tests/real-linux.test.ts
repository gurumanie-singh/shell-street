// Runs the same commands in a real bash and in the street's pretend one, and expects the same answers.
// The street copies GNU coreutils, which most Linux systems use. Ubuntu 25.10 and later ship a rewrite
// that words some errors differently, so the comparison is skipped there.

import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, chownSync, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FileSystem, type Sprout } from '../src/linux/fs';
import { Shell } from '../src/linux/shell';

const isGnu = process.platform === 'linux' && spawnSync('ls', ['--version']).stdout.toString().includes('GNU coreutils');
const isRoot = process.getuid?.() === 0;
const uid = isRoot ? 65534 : (process.getuid?.() ?? 0);
const gid = isRoot ? 65534 : (process.getgid?.() ?? 0);
const id = (flag: string) => (isGnu ? execFileSync('id', [flag, String(uid)]).toString().trim() : '');
const me = id('-un');
const group = id('-gn');

const born = new Date(Date.now() - 36 * 3600 * 1000);
born.setSeconds(0, 0);

const tree: Record<string, Sprout | string> = {
  docs: { dir: { drafts: { dir: { 'poem.txt': 'one\ntwo\n' } }, 'loans.txt': 'a\n\n  b\n' } },
  downloads: { dir: { 'blueprint.txt': 'x'.repeat(5000) + '\n', 'funny-cat.gif': 'gif\n' } },
  empty: { dir: {} },
  many: {
    dir: Object.fromEntries(
      'apple banana cherry-pie d elderberries fig grapefruit honeydew-melon iceberg jackfruit kiwi lemon mango nectarine orange papaya quince'
        .split(' ')
        .map((n) => [n, n + '\n']),
    ),
  },
  locked: { mode: 0o000, dir: { 'inside.txt': 'no\n' } },
  'private.txt': { mode: 0o000, text: 'no\n' },
  'notes.txt': 'hello\nthere\n',
  '.hidden': 'boo\n',
};

let root: string;

function plant(at: string, seed: Record<string, Sprout | string>): void {
  for (const [name, raw] of Object.entries(seed)) {
    const s: Sprout = typeof raw === 'string' ? { text: raw } : raw;
    const path = join(at, name);
    if (s.dir) {
      mkdirSync(path);
      plant(path, s.dir);
    } else writeFileSync(path, s.text ?? '');
    chmodSync(path, s.mode ?? (s.dir ? 0o755 : 0o644));
    if (isRoot) chownSync(path, uid, gid);
    utimesSync(path, born, born);
  }
}

function real(script: string): string {
  const setup = `cd "$1"; ls() { command ls -C -w 80 -T 0 --color=never "$@"; }; eval "$2" 2>&1`;
  const args = ['--noprofile', '--norc', '-c', setup, 'bash', join(root, 'home'), script];
  const r = isRoot
    ? spawnSync('setpriv', [`--reuid=${uid}`, `--regid=${gid}`, '--clear-groups', 'bash', ...args], { env: { ...process.env, LC_ALL: 'C.UTF-8', HOME: join(root, 'home') } })
    : spawnSync('bash', args, { env: { ...process.env, LC_ALL: 'C.UTF-8', HOME: join(root, 'home') } });
  return r.stdout
    .toString()
    .replaceAll(/bash: line \d+: /g, 'bash: ')
    .replaceAll(root, '')
    .replaceAll(new RegExp(`\\b${me} ${group}\\b`, 'g'), 'player player')
    .replace(/\n$/, '');
}

function pretend(script: string): string {
  const fs = new FileSystem({ home: { owner: 'player', dir: tree } }, born);
  const shell = new Shell(fs, { player: { password: null, home: '/home' } }, [{ user: 'player', cwd: '/home', old: null, login: true }]);
  return script
    .split('; ')
    .flatMap((line) => shell.run(line).lines.map((l) => l.map((s) => s.text).join('')))
    .join('\n');
}

describe.runIf(isGnu)('matches real Linux', () => {
  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), 'street-'));
    chmodSync(root, 0o755);
    mkdirSync(join(root, 'home'));
    plant(join(root, 'home'), tree);
    chmodSync(join(root, 'home'), 0o755);
    if (isRoot) chownSync(join(root, 'home'), uid, gid);
    utimesSync(join(root, 'home'), born, born);
    utimesSync(root, born, born);
  });
  afterAll(() => {
    chmodSync(join(root, 'home', 'locked'), 0o755);
    rmSync(root, { recursive: true, force: true });
  });

  it.each([
    'pwd',
    'cd docs; pwd',
    'cd docs/drafts; pwd; cd ..; pwd; cd ../downloads; pwd',
    'cd docs; cd; pwd',
    'cd docs; cd -',
    'cd docs/; pwd',
    'cd ./docs/../downloads//; pwd',
    'cd nowhere',
    'cd notes.txt',
    'cd notes.txt/',
    'cd docs/nowhere',
    'cd locked',
    'cd locked/deeper',
    'cd docs downloads',
    'cd "docs"; pwd',
    "cd 'docs'; pwd",
    'cd d\\ocs; pwd',
    'cd ~/docs; pwd',
    'cd $HOME/docs; pwd',
    'ls',
    'ls docs',
    'ls docs/',
    'ls docs downloads',
    'ls downloads docs notes.txt',
    'ls many',
    'ls many many',
    'ls empty',
    'ls -a empty',
    'ls -a docs',
    'ls -A docs',
    'ls -1 many',
    'ls -l docs',
    'ls -l downloads',
    'ls -lh downloads',
    'ls -l empty',
    'ls -l many',
    'ls -l notes.txt',
    'ls -r many',
    'ls nowhere',
    'ls nowhere docs',
    'ls locked',
    'ls locked/inside.txt',
    'ls notes.txt',
    'ls notes.txt/',
    'ls -z',
    'ls *.txt',
    'ls d*',
    'ls docs/*.txt',
    'ls *.nothing',
    'cat notes.txt',
    'cat notes.txt docs/loans.txt',
    'cat docs/loans.txt',
    'cat ./notes.txt',
    'cat docs',
    'cat nowhere',
    'cat nowhere notes.txt',
    'cat private.txt',
    'cat locked/inside.txt',
    'cat docs/drafts/*',
    'cat -z notes.txt',
    'echo hello   there',
    'echo "hello   there" $HOME',
    "echo 'it is $HOME'",
    'echo a\\ b # not this',
    'whatisthis',
    './notes.txt',
    './docs',
    './nowhere',
    'ls; cd docs; ls; cat loans.txt; cd ..; cd downloads; ls',
  ])('%s', (script) => {
    expect(pretend(script)).toBe(real(script));
  });

  it('cd -x', () => {
    // The usage line under it changes between versions of bash.
    expect(pretend('cd -x').split('\n')[0]).toBe(real('cd -x').split('\n')[0]);
  });
});
