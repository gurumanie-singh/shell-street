# How Shell Street works

One promise: don't just learn Linux commands, see what they actually do.

## Rules

- **The whole site is one terminal.** No panels and no buttons. Problems, hints and jokes are printed in it like everything else.
- **Output is real.** Commands print exactly what Linux prints, errors included. If a command prints nothing on Linux, it prints nothing here, and the picture is the feedback.
- **Amber text is the game talking.** Anything in another colour would look the same on a real computer. Folder names are blue, as in a normal `ls`.
- **An outline means you haven't looked yet. Pixel art means you have.** `ls` is what turns one into the other.
- **Up is towards `/`.** Subfolders are further down, under the house, so `cd ..` always climbs. This matches how everyone talks about folders.
- **Folders are doors, files are paper characters.** You can walk through one and read the other.
- **The cursor is the player.** It does what the shell does itself, such as `cd` and `pwd`. Other commands are acted out by someone else.
- **Give a problem, not a command.** Three hints: a nudge, what the letters stand for, and then the command itself.
- **Nobody gets told off.** The characters are warm and encouraging, mistakes included.
- **A scene plays in full the first time and faster after that.** Any key skips it.
- **Everything sits on the grid.** A letter is 10 by 20 units and an art pixel is 5, so text and pictures line up.

## Who does what

| Command | Who | What you see |
|---|---|---|
| `pwd` | The cursor | The view pulls back from room to house to street, and each step adds a piece of the path |
| `ls` | Whoever lives there | They turn on the lamp and the files step out. With `-a`, the shy ones come out too |
| `cd` | The cursor | Walks through a door. A wrong name means bumping into a wall |
| `cat` | A cat | Reads the file out loud, line by line |
| `su` | The next resident | You whisper a password at the door, the lantern lights up and you swap hats |
| `mkdir` | A beaver in a hard hat | Draws a door on the wall, hammers it together and hangs up the name. You don't move |
| `touch` | A hand | Taps the floor and a blank paper pops up. A file that exists gets a tap on the head, and only its time changes |
| `cp` | A fox with a camera | Takes a photo of the file, and the photo turns into a second one |
| `mv` | Ants | Bring a new name tag, or carry the file to another folder. To Linux, that's the same job |
| `rm` | The file itself | Folds into a paper plane, takes its name along and flies out of the window. No undo |
| `rmdir` | The same beaver | Knocks, whoever lived there leaves with a suitcase, and the door comes off the wall |

If the one who does the job lives in the room, they do it themselves. In a dark room, the light goes where the work is.

When something goes wrong, the same character explains why: "I'm a folder. I can't fly."

## The street

| House | Who | Teaches | The problem | What happens at the next door |
|---|---|---|---|---|
| player | You, and a bunny | `pwd`, `ls`, `cat`, `cd`, `su` | Find the blueprint you borrowed | Fireflies |
| alex | A beaver | `mkdir`, `touch` | Build a room for a party, and start a guest list | Shooting stars |
| nova | A white fox | `cp`, `mv` | Copy the only star map, and sort out a photo | Paper planes |
| remy | An elephant | `rm`, `rmdir`, `*`, `ls -a` | Dig out the party shoes. He never forgets, and never throws anything away | The big lamp flickers |
| root | A hermit crab | Everything so far, in any order | Light the lamp of the lighthouse | The lamp, and then the party in the room you built |

## How the story works

- **Every house is a chapter** in `src/story/houses/`, and a chapter is a list of steps. A step knows when it's done by looking at the street, not at what was typed, so any way of getting there counts.
- **Saved games count steps from the start.** Add new steps at the end of the story, or old games end up in the wrong place.
- **A command works from the house that teaches it.** Before that, it says whose house it belongs to.
- **Nobody gets stuck.** Files that a step needs come back if they get lost. A raccoon brings them, and says that a real computer wouldn't. A file that has the name of a folder you need is cleared away, and the other way around.
- **Close is worth an answer.** `almost` in a step catches the likely mistakes, such as copying when you wanted to move, and says what the difference is.
- **What players change is kept** as a list of differences with the original street, so new rooms and files still show up in old games.

## Ideas for more houses

A house needs a resident with a problem, a few dark rooms, a password for the house next door, and a party trick for the sky. The commands that would make sense next: `mv` and `cp` with `*`, `grep`, `head` and `tail`, `echo` with `>`, pipes, `chmod` and `man`.
