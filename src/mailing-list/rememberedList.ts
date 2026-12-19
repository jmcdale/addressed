import type { Recipient, SeparateFields } from '../core/recipient';
import { isObject, type Section } from '../storage/remembered';

export const rememberedMailingList: Section<Recipient[]> = {
  key: 'mailingList',
  fallback: [],
  read: (stored) => (Array.isArray(stored) ? readRecipients(stored) : undefined),
};

/** The id of the recipient to start printing from. */
export const rememberedStartPoint: Section<string | undefined> = {
  key: 'startPoint',
  fallback: undefined,
  read: (stored) => (typeof stored === 'string' ? stored : undefined),
};

/** Keeps every recipient that can be read, without the fields or lines that can't. */
function readRecipients(stored: unknown[]): Recipient[] {
  const usedIds = new Set<string>();
  return stored.filter(isObject).map((fields) => {
    const text = (field: 'id' | keyof Omit<SeparateFields, 'lines'>) => {
      const value = fields[field];
      return typeof value === 'string' ? value : '';
    };
    let id = text('id');
    if (!id || usedIds.has(id)) id = crypto.randomUUID();
    usedIds.add(id);
    const skipped = fields.skipped === true;
    if (Array.isArray(fields.lines)) {
      return { id, skipped, lines: fields.lines.filter((line) => typeof line === 'string') };
    }
    return {
      id,
      skipped,
      name: text('name'),
      address: text('address'),
      address2: text('address2'),
      city: text('city'),
      state: text('state'),
      zip: text('zip'),
    };
  });
}
