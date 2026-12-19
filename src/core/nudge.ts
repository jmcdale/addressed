import { POINTS_PER_INCH } from './formats';
import type { Box, LayoutResult } from './layout';

/** Corrects for how a printer feeds paper, by moving everything printed. In inches. */
export interface Nudge {
  /** Negative moves left. */
  right: number;
  /** Negative moves down. */
  up: number;
}

/** Such as "0.05 in right and 0.1 in down". Empty without a nudge. */
export function describeNudge({ right, up }: Nudge): string {
  const parts = [
    right !== 0 && `${Math.abs(right)} in ${right > 0 ? 'right' : 'left'}`,
    up !== 0 && `${Math.abs(up)} in ${up > 0 ? 'up' : 'down'}`,
  ];
  return parts.filter(Boolean).join(' and ');
}

export const noNudge: Nudge = { right: 0, up: 0 };

/**
 * The furthest it goes each way, in inches. Addresses that fit stay at least this far inside the
 * page, so a nudge can't push them off it.
 */
export const NUDGE_LIMIT = 0.25;

/**
 * Moves finished pages as they are, so that text is never shrunk or warned about differently. The
 * labels on a sheet stay put, because they are part of the paper.
 */
export function nudged(result: LayoutResult, { right, up }: Nudge = noNudge): LayoutResult {
  if (right === 0 && up === 0) return result;
  const move = <T extends { x: number; y: number }>(thing: T): T => ({
    ...thing,
    x: thing.x + right * POINTS_PER_INCH,
    y: thing.y + up * POINTS_PER_INCH,
  });
  const clips = new Map<Box, Box>();
  const moveClip = (clip: Box) => {
    // Lines on the same label keep sharing one area.
    const moved = clips.get(clip) ?? move(clip);
    clips.set(clip, moved);
    return moved;
  };
  return {
    ...result,
    pages: result.pages.map((page) => ({
      ...page,
      texts: page.texts.map((text) =>
        text.clip ? { ...move(text), clip: moveClip(text.clip) } : move(text),
      ),
    })),
  };
}
