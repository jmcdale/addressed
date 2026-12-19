import type { Recipient } from './recipient';

/**
 * Where the list starts printing, counted from 0. That's the top unless there is a start point, or
 * if the start point is someone who is no longer on the list.
 */
export function startIndex(recipients: Recipient[], startId: string | undefined): number {
  return Math.max(0, recipients.findIndex(({ id }) => id === startId));
}

/** Who is printed, in list order: everyone from the start point on who isn't skipped. */
export function includedRecipients(
  recipients: Recipient[],
  startId: string | undefined,
): Recipient[] {
  return recipients.slice(startIndex(recipients, startId)).filter(({ skipped }) => !skipped);
}
