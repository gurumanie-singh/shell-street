// The whole story in order: every house is a chapter, and every chapter is a list of steps.

import type { Chapter, Step } from './chapters';
import { alex } from './houses/alex';
import { nova } from './houses/nova';
import { player } from './houses/player';
import { remy } from './houses/remy';
import { root } from './houses/root';

export const HELLO = [
  "Good evening! It's late, and every house on Shell Street is dark.",
  "When the game talks to you, it looks like this. The rest of the text is real Linux, and works the same way on a real computer.",
];

export const CHAPTERS: Chapter[] = [player, alex, nova, remy, root];

/** Saved games count steps from the start, so new ones can only be added at the end. */
export const STEPS: Step[] = CHAPTERS.flatMap((c) => c.steps);

/** Where each chapter ends, counted in steps. */
const ENDS = CHAPTERS.map((_, i) => CHAPTERS.slice(0, i + 1).reduce((n, c) => n + c.steps.length, 0));

/** Which chapter a step belongs to. After the last step, that's one past the last chapter. */
export const chapterAt = (step: number): number => {
  const i = ENDS.findIndex((end) => step < end);
  return i < 0 ? CHAPTERS.length : i;
};

/** Commands the player hasn't been shown yet, and whose house to learn them in. */
export function lockedAt(step: number): Map<string, string> {
  return new Map(CHAPTERS.slice(chapterAt(step) + 1).flatMap((c) => c.teaches.map((t) => [t, c.house] as const)));
}
