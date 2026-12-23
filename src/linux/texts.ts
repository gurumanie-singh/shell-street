// What's written in every file on the street. Lines stay under 37 letters, so they fit on a phone.

/** Programs and pictures are not text, so cat makes a mess of them. */
export const GIBBERISH = '\uFFFD';
const X = GIBBERISH;
export const PROGRAM = `${X}ELF${X}${X}@${X}8${X}${X}>${X}%${X}&${X}=${X}${X}#\n`;
export const PICTURE = `GIF89a${X}${X}!${X}NETSCAPE2.0${X}${X},${X}^${X}@${X}${X}~${X};\n`;

/* ---------- your house ---------- */

export const NOTES = `Don't forget:
- water the plant
- give Alex his blueprint back
  (it's in docs, I think)
- stop writing "I think"
`;

export const LOANS = `Borrowed from docs

blueprint.txt    the raccoon
scissors         the raccoon
my other pen     also the raccoon

(He lives in downloads.)
`;

export const BLUEPRINT = `+--------------------------------+
|                                |
|  [door]     one new room       |
|             goes right here    |
|                                |
+--------------------------------+
Property of Alex, next door.
Found this? Come on over!
My password is: lantern
`;

export const POEM = `Roses are red,
my prompt ends in $,
this one is unfinished,
I ran out of
`;

export const NOVEL = `Chapter 1

It was a dark and stormy night,
and somebody had not run ls yet.

(more soon)
`;

export const SECRET = `You found a hidden file!
Names that start with a dot stay
out of sight until someone asks
for them with ls -a.
`;

/* ---------- Alex ---------- */

export const PLANS = `A party for the whole street!

[x] get the blueprint back
[ ] build a room called party
[ ] start a guest-list.txt in there
[ ] invite everybody
`;

export const THANKS = `To my favourite neighbour,

You found it! I was sure I'd have
to draw the whole thing again.

There's a lovely spot for a new
room, right next to the workshop.

Alex
`;

export const TOOLS = `hammer        here
saw           here
spirit level  here, more or less
scissors      ask the raccoon
`;

export const LETTER = `Dear Alex,

I saw your new room from my tower!
Is it for a party? Can I come?

But first I have to tidy up, and
it's such a mess that I can't find
my own tail. Could you send your
clever neighbour over?

The door is locked.
My password is: comet

Nova
`;

/* ---------- Nova ---------- */

export const TO_DO = `Before the party:

[ ] copy star-map.txt, and call
    the copy spare-map.txt
[ ] untitled.txt is a comet, so
    call it comet.txt
[ ] put the comet in the album
`;

export const STAR_MAP = `  .        *         .       *
      .         .
  *       *--*      .     *
     .   /    \\  .
   .    *      *--*    .
     *  |      |   \\       .
  .     *------*    *   .
             .            *
The Teapot (the stain is real tea)
`;

export const COMET = `  .       *          .
                *         .
 ~ ~ ~ ~ ~ ~ ~ ~ ~@     *
   ~   ~   ~   ~
      .          .     .
  *        .         *
`;

export const MOON = `        @@@@@@
     @@@@@@@@@@@@
    @@@@  @@@@@@@@
   @@@@@@@@@@  @@@@
   @@@@@@@@@@@@@@@@
    @@@  @@@@@@@@@
     @@@@@@@  @@@
        @@@@@@
`;

export const BLURRY = `This one is a bit blurry.
I think it's my own tail.
`;

export const PLANE = `To everyone with an open window:

I heard there's a party! But my
house is so full that I can't find
my party shoes.

Please help me look, before I sit
on them. The door is locked.
My password is: peanut

Remy
`;

/* ---------- Remy ---------- */

export const CLEAR_OUT = `These can go. (I'm being brave.)

[ ] crumbs.txt
[ ] receipt-1 to receipt-4
[ ] the shoebox, it's empty

The hangar stays! So do the planes.
`;

export const CRUMBS = ` .  ,   .    '  .   ,
   '  .    ,  .    .
From a very good sandwich.
`;

export const RECEIPTS = [
  '1 peanut                 0.05\n',
  '1 bag of peanuts         2.00\n',
  '1 bigger bag             5.00\n',
  '1 wheelbarrow           30.00\n',
];

export const GLIDER = `Flies slowly and lands softly.
Best for long letters.
`;

export const ARROW = `Very fast! Never throw it at
someone who is holding tea.
`;

export const KEEPER = `Dear Remy,

If the lamp in the lighthouse ever
goes out, please send help. I'm not
very good with doors, or matches.

My password is: seashell

The keeper
`;

/* ---------- the lighthouse ---------- */

export const MANUAL = `How to light the lamp

1. Sweep away cobweb.txt
2. Make a folder called lamp
3. Move lens.txt into lamp
4. Copy oil.txt from stores into
   lamp. Leave some for tomorrow!
5. Put a fresh wick.txt in lamp.
   An empty one is fine.
`;

export const COBWEB = `  \\   |   /
   \\__|__/
 ___\\_|_/___
    /_|_\\
   /  |  \\
  /   |   \\
Nobody home.
`;

export const LENS = `Handle with care!
It makes everything look bigger.
Even me.
`;

export const OIL = `Lamp oil. Enough for a hundred
years, if nobody spills any.
`;

export const SHELLS = `Shells I've tried on:

bash   fits best, I'm in it now
zsh    very fancy
fish   not what I expected
sh     a bit small
`;

/** Who else came to the party. */
export const CROWD = [
  'The bunny (bringing carrots)',
  'The owl (writing this down)',
  'The raccoon (bringing scissors)',
  'The cat, the ants, and the plant',
  'And you, our guest of honour!',
];

/* ---------- the rest of the street ---------- */

export const PASSWD = `root:x:0:0:keeper of the lighthouse:/root:/bin/bash
player:x:1000:1000:you:/home/player:/bin/bash
alex:x:1001:1001:Alex, next door:/home/alex:/bin/bash
nova:x:1002:1002:Nova, up in the tower:/home/nova:/bin/bash
remy:x:1003:1003:Remy, mind your head:/home/remy:/bin/bash
`;
