// Remy the elephant never forgets, and never throws anything away. rm, rmdir, * and ls -a.

import { as, isDir, isFile, lookHints, press, readHints, visit, way, type Chapter, type Now } from '../chapters';

const HOME = '/home/remy';
const CRUMBS = `${HOME}/crumbs.txt`;
const RECEIPTS = [1, 2, 3, 4].map((n) => `${HOME}/receipt-${n}.txt`);
const SHOEBOX = `${HOME}/shoebox`;
const KEEPER = `${HOME}/.keeper.txt`;

const inside = (now: Now): string => (now.cwd === HOME ? '' : `${way(now, HOME)}/`);

export const remy: Chapter = {
  house: 'remy',
  host: 'Remy',
  teaches: ['rm', 'rmdir'],
  steps: [
    ...as('remy', 'Remy', 'peanut', [
      {
        id: 'remy-look',
        goal: "look around Remy's house",
        brief: ['"Mind your head. And your feet," says Remy. "I keep everything. You never know when you might need it."'],
        hints: lookHints(HOME),
        done: ({ progress }) => progress.lit.has(HOME),
      },
      {
        id: 'list',
        goal: "read Remy's list",
        brief: ['"But my party shoes are under here somewhere," says Remy. "So I\'ve been very brave, and made a list of things that can go. It\'s in `clear-out.txt`."'],
        needs: () => [`${HOME}/clear-out.txt`],
        hints: readHints(`${HOME}/clear-out.txt`),
        done: ({ progress }) => progress.read.has(`${HOME}/clear-out.txt`),
      },
      {
        id: 'crumbs',
        goal: 'get rid of the crumbs',
        brief: ['The crumbs first. How do you get rid of a file?'],
        hints: (now) => [
          'Not a new name this time, and not a new place. You want the file to be gone.',
          "It's two letters, short for remove. After it comes the name of the file.",
          press(`rm ${way(now, CRUMBS)}`),
        ],
        done: (now) => !isFile(now, CRUMBS),
        after: ["And it's gone for good. Linux has no bin to look in and no undo, so it's worth reading the name twice before you press Enter."],
      },
      {
        id: 'receipts',
        goal: 'get rid of the receipts',
        brief: ["Then the receipts. There are four, and you could type all four names. But they all start the same way, and there's a character that stands for the rest."],
        hints: (now) => [
          'The character can mean anything at all, or nothing. It looks a bit like a snowflake.',
          "It's the star, `*`. So `receipt*` means every name that starts with receipt.",
          press(`rm ${inside(now)}receipt*`),
        ],
        done: (now) => !RECEIPTS.some((r) => isFile(now, r)),
        after: ["`*` stands for anything, so one word can catch a whole pile of files. If you're not sure what it will catch, try it with `ls` first."],
      },
      {
        id: 'shoebox',
        goal: 'get rid of the empty shoebox',
        brief: ["Only the shoebox left. That's a folder, and the command you've been using leaves those alone. There's another one for folders, and it only takes the empty ones."],
        hints: (now) => {
          const box = now.fs.at(SHOEBOX);
          return box?.kind === 'dir' && box.children.size
            ? [
                "The shoebox isn't empty any more, and this command only takes away folders with nothing in them.",
                '`rm` can take a folder with everything in it, if you add `-r` to it. The r is short for recursive.',
                press(`rm -r ${way(now, SHOEBOX)}`),
              ]
            : [
                "It's the opposite of what you did in Alex's house.",
                'There you made a directory. This one is short for remove directory.',
                press(`rmdir ${way(now, SHOEBOX)}`),
              ];
        },
        done: (now) => !isDir(now, SHOEBOX),
        after: ["`rmdir` only takes away a folder with nothing in it, so you can't lose anything by accident."],
      },
      {
        id: 'keeper',
        goal: 'find the note that Remy hid',
        brief: ['"My shoes! They were under the receipts all along," says Remy. "And there\'s a note in the left one, from the lighthouse keeper." He hides it again straight away, so well that a plain `ls` won\'t show it.'],
        needs: () => [KEEPER],
        hints: (now) =>
          now.progress.told.has(`seen:${KEEPER}`)
            ? [
                "There it is! It starts with a dot, but it's a file like any other.",
                'The cat can read it. Type the whole name, with the dot in front.',
                press(`cat ${way(now, KEEPER)}`),
              ]
            : [
                'Names that start with a dot stay out of sight, unless you ask for them.',
                'Commands can take options: a dash and a letter. The one you need is short for all.',
                press(`ls -a${now.cwd === HOME ? '' : ` ${way(now, HOME)}`}`),
              ],
        done: ({ progress }) => progress.read.has(KEEPER),
        after: ["Hidden names aren't secret, they're only out of the way. Linux keeps a lot of its settings in files like that."],
      },
    ]),
    visit('root', 'root', 'seashell', 'get into the lighthouse', ['The lighthouse at the end of the street has been dark for as long as anyone can remember. Its keeper goes by the name of `root`.']),
  ],
  ending: () => [
    '"A visitor! At last," says the keeper, and waves a claw. He\'s a hermit crab. "What did you think Shell Street was named after?"',
    "That's Remy's house done! `rm` removes files, `rmdir` removes empty folders, `*` stands for anything, and `ls -a` shows what's hidden.",
    "And you're root now. On Linux, root may go everywhere and change everything. Even the best neighbours only become root when they have to.",
  ],
};
