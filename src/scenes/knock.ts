// su: you walk up to someone else's door and whisper their password.
// The scene waits at the door for as long as the typing takes.

import type { Ctx } from './box';
import { say } from './box';
import { hatOf, hero } from './sprites';
import { CELL_W, INK, PX, Timeline, fill, hump, mix, seg, sheet, smooth, type Beat, type Scene, type Stage } from './stage';
import { HOUSES, LIGHTHOUSE, Town, type Camera } from './town';

const ROWS = 12;

function lantern(on: boolean): HTMLCanvasElement {
  const g = sheet(5, 8);
  const metal = on ? '#5A4632' : '#4A4F5C';
  fill(g, 2, 0, 1, 1, metal);
  fill(g, 1, 1, 3, 1, metal);
  fill(g, 0, 2, 5, 1, metal);
  fill(g, 0, 3, 5, 4, on ? INK.lamp : '#1C1F27');
  if (on) fill(g, 1, 4, 3, 2, INK.glow);
  fill(g, 0, 3, 1, 4, metal);
  fill(g, 4, 3, 1, 4, metal);
  fill(g, 0, 7, 5, 1, metal);
  return g.canvas;
}

export function knockScene(ctx: Ctx, user: string): Scene {
  const town = new Town(ctx);
  const house = [...HOUSES, LIGHTHOUSE].find((h) => h.name === user) ?? LIGHTHOUSE;
  const width = ctx.cols * CELL_W;
  const height = ROWS * 20;
  const s = Math.min(2.3, (width - 10) / (house.w + 64));
  const cam: Camera = { s, cx: house.x + house.w / 2 - 22, cy: (height / 2 - (height - 34)) / s };
  const at = (x: number, y: number) => town.toStage({ width, height }, cam, x, y);

  const door = house.x + house.door;
  const from = Math.max(door - 118, cam.cx - width / 2 / s + 12);
  const spot = door - 17;
  const next = hatOf(user);

  const T = new Timeline();
  const enter = { from: 0.15, to: 0.6, land: { x: at(from, 0)[0], y: at(from, 0)[1] } };
  T.end = 0.65;
  const walk = T.next(((spot - from) * s) / 210);
  T.wait(0.2);
  const hold = T.end;

  let ok: boolean | null = null;
  let glow: Beat | null = null;
  let open: Beat | null = null;
  let hat: Beat | null = null;
  let goIn: Beat | null = null;
  let shake: Beat | null = null;
  let sorry: Beat | null = null;
  const whispers: number[] = [];

  const scene: Scene = {
    cols: ctx.cols,
    rows: ROWS,
    end: hold,
    hold,
    enter,
    exit: { x: at(spot, 0)[0], y: at(spot, 0)[1] },
    hat: ctx.hat,
    label: `The cursor walks along the street to ${user}'s front door and waits to whisper the password.`,
    poke(now) {
      whispers.push(now);
      if (whispers.length > 12) whispers.shift();
    },
    answer(right) {
      ok = right;
      T.end = hold;
      if (right) {
        glow = T.next(0.35, 0.1);
        open = T.next(0.4, 0.05);
        if (next) hat = T.next(0.4, 0.1);
        T.wait(next ? 0.35 : 0.1);
        goIn = T.next(0.55);
        T.wait(0.25);
        scene.exit = { x: at(door, 0)[0], y: at(door, 0)[1] };
        scene.hat = next;
        scene.label = `The lantern by ${user}'s door lights up and the door opens.`;
      } else {
        shake = T.next(0.45, 0.05);
        sorry = T.next(1.1);
        scene.label = `The door stays shut. That wasn't ${user}'s password.`;
      }
      scene.end = T.end;
    },
    draw(stage: Stage, t: number, now: number): void {
      const { g } = stage;
      town.draw(stage, cam, { t: now, others: 0.35, only: house });
      const [, ground] = at(0, 0);
      const homeLit = ctx.lit.has(house.path);

      // The door, once it has a reason to move.
      const [dx] = at(door, 0);
      const rattle = shake ? Math.sin(shake.at(t) * Math.PI * 7) * 3 * (1 - shake.at(t)) : 0;
      const dw = 16 * s;
      const dh = 24 * s;
      const opened = open ? smooth(open.at(t)) : 0;
      if (!homeLit) {
        stage.rect(dx - dw / 2, ground - dh, dw, dh, INK.night);
        if (opened > 0) {
          stage.rect(dx - dw / 2, ground - dh, dw, dh, '#5A4120', opened);
          stage.rect(dx - dw / 2 + 4, ground - dh + 4, dw - 8, dh - 4, INK.lamp, opened * 0.75);
        }
        const leaf = dw * (1 - opened * 0.82);
        const lx = dx - dw / 2 + rattle;
        stage.path([[lx, ground], [lx, ground - dh], [lx + leaf, ground - dh], [lx + leaf, ground]], 0.85);
        stage.rect(lx + leaf - 6, ground - dh / 2, 3, 3, INK.lamp, 0.9);
        if (opened > 0) stage.rect(lx, ground - dh, leaf, dh, INK.dusk, opened * 0.9);
      }

      // A lantern hangs by the door. The right word lights it.
      const lampOn = glow ? (glow.at(t) < 0.3 ? glow.at(t) > 0.12 && glow.at(t) < 0.2 : true) : homeLit;
      const lx = at(door + 13, 0)[0];
      const ly = ground - dh - 8;
      if (lampOn) {
        g.globalAlpha = 0.1;
        g.fillStyle = INK.lamp;
        for (const r of [34, 58, 86]) {
          g.beginPath();
          g.arc(lx + 10, ly + 24, r, 0, 7);
          g.fill();
        }
        g.globalAlpha = 1;
      }
      stage.image(lantern(lampOn), lx, ly, 4);

      // You.
      if (t >= enter.to) {
        const k = walk.at(t);
        const inside = goIn ? smooth(goIn.at(t)) : 0;
        const x = mix(at(mix(from, spot, k), 0)[0], dx, inside);
        const walking = (k > 0 && k < 1) || (inside > 0 && inside < 1);
        const step = x / 13;
        const pleased = hat ? hump(seg(t, hat.to, hat.to + 0.35)) * 14 : ok ? hump(seg(t, open!.to, open!.to + 0.3)) * 10 : 0;
        const no = shake ? Math.round(Math.sin(shake.at(t) * Math.PI * 4)) : 0;
        g.globalAlpha = 1 - seg(inside, 0.75, 1);
        hero(g, x, ground - pleased - (walking ? Math.abs(Math.sin(step * Math.PI * 0.5)) * 3 : 0), {
          px: Math.min(PX, s * 2.1),
          step: walking ? step + 400 : undefined,
          look: sorry && t > sorry.from ? 0 : no || 1,
          hat: hat && hat.at(t) > 0 ? next : ctx.hat,
          hatLift: hat && hat.at(t) > 0 ? (1 - smooth(hat.at(t))) * 16 : 0,
          squash: hump(seg(t, enter.to, enter.to + 0.15)) * 0.16 + (hat ? hump(seg(t, hat.to, hat.to + 0.15)) * 0.14 : 0),
          blink: now % 2.9 > 2.78,
        });
        g.globalAlpha = 1;
        // Whispering: little marks that never say what you typed.
        for (const w of whispers) {
          const a = now - w;
          if (a < 0 || a > 0.5) continue;
          for (let i = 0; i < 3; i++) stage.rect(x + 22 + i * 7 + a * 26, ground - 48 + i * 3 - a * 8, 3, 3, INK.cream, (1 - a * 2) * (1 - i * 0.25));
        }
        if (sorry && t > sorry.from) say(stage, "hmm, that's not it", x, ground - 92, seg(t, sorry.from, sorry.from + 0.5));
      }
    },
  };
  return scene;
}
