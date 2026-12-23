# Shell Street

Read `DESIGN.md` before changing anything a player sees, and `README.md` for where things are.

- `npm test` compares the pretend commands with the real bash on this machine. Keep it passing, and add lines for every new command or error.
- `npm run build` type-checks everything. Pushing to `main` publishes the site.
- Look at scenes in the lab (`npm run dev`, then `/lab/?run=mkdir party&user=alex`) at 80 and 43 columns before calling them done.
- Saved games count story steps from the start, so new steps only go at the end of the story.
- Game text is short, warm and plain. Real output is copied from real Linux, never made up.
- The published page may only use its own files, and never turns text into HTML. If `tests/safety.test.ts` fails, change the code, not the rule.
- Look up names the player types with `Object.hasOwn` or a `Map`, never with plain `things[name]`.
- No frameworks and no runtime dependencies. Scenes are drawn on canvas from the time alone.
