import type { LayoutInput, LayoutResult } from './layout';
import { findMissing, streetAddressKey, type MissingField } from './addressChecks';
import { unsupportedCharacters } from './missingCharacters';
import { addressLines, recipientName, type Recipient } from './recipient';
import { findShortZip, withZipFixed, type ShortZip } from './shortZip';

/** A problem with a recipient, who is still printed. `name` is their first line. */
export type RecipientWarning = { recipientId: string; name: string } & (
  | { type: 'does-not-fit' }
  | { type: 'missing-fields'; missing: MissingField[] }
  | ({ type: 'short-zip' } & ShortZip)
  | { type: 'likely-duplicate'; other: OtherRecipient }
  | { type: 'unsupported-characters'; characters: string[] }
);

/** The first recipient with the same address. */
export interface OtherRecipient {
  recipientId: string;
  name: string;
  /** Above the start point, so they may have been printed already. */
  above: boolean;
}

/** A problem with the return address, which is still printed. */
export type ReturnAddressWarning = { recipientId?: undefined; name: string } & (
  | { type: 'return-address-does-not-fit' }
  | { type: 'return-address-unsupported-characters'; characters: string[] }
);

export type LayoutWarning = RecipientWarning | ReturnAddressWarning;

/**
 * Adds what can be said about the recipients without laying them out. Only about the ones who are
 * printed: the rest can't go wrong, and their warnings appear once they are printed again.
 */
export function withRecipientWarnings(
  result: LayoutResult,
  { recipients: mailingList, font, labelContent, format }: LayoutInput,
  printed: Recipient[],
): LayoutResult {
  if (format.kind === 'labelSheet' && labelContent === 'returnAddress') return result;
  const others = findDuplicates(mailingList, printed);
  const warnings = printed.flatMap((recipient): RecipientWarning[] => {
    const lines = addressLines(recipient);
    const about = { recipientId: recipient.id, name: lines[0] ?? '' };
    const missing = findMissing(recipient);
    const shortZip = findShortZip(recipient);
    const other = others.get(recipient.id);
    const characters = unsupportedCharacters(lines, font);
    return [
      ...(missing.length > 0 ? [{ ...about, type: 'missing-fields' as const, missing }] : []),
      ...(shortZip ? [{ ...about, type: 'short-zip' as const, ...shortZip }] : []),
      ...(other ? [{ ...about, type: 'likely-duplicate' as const, other }] : []),
      ...(characters.length > 0
        ? [{ ...about, type: 'unsupported-characters' as const, characters }]
        : []),
    ];
  });
  return { ...result, warnings: [...warnings, ...result.warnings] };
}

/** How to fix each kind of warning that can be fixed in one go. */
const fixes: Partial<Record<LayoutWarning['type'], (recipient: Recipient) => Recipient>> = {
  'short-zip': withZipFixed,
};

/** Whether the app can fix this warning itself, when asked. */
export function canFix(warning: LayoutWarning): warning is RecipientWarning {
  return warning.recipientId !== undefined && warning.type in fixes;
}

/** The mailing list with these warnings fixed. Everyone else stays the same object. */
export function fixWarnings(mailingList: Recipient[], warnings: LayoutWarning[]): Recipient[] {
  const toFix = new Map<string, ((recipient: Recipient) => Recipient)[]>();
  for (const warning of warnings) {
    const fix = fixes[warning.type];
    if (!fix || warning.recipientId === undefined) continue;
    toFix.set(warning.recipientId, [...(toFix.get(warning.recipientId) ?? []), fix]);
  }
  return mailingList.map((recipient) =>
    (toFix.get(recipient.id) ?? []).reduce((fixed, fix) => fix(fixed), recipient),
  );
}

/**
 * The first recipient with the same address, for everyone printed who isn't the first. Skipping
 * someone settles it. Being above the start point doesn't, as they may have been printed already.
 */
function findDuplicates(mailingList: Recipient[], printed: Recipient[]) {
  const isPrinted = new Set(printed.map(({ id }) => id));
  const first = new Map<string, Recipient>();
  const others = new Map<string, OtherRecipient>();
  for (const recipient of mailingList) {
    const key = recipient.skipped ? undefined : streetAddressKey(recipient);
    if (key === undefined) continue;
    const other = first.get(key);
    if (!other) first.set(key, recipient);
    else if (isPrinted.has(recipient.id)) {
      const above = !isPrinted.has(other.id);
      others.set(recipient.id, { recipientId: other.id, name: recipientName(other), above });
    }
  }
  return others;
}
