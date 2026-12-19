import { addressLines, type Recipient } from '../core/recipient';

/** Finds recipients whose address has every word typed, ignoring case and accents. */
export function searchList(recipients: Recipient[], search: string): Recipient[] {
  const words = simplify(search).split(/\s+/).filter(Boolean);
  if (words.length === 0) return recipients;
  return recipients.filter((recipient) => {
    const text = simplify(addressLines(recipient).join(' '));
    return words.every((word) => text.includes(word));
  });
}

function simplify(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').replaceAll('’', "'").toLowerCase();
}
