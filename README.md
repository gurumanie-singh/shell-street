# Shell Street

**Play it at [shell-street.forfriendsake.com](https://shell-street.forfriendsake.com)**

A game that teaches Linux commands by showing what they do. The whole site is one terminal. You type real commands, you get real output, and the cursor gets up and acts out what just happened.

![A street of houses at night. One is lit and full of rooms, the others are dark outlines.](public/og.png)

Every user is a house and every folder is a room. Rooms are dark outlines until you run `ls` in them, and then the light comes on. The first house teaches `pwd`, `ls`, `cat`, `cd` and `su`.

## Run it

You need Node 22 or newer.

```bash
npm install
npm run dev      # play it at localhost:5173
npm test         # check the commands and the story
npm run build    # make the version that gets published
```

Every push to `main` is tested and published to GitHub Pages by `.github/workflows/deploy.yml`.

## Where things are

| Folder | What it does |
|---|---|
| `src/linux/` | The pretend Linux: files, users, permissions and commands. `world.ts` holds everything that exists on the street. |
| `src/scenes/` | One file for each animation. `sprites.ts` has the characters, `rooms.ts` the rooms and `town.ts` the street. |
| `src/story/` | The problems, hints and friendly explanations. `steps.ts` is the script of the first house. |
| `src/ui/` | The terminal window, the scene player and the cursor's hops. |
| `src/game.ts` | Ties it together: a typed line goes to the shell, the answer becomes a scene, and the story responds. |
| `lab/` | Shows any scene frame by frame while you work on it. It isn't published. |

No commands ever run on a server or on your computer. It's all a simulation in the browser, and progress is kept in local storage.

## Adding a command

1. Make it work in `src/linux/shell.ts`. Return the exact lines real Linux prints, and an `Act` that says what happened.
2. Add example lines to `tests/real-linux.test.ts`. On Linux with GNU coreutils, the test runs them in the real bash and compares the answers.
3. Write a scene in `src/scenes/`. A scene draws any moment from its time alone, which is what makes skipping and resizing work.
4. Play the scene from `act()` in `src/game.ts`.
5. Look at it in the lab: run `npm run dev` and open `/lab/?scene=ls&path=~/docs`.

The rules that keep the street consistent, and the plan for the next houses, are in [DESIGN.md](DESIGN.md).

## Keeping it safe

The published page can only load its own files. It can't run scripts from anywhere else, send anything out, or turn text into HTML. That policy is in `vite.config.ts`. The dev server doesn't apply it, so try new features with `npm run build && npm run preview` too.

The deploy only runs actions pinned to an exact commit, and each job gets only the rights it needs. `tests/safety.test.ts` fails if any of this is loosened. To report a problem, see [SECURITY.md](SECURITY.md).

## Credits

The lettering is [IBM Plex Mono](https://github.com/IBM/plex), under the SIL Open Font License. The characters, rooms and street are drawn in code, in `src/scenes/`.
