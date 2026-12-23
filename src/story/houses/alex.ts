// Alex the beaver wants to build a room for a party. mkdir and touch.

import { as, isDir, isFile, lookHints, press, readHints, visit, way, type Chapter } from '../chapters';

const HOME = '/home/alex';
const PARTY = `${HOME}/party`;
const LIST = `${PARTY}/guest-list.txt`;
const LETTER = `${HOME}/letter.txt`;

export const alex: Chapter = {
  house: 'alex',
  host: 'Alex',
  teaches: ['mkdir', 'touch'],
  steps: [
    ...as('alex', 'Alex', 'lantern', [
      {
        id: 'alex-look',
        goal: "look around Alex's house",
        brief: ['"Come in, come in! Sorry about the dark," says Alex. "I can never find the switch with these paws."'],
        hints: lookHints(HOME),
        done: ({ progress }) => progress.lit.has(HOME),
      },
      {
        id: 'plans',
        goal: "read Alex's plans",
        brief: ['"Now we can finally build something!" says Alex. "It\'s all in `plans.txt`."'],
        hints: readHints(`${HOME}/plans.txt`),
        done: ({ progress }) => progress.read.has(`${HOME}/plans.txt`),
      },
      {
        id: 'build',
        goal: 'build the party room',
        brief: ["A party! But first it needs a room, and the plan says it's called party. A room is a folder, so how do you make a new folder?"],
        hints: (now) => [
          "You've been walking through folders all evening. This one doesn't exist yet, so you'll have to make it.",
          'The command is short for make directory. After it comes a space, and then the name of the new folder.',
          press(`mkdir ${way(now, PARTY)}`),
        ],
        makes: [PARTY, 'dir'],
        done: (now) => isDir(now, PARTY),
        after: ["`mkdir` builds a folder, and you stay where you are. It doesn't print anything, either. On Linux, no news is good news."],
        almost: (out) => (out.act.kind === 'mkdir' ? "That's a lovely room! But the plan says it's called `party`, in Alex's front room." : null),
      },
      {
        id: 'enter-party',
        goal: 'walk into the new room',
        brief: ["Go on in. You're the very first guest."],
        hints: (now) => [
          "It's a door like any other, even if the paint is still wet.",
          'Two letters, short for change directory, and then the name of the folder.',
          press(`cd ${way(now, PARTY)}`),
        ],
        needs: () => [PARTY],
        done: ({ progress }) => progress.been.has(PARTY),
      },
      {
        id: 'guests',
        goal: 'start the guest list',
        brief: ['It still smells of paint in here. Next on the plan is `guest-list.txt`, in this room. It can stay empty for now. How do you make a new, empty file?'],
        hints: (now) => [
          "You want a file that isn't there yet, and there doesn't have to be anything in it.",
          "The command is something you do with a fingertip, very gently. After it comes the name of the new file.",
          press(`touch ${way(now, LIST)}`),
        ],
        needs: () => [PARTY],
        makes: [LIST, 'file'],
        done: (now) => isFile(now, LIST),
        after: ["`touch` makes an empty file. If there already is one with that name, only the time on it changes, and everything inside stays the same."],
        almost: (out) => {
          if (out.act.kind !== 'touch' || !out.act.made.length) return null;
          return out.act.made.some((p) => p.endsWith('/guest-list.txt'))
            ? "There's the list! But it belongs in the party room, so walk in there first and make it again."
            : 'A fine new file! The plan asks for one called `guest-list.txt`, in the party room.';
        },
      },
      {
        id: 'letter',
        goal: 'read the letter that came for Alex',
        brief: ['"And we have to invite Nova!" says Alex. Just then, something slides under the front door. It sounds like a letter, and it\'s in Alex\'s front room.'],
        needs: () => [LETTER],
        hints: (now) =>
          now.cwd.startsWith(HOME + '/')
            ? ['The front room is one level up from here.', 'Two dots always mean one level up.', press(`cd ${now.cwd === PARTY || now.cwd === `${HOME}/workshop` ? '..' : '~'}`)]
            : readHints(LETTER, "Look around, and you'll see what's new. Then read it.")(now),
        done: ({ progress }) => progress.read.has(LETTER),
      },
    ]),
    visit('nova', 'Nova', 'comet', "get into Nova's tower", ["Nova lives in the tall tower next door. It's locked, but her password is in the letter, and you've opened a door like that before."]),
  ],
  ending: () => [
    '"An invitation? For me?" Nova\'s tail does a little dance.',
    "That's Alex's house done! `mkdir` makes a folder and `touch` makes a file, and now the party has a room and a list.",
  ],
};
