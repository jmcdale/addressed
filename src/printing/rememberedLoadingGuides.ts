import { pageEdges, type LoadingAnswers } from '../core/loadingGuide';
import { isObject, type Section } from '../storage/remembered';

/** By loadingGuideKey. Formats without a guide are left out. */
export type LoadingGuides = Record<string, LoadingAnswers>;

export const rememberedLoadingGuides: Section<LoadingGuides> = {
  key: 'loadingGuides',
  fallback: {},
  read: (stored) => {
    if (!isObject(stored)) return undefined;
    // A wrong guide is worse than none, so one that can't be read in full is dropped.
    return Object.fromEntries(
      Object.entries(stored).flatMap(([key, guide]) => {
        const answers = readAnswers(guide);
        return answers ? [[key, answers]] : [];
      }),
    );
  },
};

function readAnswers(stored: unknown): LoadingAnswers | undefined {
  if (!isObject(stored)) return undefined;
  const { arrowSide } = stored;
  const arrowEdge = pageEdges.find((edge) => edge === stored.arrowEdge);
  if ((arrowSide !== 'printed' && arrowSide !== 'other') || !arrowEdge) return undefined;
  return { arrowSide, arrowEdge };
}
