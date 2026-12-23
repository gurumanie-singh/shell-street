// What a chapter of the story is made of. Every house is one chapter, in src/story/houses.

import type { FileSystem } from '../linux/fs';
import type { Outcome } from '../linux/shell';
import type { Progress } from './progress';

export interface Now {
  cwd: string;
  user: string;
  fs: FileSystem;
  progress: Progress;
}

/** A nudge, what the letters stand for, and then the command itself. */
export type Hints = [string, string, string];

export interface Step {
  id: string;
  /** Finishes the sentence "you were about to …". */
  goal: string;
  brief: string[];
  hints: (now: Now) => Hints;
  done: (now: Now) => boolean;
  after?: string[];
  /** Files this step can't do without. They turn up when it starts, and come back if they get lost. */
  needs?: (now: Now) => string[];
  /** What the player is about to make. If something else has that name already, it's cleared away. */
  makes?: Makes;
  /** Something to say when it was close, but not quite it. May put things right as well. */
  almost?: (out: Outcome, now: Now) => string | null;
  /** Smaller jobs that can be done in any order. */
  jobs?: Job[];
}

export type Makes = [path: string, kind: 'file' | 'dir'];

export interface Job {
  id: string;
  makes?: Makes;
  done: (now: Now) => boolean;
  hints: (now: Now) => Hints;
  praise: string;
}

export interface Chapter {
  /** Whose house it is, and what to call them in a sentence. */
  house: string;
  host: string;
  /** Commands that start working when this chapter does. */
  teaches: string[];
  steps: Step[];
  /** Said at the next front door, when the last step is done. */
  ending: (dark: number) => string[];
}

export const isFile = (now: Now, path: string): boolean => now.fs.at(path)?.kind === 'file';
export const isDir = (now: Now, path: string): boolean => now.fs.at(path)?.kind === 'dir';
export const textOf = (now: Now, path: string): string | null => {
  const node = now.fs.at(path);
  return node?.kind === 'file' ? node.text : null;
};

/** The shortest way to type a path from where you're standing. */
export function way(now: Now, path: string): string {
  const home = now.user === 'root' ? '/root' : `/home/${now.user}`;
  if (path === now.cwd) return '.';
  if (path.startsWith(now.cwd === '/' ? '/' : now.cwd + '/')) return path.slice(now.cwd === '/' ? 1 : now.cwd.length + 1);
  if (path === home) return '~';
  return path.startsWith(home + '/') ? '~' + path.slice(home.length) : path;
}

/** For something that was moved when it shouldn't have been. Returns whether it's back. */
export function putBack(now: Now, from: string, moves: { from: string; to: string }[]): boolean {
  const node = now.fs.at(moves.find((m) => m.from === from)?.to ?? '/nowhere');
  if (!node) return false;
  const cut = from.lastIndexOf('/');
  now.fs.remove(node, new Date());
  now.fs.add(now.fs.dir(from.slice(0, cut)), from.slice(cut + 1), node, new Date(), Infinity);
  return true;
}

export const press = (command: string): string => `Type \`${command}\` and press Enter.`;

/** Hints for things you've done before, so they're a little shorter. */
export const lookHints = (path: string) => (now: Now): Hints => [
  'You did this in your own house, when it was just as dark.',
  'Two letters, short for list.',
  press(now.cwd === path ? 'ls' : `ls ${way(now, path)}`),
];
export const readHints = (path: string, nudge = "You've read a file before, and it works the same way here.") => (now: Now): Hints => [
  nudge,
  'Remember the one with four paws? Give it the name of the file.',
  press(`cat ${way(now, path)}`),
];

/** The last step in every house: becoming the next neighbour. */
export const visit = (user: string, name: string, password: string, goal: string, brief: string[]): Step => ({
  id: `visit-${user}`,
  goal,
  brief,
  hints: visitHints(user, name, password),
  done: (now) => now.user === user && now.cwd === (user === 'root' ? '/root' : `/home/${user}`),
});

export const visitHints = (user: string, name: string, password: string) => (now: Now): Hints =>
  now.user === user
    ? [
        `You're ${name} now, but you're still standing where you were before.`,
        "The command for changing directory takes you home if you don't tell it where to go.",
        press('cd'),
      ]
    : [
        'Do you remember how you became Alex?',
        "It's `su`, short for substitute user. Put a dash after it to end up in the right house, and then the name.",
        `Type \`su - ${user}\` and press Enter. The password is \`${password}\`.`,
      ];

/** Steps to do as one of the neighbours. Whoever has gone back to being someone else first gets shown the way in again. */
export function as(user: string, name: string, password: string, steps: Step[]): Step[] {
  const back = (now: Now): Hints => [
    `This is something to do as ${name}, and you're ${now.user === 'player' ? 'yourself' : now.user} at the moment.`,
    'You need `su`, with a dash and a name, the same way you got in the first time.',
    `Type \`su - ${user}\` and press Enter. The password is \`${password}\`.`,
  ];
  return steps.map((s) => ({ ...s, hints: (now) => ([user, 'root'].includes(now.user) ? s.hints(now) : back(now)) }));
}
