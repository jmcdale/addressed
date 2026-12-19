import type { Section } from '../storage/remembered';

/** The sender's address as typed, with line breaks. Empty when there is none. */
export const rememberedReturnAddress: Section<string> = {
  key: 'returnAddress',
  fallback: '',
  read: (stored) => (typeof stored === 'string' ? stored : undefined),
};
