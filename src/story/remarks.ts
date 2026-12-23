// Small, friendly explanations for when something unexpected happens.

import { subfolders, type Dir } from '../linux/fs';
import { GAME, REAL, type Outcome, type Shell } from '../linux/shell';
import type { Progress } from './progress';

/** How many slips of the finger apart two words are. Swapped neighbours count as one. */
export function slips(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array<number>(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

function closest(word: string, names: string[]): string | null {
  const w = word.toLowerCase();
  const ranked = names
    .map((n) => ({ n, d: slips(w, n.toLowerCase()) }))
    .filter(({ n, d }) => d <= Math.max(1, Math.floor(n.length / 3)))
    .sort((a, b) => a.d - b.d);
  return ranked[0]?.n ?? null;
}

const SENTENCE = /^(where|what|who|how|why|when|which|is|are|can|could|do|does|i|i'm|im|go|open|look|read|show|tell|please|help|enter|walk|turn|find|list|print|get|give|hello|hi|hey|yes|no|ok)$/i;

const WINDOWS = new Map([
  ['dir', 'ls'],
  ['cls', 'clear'],
  ['chdir', 'cd'],
]);

function unknown(out: Outcome, shell: Shell): string {
  const { command, args } = out;
  const commands = [...REAL, ...GAME].filter((c) => c !== 'logout');
  const lower = command.toLowerCase();
  if (lower !== command && commands.includes(lower)) {
    return `Linux cares about capital letters. Try it in lowercase: \`${[lower, ...args].join(' ')}\``;
  }
  // cd.. and cddocs and ls-a: the right idea, without the space.
  const glued = /^(cd|ls|cat|su)(.+)$/.exec(command);
  if (glued) {
    const [, verb, rest] = glued;
    const names = [...shell.cwd.children.keys()];
    if (/^[-.~/]/.test(rest) || names.includes(rest.replace(/\/$/, ''))) return `So close! It only needs a space: \`${verb} ${rest}\``;
  }
  if (WINDOWS.has(lower)) return `That's how you'd say it on Windows. On Linux it's \`${WINDOWS.get(lower)}\`.`;
  if (command.includes('/')) return "Typing a path on its own asks Linux to run it like a program. You probably want a command in front of it.";
  if (args.length >= 2 || (SENTENCE.test(command) && lower !== 'help')) {
    return "A terminal doesn't speak English, only commands. If you'd like a nudge, type `hint`.";
  }
  const near = closest(command, commands);
  if (near) return `Did you mean \`${[near, ...args].join(' ')}\`?`;
  return `Linux doesn't know a command called \`${command}\`. If you're stuck, type \`hint\`.`;
}

function missing(command: string, name: string, shell: Shell): string {
  const slash = name.lastIndexOf('/');
  const dir = slash < 0 ? shell.cwd : shell.fs.find(name.slice(0, slash) || '/', shell.cwd, shell.user);
  const wanted = name.slice(slash + 1);
  if (dir?.kind === 'dir' && shell.fs.can(shell.user, dir, 'read')) {
    const all = [...dir.children.values()].filter((n) => !n.name.startsWith('.') && (command !== 'cd' || n.kind === 'dir'));
    const near =
      closest(wanted, all.map((n) => n.name)) ?? all.find((n) => n.name.replace(/\.\w+$/, '').toLowerCase() === wanted.toLowerCase())?.name;
    if (near) return `Did you mean \`${command} ${name.slice(0, slash + 1)}${near}\`?`;
    // Right name, wrong room.
    if (slash < 0) {
      const above = shell.cwd.parent;
      if (shell.fs.can(shell.user, above, 'read') && above.children.has(wanted)) {
        return `There is a ${wanted}, but not in this folder. It's one level up from here.`;
      }
    }
  }
  return command === 'cd' ? "There's no folder with that name in here. The blue names are the ones you can walk into." : "There's nothing with that name in here. Check the spelling, and remember the part after the dot.";
}

/** What to say about a command that didn't do what was hoped, if anything. */
export function remark(out: Outcome, shell: Shell): string | null {
  const { act } = out;
  switch (act.kind) {
    case 'unknown':
      return unknown(out, shell);
    case 'later':
      return act.command === 'mkdir' || act.command === 'touch'
        ? `\`${act.command}\` is a real Linux command, and it's coming soon. The builder moves in with Alex's house.`
        : act.command === 'sudo'
          ? "`sudo` is a real Linux command, and a powerful one. Nobody on the street has been trusted with it yet."
          : `\`${act.command}\` is a real Linux command, but nobody on this street does that job yet.`;
    case 'fail':
      if (act.why === 'ENOENT') return missing(act.command, act.name, shell);
      if (act.why === 'ENOTDIR') return "You can't walk into a file. Only folders have a door, and those are the blue ones.";
      if (act.why === 'EISDIR') return `\`${act.name}\` is a folder, so there's nothing to read out. You could go in and look around instead.`;
      if (act.path === '/etc/shadow') return 'This is where Linux keeps the scrambled passwords, so only root may read it.';
      if (act.path?.startsWith('/home/')) return `That house belongs to ${act.path.split('/')[2]}, and only ${act.path.split('/')[2]} can go in.`;
      if (act.path === '/root') return "That's the lighthouse, where root lives. Nobody gets in there without a very good reason.";
      return 'You need permission for that one, and right now you don\'t have it.';
    case 'game':
      switch (act.command) {
        case 'operator':
          return `\`${act.args[0]}\` is real Linux, but this street only does one command at a time for now.`;
        case 'quote':
          return "There's a quote mark without a partner in there. Real Linux would keep waiting for the other one.";
        case 'flag':
          return `\`${act.args.join(' ')}\` is real, but nobody here knows that trick yet.`;
        case 'cat-alone': {
          const file = [...shell.cwd.children.values()].find((n) => n.kind === 'file' && n.name.endsWith('.txt') && !n.name.startsWith('.'));
          return `On its own, \`cat\` just waits for you to type something. Give it a file to read${file ? `, like \`cat ${file.name}\`` : ''}.`;
        }
        case 'cd-many':
          return 'You can only walk to one place at a time.';
        case 'su-nobody':
          return 'Nobody by that name lives on this street.';
        case 'exit':
          return "You're already yourself, so there's nobody to go back to. You can close the tab whenever you like. Your progress is saved.";
      }
  }
  return null;
}

const countFolders = (dir: Dir): Dir[] => [dir, ...subfolders(dir).flatMap(countFolders)];

/** Every room in a house, the ones you haven't found included. */
export function roomsIn(shell: Shell, home: string): string[] {
  const walk = (d: Dir, path: string): string[] => [path, ...subfolders(d).flatMap((c) => walk(c, `${path}/${c.name}`))];
  const top = shell.fs.dir(home);
  return countFolders(top).length ? walk(top, home) : [];
}

/** Things worth saying once, the first time you stumble on them. */
export function discovery(out: Outcome, shell: Shell, progress: Progress): string | null {
  const once = (id: string, text: string): string | null => {
    if (progress.told.has(id)) return null;
    progress.told.add(id);
    return text;
  };
  const { act } = out;
  if (act.kind === 'cat') {
    if (act.files.some((f) => /\.(gif|png|jpg)$/.test(f))) return once('picture', "That's a picture, and `cat` can only read words. So it reads you the raw insides instead.");
    if (act.files.some((f) => f.startsWith('/bin/'))) return once('program', "That's a program, not a story. `cat` can only read words, so this is what comes out.");
    if (act.files.includes('/etc/passwd')) return once('passwd', 'One line for everybody on the street. Despite the name, there are no passwords in here.');
  }
  if (act.kind === 'cd') {
    if (act.to === '/home') return once('street', "You're out on the street now. Every door here is somebody's house.");
    if (act.to === '/') return once('top', "This is the very top. Everything on a Linux computer is somewhere below `/`, and there's nothing above it.");
  }
  if (act.kind === 'ls' && act.folders.some((f) => f.path === '/bin')) return once('bin', 'So this is where the commands live when nobody is using them.');
  if (act.kind === 'exit') return once('exit', `And you're ${act.to === 'player' ? 'yourself' : act.to} again, right where you left off.`);
  if (act.kind === 'su' && act.ok && shell.now.cwd !== shell.home) {
    return `You're ${shell.user} now, but you're still standing where you were. \`cd\` on its own always takes you home.`;
  }
  return null;
}
