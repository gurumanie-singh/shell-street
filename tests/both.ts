// Runs a line in a real bash and in the street's pretend one, on the same files.
// The street copies GNU coreutils, which most Linux systems use. Ubuntu 25.10 and later ship a rewrite
// that words some errors differently, so the comparison is skipped there.

import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, chownSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FileSystem, type Dir, type Sprout } from '../src/linux/fs';
import { Shell } from '../src/linux/shell';

export const isGnu = process.platform === 'linux' && spawnSync('ls', ['--version']).stdout.toString().includes('GNU coreutils');
const isRoot = process.getuid?.() === 0;
const uid = isRoot ? 65534 : (process.getuid?.() ?? 0);
const gid = isRoot ? 65534 : (process.getgid?.() ?? 0);
const id = (flag: string) => (isGnu ? execFileSync('id', [flag, String(uid)]).toString().trim() : '');
const me = id('-un');
const group = id('-gn');

const born = new Date(Date.now() - 36 * 3600 * 1000);
born.setSeconds(0, 0);

export type Seed = Record<string, Sprout | string>;

function plant(at: string, seed: Seed): void {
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

/** A real folder with the same files in it. */
export function makeHome(tree: Seed): string {
  const root = mkdtempSync(join(tmpdir(), 'street-'));
  chmodSync(root, 0o755);
  mkdirSync(join(root, 'home'));
  plant(join(root, 'home'), tree);
  chmodSync(join(root, 'home'), 0o755);
  if (isRoot) chownSync(join(root, 'home'), uid, gid);
  utimesSync(join(root, 'home'), born, born);
  utimesSync(root, born, born);
  return root;
}

export const dropHome = (root: string): void => rmSync(root, { recursive: true, force: true });

export function real(root: string, script: string): string {
  const setup = `umask 022; cd "$1"; ls() { command ls -C -w 80 -T 0 --color=never --quoting-style=shell-escape "$@"; }; eval "$2" 2>&1`;
  const args = ['--noprofile', '--norc', '-c', setup, 'bash', join(root, 'home'), script];
  const env = { ...process.env, LC_ALL: 'C.UTF-8', HOME: join(root, 'home') };
  const r = isRoot
    ? spawnSync('setpriv', [`--reuid=${uid}`, `--regid=${gid}`, '--clear-groups', 'bash', ...args], { env })
    : spawnSync('bash', args, { env });
  return r.stdout
    .toString()
    .replaceAll(/bash: line \d+: /g, 'bash: ')
    .replaceAll(root, '')
    .replaceAll(new RegExp(`\\b${me} ${group}\\b`, 'g'), 'player player')
    .replace(/\n$/, '');
}

export function pretend(tree: Seed, script: string): { said: string; left: string[] } {
  const fs = new FileSystem({ home: { owner: 'player', dir: tree } }, born);
  const shell = new Shell(fs, { player: { password: null, home: '/home' } }, [{ user: 'player', cwd: '/home', old: null, login: true }]);
  const said = script
    .split('; ')
    .flatMap((line) => shell.run(line).lines.map((l) => l.map((s) => s.text).join('')))
    .join('\n');
  const walk = (dir: Dir, path: string): string[] =>
    [...dir.children.values()].flatMap((n) => (n.kind === 'dir' ? [`${path}${n.name}/`, ...walk(n, `${path}${n.name}/`)] : [`${path}${n.name}: ${n.text}`]));
  return { said, left: walk(fs.dir('/home'), '').sort() };
}

/** Everything that's in the real folder now, written down the same way. */
export function leftIn(root: string): string[] {
  const walk = (dir: string, path: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) return [`${path}${name}/`, ...walk(full, `${path}${name}/`)];
      chmodSync(full, 0o644);
      return [`${path}${name}: ${readFileSync(full, 'utf8')}`];
    });
  return walk(join(root, 'home'), '').sort();
}
