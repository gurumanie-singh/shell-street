// Everybody on the street, side by side.

import type { Ctx } from '../src/scenes/box';
import { ant, beaver, camera, cat, flip, hammer, hand, hero, padlock, paper, picture, plane, program, residents, suitcase, type Hat } from '../src/scenes/sprites';
import { INK, PX, type Scene, type Stage } from '../src/scenes/stage';

export function castScene(ctx: Ctx): Scene {
  return {
    cols: ctx.cols,
    rows: 26,
    end: 1,
    label: 'The cast.',
    draw(stage: Stage): void {
      stage.rect(0, 0, stage.width, stage.height, '#4E3766');
      const rows = [
        Object.values(residents).slice(0, 7).map((r) => r().art),
        Object.values(residents).slice(7, 15).map((r) => r().art),
        [...Object.values(residents).slice(15).map((r) => r().art), beaver(true), cat('sit'), ant(0), ant(1), flip(ant(0))],
        [hand(), camera(), hammer(false), hammer(true), suitcase(), padlock(), plane(), picture(), program(), ...Object.values(paper).map((p) => p())],
      ];
      let y = 90;
      for (const row of rows) {
        let x = 12;
        for (const art of row) {
          stage.image(art, x, y - art.height * PX);
          x += art.width * PX + 14;
        }
        y += 100;
      }
      ([null, 'builder', 'beret', 'aviator', 'captain'] as (Hat | null)[]).forEach((hat, i) => hero(stage.g, 60 + i * 80, 500, { hat }));
      stage.text('the cast', 560, 480, { color: INK.dim });
    },
  };
}
