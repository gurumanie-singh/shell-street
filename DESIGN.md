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

| Command | Who | What you see | |
|---|---|---|---|
| `pwd` | The cursor | The view pulls back from room to house to street, and each step adds a piece of the path | Done |
| `ls` | Whoever lives there | They turn on the lamp and the files step out | Done |
| `cd` | The cursor | Walks through a door. A wrong name means bumping into a wall | Done |
| `cat` | A cat | Reads the file out loud, line by line | Done |
| `su` | The next resident | You whisper a password at the door, the lantern lights up and you swap hats | Done |
| `mkdir` | A builder | Fits a new door with a name sign. You don't move into it | Next |
| `touch` | A fingertip | Taps the floor and a blank paper wakes up. An existing file just checks its watch | Next |
| `cp` | A photo booth | One file goes in, two come out | Planned |
| `mv` | A mover with a trolley | Carries the file to another room, or swaps its name tag | Planned |
| `rm` | The file itself | Folds into a paper plane and flies out of the window, with no undo | Planned |

## The street

| House | Teaches | |
|---|---|---|
| player | `pwd`, `ls`, `cat`, `cd`, `su` | Done |
| alex | `mkdir`, `touch` | Next. He wants to build the room on his blueprint |
| nova | `cp`, `mv` | An idea |
| remy | `rm` | An idea |
| root's lighthouse | Everything so far | An idea. The last light on the street |

A house needs a resident with a problem, a few dark rooms, and a password for the house next door.
