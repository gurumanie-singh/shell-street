// Small, friendly explanations for when something unexpected happens.

import { subfolders, type Dir } from '../linux/fs';
import { GAME, REAL, type Act, type Outcome, type Shell } from '../linux/shell';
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
  ['copy', 'cp'],
  ['move', 'mv'],
  ['ren', 'mv'],
  ['rename', 'mv'],
  ['del', 'rm'],
  ['erase', 'rm'],
  ['md', 'mkdir'],
  ['rd', 'rmdir'],
]);

function unknown(out: Outcome, shell: Shell): string {
  const { command, args } = out;
  const commands = [...REAL, ...GAME].filter((c) => c !== 'logout' && !shell.locked.has(c));
  const lower = command.toLowerCase();
  if (lower !== command && commands.includes(lower)) {
    return `Linux cares about capital letters. Try it in lowercase: \`${[lower, ...args].join(' ')}\``;
  }
  // cd.. and cddocs and ls-a: the right idea, without the space.
  const glued = /^(cd|ls|cat|su|mkdir|touch|cp|mv|rmdir|rm)(.+)$/.exec(command);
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

const HOUSE: Record<string, string> = { alex: "Alex's house", nova: "Nova's tower", remy: "Remy's house" };

/** Real commands that don't work here, or not yet. */
function later(command: string, locked: ReadonlyMap<string, string>): string {
  const house = locked.get(command);
  if (house) return `\`${command}\` is real, and you'll need it soon! It's what ${HOUSE[house]} is all about.`;
  if (command === 'sudo') return "`sudo` is a real Linux command, and a powerful one. Nobody on the street has been trusted with it yet.";
  return `\`${command}\` is a real Linux command, but nobody on this street does that job yet.`;
}

const ALONE = new Map([
  ['mkdir', '`mkdir` needs to know what to call the new folder. Put a name after it.'],
  ['touch', '`touch` needs to know what to call the file. Put a name after it.'],
  ['cp', '`cp` needs two names: the file you have, and then a name or a folder for the copy.'],
  ['mv', '`mv` needs two names: the file you have, and then its new name, or the folder it should go into.'],
  ['rm', '`rm` needs to know what to remove. Put a name after it.'],
  ['rmdir', '`rmdir` needs to know which folder. Put a name after it.'],
]);

/** Why a command that changes things said no. */
function refused(act: Extract<Act, { kind: 'fail' }>, args: string[], shell: Shell): string | null {
  const { command, why, name } = act;
  const parts = name.replace(/\/+$/, '').split('/');
  const last = parts[parts.length - 1];
  const at = (path: string) => shell.fs.find(path, shell.cwd, shell.user);
  // The first part of the path that isn't a folder is the one to talk about.
  const folder = parts.slice(0, -1).map((_, i) => parts.slice(0, i + 1).join('/')).find((p) => p !== '' && at(p)?.kind !== 'dir');
  switch (why) {
    case 'EEXIST':
      return `There already is something called \`${last}\` there, and in one folder every name can only be used once.`;
    case 'ENOTEMPTY':
      return command === 'rmdir'
        ? "There's still something in that folder, and `rmdir` only takes empty ones. That's what makes it so safe."
        : "There's a folder with that name already, and it isn't empty.";
    case 'EISDIR':
      return `\`${last}\` is a folder, and \`rm\` on its own only takes files. An empty folder is a job for \`rmdir\`, and \`rm -r\` takes a folder with everything in it.`;
    case 'ENOTDIR':
      if (command === 'rmdir') return `\`${last}\` is a file, and \`rmdir\` only takes folders. For files there's \`rm\`.`;
      if (folder) return `\`${folder}\` is a file, and nothing can go inside a file.`;
      return at(parts.join('/'))?.kind === 'file'
        ? `\`${last}\` is a file, and nothing can go inside a file. The last name has to be a folder.`
        : `There's no folder called \`${last}\`, so there's nowhere to put it.`;
    case 'ENOENT':
      // The folder it should go into is the part that's missing.
      if (folder && ['mkdir', 'touch', 'cp', 'mv'].includes(command)) {
        return command === 'mkdir'
          ? `There's no folder called \`${folder}\` to build it in. Make that one first, or add \`-p\` and \`mkdir\` makes them all in one go.`
          : `There's no folder called \`${folder}\` here.`;
      }
      if (args.length > 2 && name === args[args.length - 1]) return `There's no folder called \`${last}\` here. With more than one file, the last name has to be a folder for them to go into.`;
      return missing(command, name, shell);
    case 'EBUSY':
      return 'The street needs that one, so it stays where it is. Even root can\'t change that.';
    case 'EPERM':
      return "In a folder like this one, everybody can add things, but you can only take away your own.";
    case 'EINVAL':
      return "That's the floor you're standing on! Step out with `cd ..` first.";
    case 'ENOSPC':
      return 'The disk is full! Even a pretend computer runs out of space. Is there anything you can do without?';
    case 'same':
      return `That's the same thing twice. ${command === 'cp' ? 'The copy' : 'It'} needs another name, or another folder.`;
    case 'omit':
      return "`cp` only copies files, unless you add `-r` to it. The r is short for recursive, so you get the folder and everything in it.";
    case 'inside':
      return "A folder can't go inside itself. It would never end!";
    case 'clash':
      return `There already is a ${at(name)?.kind === 'dir' ? 'folder' : 'file'} called \`${last}\` there, and a file and a folder can't take each other's place.`;
    case 'twice':
      return 'Two of them have the same name, and in one folder only one of them can have it. Linux kept the first.';
    case 'refuse':
      return at(name) === shell.fs.root
        ? "That's everything there is on the whole computer! Luckily, Linux won't do that unless you ask it twice."
        : "That's the floor you're standing on, or the one above it. `rm` won't touch those.";
  }
  return null;
}

/** What to say about a command that didn't do what was hoped, if anything. */
export function remark(out: Outcome, shell: Shell, locked: ReadonlyMap<string, string>): string | null {
  const { act } = out;
  if (shell.fell) return "You were standing in there! You climb out just in time. On a real computer, you'd be left in a folder that doesn't exist any more.";
  switch (act.kind) {
    case 'unknown':
      return unknown(out, shell);
    case 'later':
      return later(act.command, locked);
    case 'fail': {
      const no = ['mkdir', 'touch', 'cp', 'mv', 'rm', 'rmdir'].includes(act.command) ? refused(act, out.args, shell) : null;
      if (no) return no;
      if (act.why === 'ENOENT') return missing(act.command, act.name, shell);
      if (act.why === 'ENAMETOOLONG') return 'Even Linux has its limits. A name can be 255 letters long, and that should be enough for anybody.';
      if (act.why === 'ENOTDIR') return "You can't walk into a file. Only folders have a door, and those are the blue ones.";
      if (act.why === 'EISDIR') return `\`${act.name}\` is a folder, so there's nothing to read out. You could go in and look around instead.`;
      if (act.path === '/etc/shadow') return 'This is where Linux keeps the scrambled passwords, so only root may read it.';
      if (act.path?.startsWith('/home/')) return `That house belongs to ${act.path.split('/')[2]}, and only ${act.path.split('/')[2]} can go in.`;
      if (act.path === '/root') return "That's the lighthouse, where root lives. Nobody gets in there without a very good reason.";
      return 'You need permission for that one, and right now you don\'t have it.';
    }
    case 'game':
      switch (act.command) {
        case 'alone':
          return ALONE.get(act.args[0]) ?? null;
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

/** Every room in a house, the ones you haven't found included. */
export function roomsIn(shell: Shell, home: string): string[] {
  const walk = (d: Dir, path: string): string[] => [path, ...subfolders(d).flatMap((c) => walk(c, `${path}/${c.name}`))];
  const top = shell.fs.at(home);
  return top?.kind === 'dir' ? walk(top, home) : [];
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
  if ((act.kind === 'cp' && act.copies.some((c) => c.over && c.node.kind === 'file')) || (act.kind === 'mv' && act.moves.some((m) => m.over))) {
    return once('over', 'There was something with that name already, and now this one has taken its place. Linux doesn\'t ask first, so look before you leap.');
  }
  if (act.kind === 'touch' && act.woken.length && !act.made.length) {
    return once('woken', `\`${act.woken[0].path.split('/').pop()}\` was there already, so only its time has changed. You can see the times with \`ls -l\`.`);
  }
  if (act.kind === 'rm' && act.gone.some((g) => g.node.kind === 'dir')) {
    return once('rm -r', "`-r` takes the folder and everything in it, and that's a lot to lose with one word. Many people run `ls` first, to be sure.");
  }
  if (act.kind === 'ls' && act.folders.some((f) => f.path === '/bin')) return once('bin', 'So this is where the commands live when nobody is using them.');
  if (act.kind === 'exit') return once('exit', `And you're ${act.to === 'player' ? 'yourself' : act.to} again, right where you left off.`);
  if (act.kind === 'su' && act.ok && shell.now.cwd !== shell.home) {
    return `You're ${shell.user} now, but you're still standing where you were. \`cd\` on its own always takes you home.`;
  }
  return null;
}
