import { NUDGE_LIMIT, noNudge, type Nudge } from '../core/nudge';
import { isObject, type Section } from '../storage/remembered';

/** By format id. Formats without a nudge are left out. */
export type Nudges = Record<string, Nudge>;

export const rememberedNudges: Section<Nudges> = {
  key: 'printerNudges',
  fallback: {},
  read: (stored) => {
    if (!isObject(stored)) return undefined;
    return Object.fromEntries(
      Object.entries(stored).map(([formatId, nudge]) => [formatId, readNudge(nudge)]),
    );
  },
};

function readNudge(stored: unknown): Nudge {
  if (!isObject(stored)) return noNudge;
  return { right: readInches(stored.right), up: readInches(stored.up) };
}

function readInches(stored: unknown): number {
  return typeof stored === 'number' && Math.abs(stored) <= NUDGE_LIMIT ? stored : 0;
}
