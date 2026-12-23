// The lighthouse. One last job that takes a bit of everything.

import { isDir, isFile, lookHints, press, putBack, readHints, way, type Chapter, type Job } from '../chapters';

const HOME = '/root';
const COBWEB = `${HOME}/cobweb.txt`;
const LENS = `${HOME}/lens.txt`;
const LAMP = `${HOME}/lamp`;
const OIL = `${HOME}/stores/oil.txt`;

const JOBS: Job[] = [
  {
    id: 'cobweb',
    done: (now) => !isFile(now, COBWEB),
    hints: (now) => [
      "There's still a cobweb to sweep away.",
      "It's the command that made Remy's crumbs disappear.",
      press(`rm ${way(now, COBWEB)}`),
    ],
    praise: 'The cobweb is gone.',
  },
  {
    id: 'room',
    makes: [LAMP, 'dir'],
    done: (now) => isDir(now, LAMP),
    hints: (now) => [
      "The lamp needs a folder of its own, and there isn't one yet.",
      "It's what you did for Alex's party. Short for make directory.",
      press(`mkdir ${way(now, LAMP)}`),
    ],
    praise: 'The lamp has a room again.',
  },
  {
    id: 'lens',
    makes: [`${LAMP}/lens.txt`, 'file'],
    done: (now) => isFile(now, `${LAMP}/lens.txt`) && !isFile(now, LENS),
    hints: (now) => [
      "The lens isn't in the lamp yet.",
      "You put Nova's comet in the album. This is the same thing, with a bigger piece of glass.",
      press(`mv ${way(now, LENS)} ${way(now, LAMP)}`),
    ],
    praise: 'The lens is in place. The keeper looks enormous through it.',
  },
  {
    id: 'oil',
    makes: [`${LAMP}/oil.txt`, 'file'],
    done: (now) => isFile(now, `${LAMP}/oil.txt`) && isFile(now, OIL),
    hints: (now) => [
      'The lamp needs oil, and the stores have to keep some for tomorrow.',
      'So you want two of them. Short for copy: first the file you have, and then the folder for the new one.',
      press(`cp ${way(now, OIL)} ${way(now, LAMP)}`),
    ],
    praise: "There's oil in the lamp, and plenty left for tomorrow.",
  },
  {
    id: 'wick',
    makes: [`${LAMP}/wick.txt`, 'file'],
    done: (now) => isFile(now, `${LAMP}/wick.txt`),
    hints: (now) => [
      'The lamp still needs a new wick, and that can be an empty file.',
      "It's what you did for the guest list, very gently, with a fingertip.",
      press(`touch ${way(now, `${LAMP}/wick.txt`)}`),
    ],
    praise: 'One fresh wick, ready to burn.',
  },
];

export const root: Chapter = {
  house: 'root',
  host: 'The keeper',
  teaches: [],
  steps: [
    {
      id: 'root-look',
      goal: 'look around the lighthouse',
      brief: ['"Welcome to the darkest lighthouse in the world," says the keeper.'],
      hints: lookHints(HOME),
      done: ({ progress }) => progress.lit.has(HOME),
    },
    {
      id: 'manual',
      goal: 'read the manual',
      brief: ['"The big lamp went out years ago. I know how to light it, but have you ever tried to hold a match with these?" The keeper points a claw at `manual.txt`.'],
      needs: () => [`${HOME}/manual.txt`],
      hints: readHints(`${HOME}/manual.txt`),
      done: ({ progress }) => progress.read.has(`${HOME}/manual.txt`),
    },
    {
      id: 'lamp',
      goal: 'light the big lamp',
      brief: ["Five little jobs, and you know a command for every one of them. Take your time. If you lose track, `hint` tells you what's left."],
      needs: (now) => [OIL, ...(isFile(now, `${LAMP}/lens.txt`) ? [] : [LENS])],
      hints: lookHints(HOME),
      jobs: JOBS,
      done: (now) => JOBS.every((j) => j.done(now)),
      almost: ({ act }, now) => {
        const early = "There's no folder called `lamp` yet, so";
        if (act.kind === 'mv') {
          const lens = act.moves.find((m) => m.from === LENS)?.to;
          if (lens && lens !== `${LAMP}/lens.txt` && putBack(now, LENS, act.moves)) {
            return lens === LAMP ? `${early} \`mv\` gave the lens a new name instead. The keeper turns it back. First the folder!` : 'The lens belongs in the lamp folder, so the keeper puts it back for another try.';
          }
          if (putBack(now, OIL, act.moves)) return 'That was all the oil there is! The keeper puts it back, because some has to stay in stores. Is there a command that makes a second one?';
        }
        const drop = act.kind === 'cp' ? now.fs.at(LAMP) : null;
        if (act.kind === 'cp' && drop?.kind === 'file' && act.copies.some((c) => c.to === LAMP)) {
          now.fs.remove(drop, new Date());
          return `${early} \`cp\` made a file with that name instead. The keeper clears it away. First the folder!`;
        }
        if (act.kind === 'cp' && act.copies.some((c) => c.from === LENS) && isFile(now, `${LAMP}/lens.txt`)) {
          return 'Now there are two lenses, and the keeper sees everything double. The first one has to go!';
        }
        if (act.kind === 'touch' && act.made.some((p) => p.endsWith('/wick.txt') && p !== `${LAMP}/wick.txt`)) {
          return "That's a lovely wick! It belongs in the lamp folder, though.";
        }
        if (act.kind === 'mkdir' && !isDir(now, LAMP)) return "That's a fine folder! The manual asks for one called `lamp`, in the keeper's front room.";
        return null;
      },
    },
  ],
  ending: () => [
    '"It works! Look at it go!" The keeper claps his claws. "And now I\'m late for a party."',
    'The big light on Shell Street is back on, and you did it with eleven commands: `pwd`, `ls`, `cat`, `cd`, `su`, `mkdir`, `touch`, `cp`, `mv`, `rm` and `rmdir`. They work the same way on a real Linux computer, and in the terminal of a Mac.',
    "Stay at the party for as long as you like! Everybody has signed the guest list, and `map` shows if there's still a dark room somewhere. And if you'd like more puzzles, Bandit at overthewire.org picks up where this street ends.",
  ],
};
