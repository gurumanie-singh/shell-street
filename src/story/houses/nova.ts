// Nova the arctic fox photographs the sky, and can't find anything. cp and mv.

import { as, isFile, lookHints, press, putBack, readHints, textOf, visit, way, type Chapter, type Now } from '../chapters';

const HOME = '/home/nova';
const MAP = `${HOME}/star-map.txt`;
const SPARE = `${HOME}/spare-map.txt`;
const UNTITLED = `${HOME}/untitled.txt`;
const COMET = `${HOME}/comet.txt`;
const ALBUM = `${HOME}/album`;
const FILED = `${ALBUM}/comet.txt`;
const PLANE = `${HOME}/plane.txt`;

const photo = (now: Now): boolean => isFile(now, COMET) || isFile(now, FILED);

export const nova: Chapter = {
  house: 'nova',
  host: 'Nova',
  teaches: ['cp', 'mv'],
  steps: [
    ...as('nova', 'Nova', 'comet', [
      {
        id: 'nova-look',
        goal: "look around Nova's tower",
        brief: ['"Careful, don\'t step on anything," says Nova. "I like it dark, it\'s better for the stars. But go ahead."'],
        hints: lookHints(HOME),
        done: ({ progress }) => progress.lit.has(HOME),
      },
      {
        id: 'to-do',
        goal: "read Nova's list",
        brief: ['"I\'d love to come to the party, but I have to tidy up first," says Nova. "I even made a list, in `to-do.txt`."'],
        needs: () => [`${HOME}/to-do.txt`],
        hints: readHints(`${HOME}/to-do.txt`),
        done: ({ progress }) => progress.read.has(`${HOME}/to-do.txt`),
      },
      {
        id: 'copy',
        goal: 'copy the star map',
        brief: ["The star map first. It's the only one she has, and there's tea on it already. How do you make a copy, called `spare-map.txt`?"],
        needs: () => [MAP],
        hints: (now) => [
          'You want two files that are exactly the same: the one that is there now, and a new one.',
          "It's two letters, short for copy. It needs two names: the file you have, and then the name for the new one.",
          press(`cp ${way(now, MAP)} ${way(now, SPARE)}`),
        ],
        makes: [SPARE, 'file'],
        done: (now) => isFile(now, MAP) && textOf(now, SPARE) === textOf(now, MAP),
        after: ["`cp` takes two names: the file you have, and then the one you want. Now there are two, and they don't know about each other. Change one, and the other stays the same."],
        almost: (out, now) => {
          if (out.act.kind === 'mv' && putBack(now, MAP, out.act.moves)) {
            return "Now the map is called something else, but there's still only one. Nova turns the name back. You'll need `mv` in a minute, though!";
          }
          return out.act.kind === 'cp' && out.act.copies.some((c) => c.from === MAP)
            ? "A perfect copy! On Nova's list it's called `spare-map.txt`, right next to the old one."
            : null;
        },
      },
      {
        id: 'rename',
        goal: 'give the photo a proper name',
        brief: ["Next, `untitled.txt`. It's a picture of a comet, so Nova wants to call it `comet.txt`. How do you give a file a new name?"],
        needs: (now) => (photo(now) ? [] : [UNTITLED]),
        hints: (now) => [
          'To Linux, a new name is just a new place to be. So you move the file from its old name to the new one.',
          "It's two letters, short for move. First the name it has, and then the name you want.",
          press(`mv ${way(now, UNTITLED)} ${way(now, COMET)}`),
        ],
        makes: [COMET, 'file'],
        done: (now) => photo(now) && !isFile(now, UNTITLED),
        after: ["Same file, new name. With `mv`, the old one doesn't stay behind."],
        almost: (out, now) => {
          if (out.act.kind === 'cp' && photo(now)) return "Now there are two of them! `cp` leaves the old one where it is, and Nova only wants the one with the good name.";
          if (out.act.kind === 'mv' && putBack(now, UNTITLED, out.act.moves)) return 'It moved! But Nova had set her heart on `comet.txt`, so she puts it back for another try.';
          return null;
        },
      },
      {
        id: 'album',
        goal: 'put the photo in the album',
        brief: ['And now `comet.txt` belongs in the album. The album is a folder, and you already know the command.'],
        needs: (now) => [ALBUM, ...(photo(now) ? [] : [COMET])],
        hints: (now) => [
          'Giving a file a new name and giving it a new place are the same job.',
          "It's the one that's short for move. First the file, and then the folder it should go into.",
          press(`mv ${way(now, COMET)} ${way(now, ALBUM)}`),
        ],
        makes: [FILED, 'file'],
        done: (now) => isFile(now, FILED) && !isFile(now, COMET),
        almost: ({ act }, now) => {
          if (act.kind === 'cp' && isFile(now, FILED)) return "It's in the album! But there's still one on the floor as well, because `cp` leaves the old one where it is.";
          if (act.kind !== 'mv') return null;
          const to = act.moves.find((m) => m.from === COMET)?.to;
          if (!to || !putBack(now, COMET, act.moves)) return null;
          return to.startsWith(`${ALBUM}/`)
            ? "It's in the album, but not as `comet.txt`. Nova takes it out again for another try."
            : `There's no folder with that name, so now the photo is called \`${to.split('/').pop()}\`. Nova turns it back for another try.`;
        },
        after: ["If the last word is a folder, `mv` carries the file into it. A new name, a new place, or both at once: it's all the same command."],
      },
      {
        id: 'plane',
        goal: 'read the paper plane',
        brief: ['"I can see the floor again!" says Nova. Then something sails in through the window, turns a loop and lands in the middle of the room. It\'s a paper plane, and there\'s writing on it.'],
        needs: () => [PLANE],
        hints: readHints(PLANE, "Look around, and you'll see what's new. Then unfold it."),
        done: ({ progress }) => progress.read.has(PLANE),
      },
    ]),
    visit('remy', 'Remy', 'peanut', "get into Remy's house", ["Remy's is the wide house, with a windsock on the roof. And his password just flew in through the window."]),
  ],
  ending: () => [
    '"You caught it! I never forget a good catch," says Remy. He\'s an elephant, so he never forgets anything.',
    "That's Nova's tower done! `cp` makes a copy and leaves the old one where it is. `mv` gives a file a new name, or a new place.",
  ],
};
