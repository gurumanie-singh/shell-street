// The first house, one problem at a time. Each step says what's wrong in plain English.
// Nobody mentions the command unless you ask, and then the hints get closer one by one.

import type { Progress } from './progress';

export interface Now {
  cwd: string;
  user: string;
  progress: Progress;
}

export interface Step {
  id: string;
  /** Finishes the sentence "you were about to …". */
  goal: string;
  brief: string[];
  hints: (now: Now) => [string, string, string];
  done: (now: Now) => boolean;
  after?: string[];
}

const HOME = '/home/player';
const DOCS = `${HOME}/docs`;
const DOWNLOADS = `${HOME}/downloads`;
export const BLUEPRINT = `${DOWNLOADS}/blueprint.txt`;

export const HELLO = [
  "Good evening! It's late, and every house on Shell Street is dark.",
  "When the game talks to you, it looks like this. The rest of the text is real Linux, and works the same way on a real computer.",
];

export const STEPS: Step[] = [
  {
    id: 'where',
    goal: 'find out where you are',
    brief: [
      "You've just woken up, and you can't see a thing. So, first question: where are you?",
      'Type a command and press Enter. If you have no idea, type `hint`.',
    ],
    hints: () => [
      "Your terminal always knows which folder you're standing in. You can ask it to print that for you.",
      "It's three letters, short for print working directory.",
      'Type `pwd` and press Enter.',
    ],
    done: ({ progress }) => progress.used.has('pwd'),
    after: ["That's your house, on a street called home. Read it from left to right: every slash goes one step further in."],
  },
  {
    id: 'look',
    goal: "see what's in this room",
    brief: [
      '"Hi, it\'s Alex from next door! I lent you my blueprint, and I\'d love to have it back tonight."',
      "You'd love to help, but it's pitch dark in here. What's in this room?",
    ],
    hints: () => [
      "You want a list of everything in the folder you're standing in.",
      "It's only two letters, short for list. The first one is a lowercase L.",
      'Type `ls` and press Enter.',
    ],
    done: ({ progress }) => progress.lit.has(HOME),
    after: ["Let there be light! The blue names are folders, and a folder is a door you can walk through. The others are files."],
  },
  {
    id: 'note',
    goal: 'read your own note',
    brief: ["`notes.txt` is in your handwriting. Maybe you wrote down where you put the blueprint. How do you read a file?"],
    hints: () => [
      "You want to print what's written inside the file, without changing it.",
      'The command has three letters and four paws. After it comes a space, and then the name of the file.',
      'Type `cat notes.txt` and press Enter.',
    ],
    done: ({ progress }) => progress.read.has(`${HOME}/notes.txt`),
    after: ["`cat` reads a file out loud, from top to bottom. It's short for concatenate, but everybody thinks of the animal."],
  },
  {
    id: 'enter',
    goal: 'walk into docs',
    brief: ['So the blueprint should be in docs, and that was one of the doors in this room. How do you walk through it?'],
    hints: () => [
      "You want to change which directory you're in. Directory is just another word for folder.",
      "It's two letters, short for change directory. After it comes a space, and then the name of the folder.",
      'Type `cd docs` and press Enter.',
    ],
    done: ({ progress }) => progress.been.has(DOCS),
    after: [
      "You're in docs! Look at your prompt: it used to say `~` and now it says `~/docs`. It always shows where you're standing, and `~` is short for your own house.",
    ],
  },
  {
    id: 'docs',
    goal: "see what's in docs",
    brief: ["It's dark in here too, and somebody is watching you. You know what to do."],
    hints: () => ['You did this in the last room, when it was just as dark.', 'Two letters, short for list.', 'Type `ls` and press Enter.'],
    done: ({ progress }) => progress.lit.has(DOCS),
  },
  {
    id: 'loans',
    goal: 'find out who borrowed the blueprint',
    brief: ['Hmm, no blueprint. But the owl writes down everything that gets borrowed. What does `loans.txt` say?'],
    hints: () => [
      "You've read a file before, and it works the same way here.",
      'Remember the one with four paws? Give it the name of the file.',
      'Type `cat loans.txt` and press Enter.',
    ],
    done: ({ progress }) => progress.read.has(`${DOCS}/loans.txt`),
  },
  {
    id: 'up',
    goal: 'go back up to your front room',
    brief: ['The raccoon has it, in downloads! But that door is in your front room, one level up from here. How do you go back up?'],
    hints: () => [
      'The command that brought you in here can take you back out. You only need to know the name of the folder above.',
      'Every folder has the same nickname for the one above it: two dots.',
      'Type `cd ..` and press Enter. Mind the space before the dots.',
    ],
    done: ({ cwd, progress }) => progress.read.has(`${DOCS}/loans.txt`) && cwd !== DOCS && !cwd.startsWith(DOCS + '/'),
    after: ['`..` always means one level up, wherever you are.'],
  },
  {
    id: 'find',
    goal: 'get the blueprint from the raccoon',
    brief: ['Now go and see that raccoon about a blueprint. You already know every command you need.'],
    hints: ({ cwd, progress }) =>
      cwd !== DOWNLOADS
        ? [
            'The raccoon lives in downloads. How did you get into docs?',
            'Use the command for changing directory, and then the name of the folder.',
            cwd === HOME ? 'Type `cd downloads` and press Enter.' : 'Type `cd ~/downloads` and press Enter. That works from anywhere.',
          ]
        : progress.lit.has(DOWNLOADS)
          ? [
              'There it is! Now you only have to read it.',
              'The cat can help. Give it the name of the file.',
              'Type `cat blueprint.txt` and press Enter.',
            ]
          : ["You're in the right place. It's just very dark.", 'Two letters, short for list.', 'Type `ls` and press Enter.'],
    done: ({ progress }) => progress.read.has(BLUEPRINT),
  },
  {
    id: 'alex',
    goal: "get into Alex's house",
    brief: [
      "You found it! Now to bring it over.",
      "Alex's house is locked. On Linux every user has their own, and only they can get in. But he did write his password on the blueprint. How do you become Alex for a moment?",
    ],
    hints: ({ user, cwd }) =>
      user === 'alex' && cwd !== '/home/alex'
        ? [
            "You're Alex now, but you're still standing where you were before.",
            "The command for changing directory takes you home if you don't tell it where to go.",
            'Type `cd` on its own and press Enter.',
          ]
        : [
            'On Linux you can switch to another user, as long as you know their password.',
            "It's `su`, short for substitute user. Put a dash after it to end up in their house as well, and then their name.",
            "Type `su - alex` and press Enter. When it asks for the password, type `lantern`. Nothing shows up while you type. That's normal, it's keeping the secret.",
          ],
    done: ({ user, cwd }) => user === 'alex' && cwd === '/home/alex',
  },
];

export const ENDING = (dark: number): string[] => [
  '"My blueprint! You\'re the best neighbour on the whole street."',
  "That's the first house on Shell Street! You used `pwd`, `ls`, `cat`, `cd` and `su`, and you'll find all five on a real Linux computer.",
  "Your prompt says alex now, because whatever you do next, you do as him. Type `exit` to be yourself again.",
  (dark === 0
    ? 'Every room in your own house is lit, too. Not everybody finds them all! '
    : dark === 1
      ? "There's still one dark room in your own house, if you feel like exploring. "
      : `There are still ${dark} dark rooms in your own house, if you feel like exploring. `) +
    "Alex's house is next. It isn't finished yet, so until then, look around as much as you like. `map` shows you the whole street.",
];
