import type { Section } from '../storage/remembered';

/** The id of the recipient being previewed. */
export const rememberedPreviewRecipient: Section<string | undefined> = {
  key: 'previewRecipient',
  fallback: undefined,
  read: (stored) => (typeof stored === 'string' ? stored : undefined),
};
