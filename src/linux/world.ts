// Everything that exists on Shell Street. To add a house, add a user here.

import { FileSystem, clone, newDir, type Dir, type Node, type Sprout } from './fs';
import type { Account } from './shell';
import * as T from './texts';

export { GIBBERISH } from './texts';

export const ACCOUNTS: Record<string, Account> = {
  root: { password: 'seashell', home: '/root' },
  player: { password: null, home: '/home/player' },
  alex: { password: 'lantern', home: '/home/alex' },
  nova: { password: 'comet', home: '/home/nova' },
  remy: { password: 'peanut', home: '/home/remy' },
};

const PROGRAMS = 'bash cat cp echo ls mkdir mv pwd rm rmdir su touch whoami'.split(' ');

/** Somebody's house. Only they can get in, and it can't be taken away. */
const home = (owner: string, dir: Record<string, Sprout | string>): Sprout => ({ owner, mode: 0o750, fixed: true, dir });

const STREET: Record<string, Sprout> = {
  bin: { fixed: true, dir: Object.fromEntries(PROGRAMS.map((n) => [n, { mode: 0o755, text: T.PROGRAM }])) },
  etc: {
    fixed: true,
    dir: {
      hostname: 'shell-street\n',
      passwd: T.PASSWD,
      shadow: { mode: 0o640, text: 'nice try\n' },
    },
  },
  home: {
    fixed: true,
    dir: {
      player: home('player', {
        '.secret.txt': T.SECRET,
        docs: { dir: { drafts: { dir: { 'novel.txt': T.NOVEL, 'poem.txt': T.POEM } }, 'loans.txt': T.LOANS } },
        downloads: { dir: { 'blueprint.txt': T.BLUEPRINT, 'funny-cat.gif': T.PICTURE } },
        'notes.txt': T.NOTES,
      }),
      alex: home('alex', {
        'plans.txt': T.PLANS,
        'thank-you.txt': T.THANKS,
        workshop: { dir: { 'tools.txt': T.TOOLS } },
      }),
      nova: home('nova', {
        album: { dir: { 'blurry.txt': T.BLURRY, 'moon.txt': T.MOON } },
        'star-map.txt': T.STAR_MAP,
        'to-do.txt': T.TO_DO,
        'untitled.txt': T.COMET,
      }),
      remy: home('remy', {
        'clear-out.txt': T.CLEAR_OUT,
        'crumbs.txt': T.CRUMBS,
        hangar: { dir: { 'arrow.txt': T.ARROW, 'glider.txt': T.GLIDER } },
        ...Object.fromEntries(T.RECEIPTS.map((text, i) => [`receipt-${i + 1}.txt`, text])),
        shoebox: { dir: {} },
      }),
    },
  },
  root: {
    mode: 0o700,
    fixed: true,
    dir: {
      'cobweb.txt': T.COBWEB,
      'lens.txt': T.LENS,
      'manual.txt': T.MANUAL,
      stores: { dir: { 'oil.txt': T.OIL, 'shells.txt': T.SHELLS } },
    },
  },
  tmp: { mode: 0o1777, fixed: true, dir: {} },
};

/** Things that aren't there from the start, but turn up when the story needs them. */
const POST = new Map<string, Sprout>([
  ['/home/alex/letter.txt', { owner: 'alex', text: T.LETTER }],
  ['/home/alex/party', { owner: 'alex', dir: {} }],
  ['/home/alex/party/guest-list.txt', { owner: 'alex', text: '' }],
  ['/home/nova/comet.txt', { owner: 'nova', text: T.COMET }],
  ['/home/nova/plane.txt', { owner: 'nova', text: T.PLANE }],
  ['/home/remy/.keeper.txt', { owner: 'remy', text: T.KEEPER }],
]);

/** `born` is when this street was built, so file dates look recent to whoever is playing. */
export const buildStreet = (born: Date): FileSystem => new FileSystem(STREET, born);

/** The street as it was before anybody touched it. Things are copied from here, and nothing in it ever changes. */
const pristine = buildStreet(new Date(0));
const parcels = new FileSystem(Object.fromEntries([...POST].map(([path, it]) => [path.replaceAll('/', ':'), it])), new Date(0));

/** These arrive by themselves, so nobody has to be told that they were missing. */
export const LETTERS: ReadonlySet<string> = new Set(['/home/alex/letter.txt', '/home/nova/plane.txt', '/home/remy/.keeper.txt']);

const GUESTS = ['Nova', 'Remy', 'The lighthouse keeper'];

/** More names appear on the guest list as more neighbours hear about the party. */
export function sign(fs: FileSystem, houses: number, now: Date): void {
  const path = '/home/alex/party/guest-list.txt';
  bring(fs, path, now);
  const list = fs.at(path);
  if (list?.kind !== 'file') return;
  const everybody = houses > GUESTS.length;
  list.text = [...GUESTS.slice(0, houses), ...(everybody ? T.CROWD : []), ''].join('\n');
  list.mtime = now;
}

/** The things that belong to everybody. Even root can't do without them for long. */
export const SHARED = [...PROGRAMS.map((n) => `/bin/${n}`), '/etc/hostname', '/etc/passwd', '/etc/shadow'];

/**
 * Makes sure something is where the story needs it, with every folder on the way there.
 * Returns true if it wasn't there yet.
 */
export function bring(fs: FileSystem, path: string, now: Date): boolean {
  const parts = path.split('/').filter(Boolean);
  let dir: Dir = fs.root;
  let missing = false;
  for (const [i, name] of parts.entries()) {
    const here = '/' + parts.slice(0, i + 1).join('/');
    const model: Node | null = parcels.at('/' + here.replaceAll('/', ':')) ?? pristine.at(here);
    const owner = model?.owner ?? dir.owner;
    let node: Node | undefined = dir.children.get(name);
    if (node?.kind !== (model?.kind ?? 'dir')) {
      // Only what's asked for comes back. The rest of a folder stays gone.
      node = model?.kind === 'file' ? clone(model, owner, now) : newDir(owner, now);
      fs.add(dir, name, node, now, Infinity);
      missing = true;
    }
    if (node.kind === 'dir') dir = node;
  }
  return missing;
}
