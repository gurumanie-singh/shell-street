// Everything that exists on Shell Street. To add a house, add a user here.

import { FileSystem, type Sprout } from './fs';
import type { Account } from './shell';

export const ACCOUNTS: Record<string, Account> = {
  root: { password: null, home: '/root' },
  player: { password: null, home: '/home/player' },
  alex: { password: 'lantern', home: '/home/alex' },
  nova: { password: null, home: '/home/nova' },
  remy: { password: null, home: '/home/remy' },
};

const NOTES = `Don't forget:
- water the plant
- give Alex his blueprint back
  (it's in docs, I think)
- stop writing "I think"
`;

const LOANS = `Borrowed from docs

blueprint.txt    the raccoon
scissors         the raccoon
my other pen     also the raccoon

(He lives in downloads.)
`;

const BLUEPRINT = `+--------------------------------+
|                                |
|  [door]     one new room       |
|             goes right here    |
|                                |
+--------------------------------+
Property of Alex, next door.
Found this? Come on over!
My password is: lantern
`;

const POEM = `Roses are red,
my prompt ends in $,
this one is unfinished,
I ran out of
`;

const NOVEL = `Chapter 1

It was a dark and stormy night, and somebody
had not run ls yet.

(more soon)
`;

const SECRET = `You found a hidden file!
Names that start with a dot stay out of sight
until someone asks for them with ls -a.
`;

const THANKS = `To my favourite neighbour,

You found it! I was sure I'd have to draw
the whole thing again.

There's a spot next to the workshop that would
make a lovely new room. Come back soon and
we'll build it together.

Alex
`;

const PLANS = `[x] get the blueprint back
[ ] pick a spot
[ ] build the room
[ ] throw a party in the room
`;

const PASSWD = `root:x:0:0:keeper of the lighthouse:/root:/bin/bash
player:x:1000:1000:you:/home/player:/bin/bash
alex:x:1001:1001:Alex, next door:/home/alex:/bin/bash
nova:x:1002:1002:Nova:/home/nova:/bin/bash
remy:x:1003:1003:Remy:/home/remy:/bin/bash
`;

/** Programs and pictures are not text, so cat makes a mess of them. */
export const GIBBERISH = '\uFFFD';
const program = `${GIBBERISH}ELF${GIBBERISH}${GIBBERISH}@${GIBBERISH}8${GIBBERISH}${GIBBERISH}>${GIBBERISH}%${GIBBERISH}&${GIBBERISH}=${GIBBERISH}${GIBBERISH}#\n`;
const gif = `GIF89a${GIBBERISH}${GIBBERISH}!${GIBBERISH}NETSCAPE2.0${GIBBERISH}${GIBBERISH},${GIBBERISH}^${GIBBERISH}@${GIBBERISH}${GIBBERISH}~${GIBBERISH};\n`;

const bin = (names: string): Record<string, Sprout> =>
  Object.fromEntries(names.split(' ').map((n) => [n, { mode: 0o755, text: program }]));

/** `born` is when this street was built, so file dates look recent to whoever is playing. */
export function buildStreet(born: Date): FileSystem {
  return new FileSystem(
    {
      bin: { dir: bin('bash cat echo ls pwd su whoami') },
      etc: {
        dir: {
          hostname: 'shell-street\n',
          passwd: PASSWD,
          shadow: { mode: 0o640, text: 'nice try\n' },
        },
      },
      home: {
        dir: {
          player: {
            owner: 'player',
            mode: 0o750,
            dir: {
              '.secret.txt': SECRET,
              docs: {
                dir: {
                  drafts: { dir: { 'novel.txt': NOVEL, 'poem.txt': POEM } },
                  'loans.txt': LOANS,
                },
              },
              downloads: { dir: { 'blueprint.txt': BLUEPRINT, 'funny-cat.gif': gif } },
              'notes.txt': NOTES,
            },
          },
          alex: {
            owner: 'alex',
            mode: 0o750,
            dir: {
              'plans.txt': PLANS,
              'thank-you.txt': THANKS,
              workshop: { dir: {} },
            },
          },
          nova: { owner: 'nova', mode: 0o750, dir: {} },
          remy: { owner: 'remy', mode: 0o750, dir: {} },
        },
      },
      root: { mode: 0o700, dir: {} },
      tmp: { mode: 0o1777, dir: {} },
    },
    born,
  );
}
