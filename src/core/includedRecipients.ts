import type { LayoutInput } from './layout';
import type { Recipient } from './recipient';

/** The recipients to print, in list order. Every kind of format prints exactly these. */
export function includedRecipients({ recipients }: LayoutInput): Recipient[] {
  return recipients;
}
