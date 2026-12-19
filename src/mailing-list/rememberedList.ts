import type { Recipient } from '../core/recipient';
import { isObject, type Section } from '../storage/remembered';

export const rememberedMailingList: Section<Recipient[]> = {
  key: 'mailingList',
  fallback: [],
  read: (stored) => (Array.isArray(stored) ? readRecipients(stored) : undefined),
};

/** Keeps every recipient that can be read, with an empty string for each field that can't. */
function readRecipients(stored: unknown[]): Recipient[] {
  const usedIds = new Set<string>();
  return stored.filter(isObject).map((fields) => {
    const text = (field: keyof Recipient) => {
      const value = fields[field];
      return typeof value === 'string' ? value : '';
    };
    let id = text('id');
    if (!id || usedIds.has(id)) id = crypto.randomUUID();
    usedIds.add(id);
    return {
      id,
      name: text('name'),
      address: text('address'),
      address2: text('address2'),
      city: text('city'),
      state: text('state'),
      zip: text('zip'),
    };
  });
}
