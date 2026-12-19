import { cityStateZip, wholeAddress, zipOnly } from '../import/patterns';
import { addressLines, type Recipient } from './recipient';

/** `rest` means there is only one line, and `everything` that there is nothing to print. */
export type MissingField = 'name' | 'address' | 'city' | 'state' | 'zip' | 'rest' | 'everything';

const required = ['name', 'address', 'city', 'state', 'zip'] as const;

const states = new Set(
  (
    'AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ ' +
    'NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY AS GU MP PR VI AA AE AP'
  ).split(' '),
);
const country = /^(?:usa?|u\.s\.(?:a\.)?|united states(?: of america)?)$/i;
const houseNumber = /^\d+\S*\s/;

/** What an address lacks, for a recipient who needs one to get their mail. */
export function findMissing(recipient: Recipient): MissingField[] {
  const lines = addressLines(recipient);
  if (lines.length === 0) return ['everything'];
  if (recipient.lines) return missingFromLines(lines);
  return required.filter((field) => !recipient[field].trim());
}

/**
 * Nobody knows which ready-made line is which, and addresses abroad look different. So this only
 * notices what is plain from a line with a city and state, or from there being just one line.
 */
function missingFromLines(lines: string[]): MissingField[] {
  if (lines.length === 1) return wholeAddress.test(lines[0]!) ? [] : ['rest'];
  const city = findCityLine(lines);
  if (city === undefined) return [];

  const missing: MissingField[] = [];
  if (city.index === 1) {
    if (houseNumber.test(lines[0]!)) missing.push('name');
    else if (!/\d/.test(lines[0]!)) missing.push('address');
  }
  const zipBelow = lines.slice(city.index + 1).some((line) => zipOnly.test(line));
  if (!city.hasZip && !zipBelow) missing.push('zip');
  return missing;
}

/** The last line such as "Testville, OR 00123" or "Testville, OR", but never the first line. */
function findCityLine(lines: string[]): { index: number; hasZip: boolean } | undefined {
  for (let index = lines.length - 1; index > 0; index--) {
    const line = lines[index]!;
    if (cityStateZip.test(line)) return { index, hasZip: true };
    const [, state = ''] = /^[^,\d]+?,?\s+([A-Z]{2})$/.exec(line) ?? [];
    if (states.has(state)) return { index, hasZip: false };
  }
  return undefined;
}

// Written out or not, with the kind of unit ignored: "Apt 4" and "#4" are the same door.
const sameWords = new Map(
  (
    'street:st avenue:ave av:ave road:rd drive:dr lane:ln boulevard:blvd court:ct place:pl ' +
    'terrace:ter circle:cir highway:hwy parkway:pkwy square:sq trail:trl north:n south:s east:e ' +
    'west:w northeast:ne northwest:nw southeast:se southwest:sw ' +
    'apartment: apt: unit: suite: ste: number: no:'
  )
    .split(' ')
    .map((pair) => pair.split(':') as [string, string]),
);

/** Recipients are replaced when they change, so the same one always has the same key. */
const keys = new WeakMap<Recipient, string | undefined>();

/**
 * The same for every way to write one address, whoever it's for. Undefined without a street,
 * because then it would be the same for a whole town.
 */
export function streetAddressKey(recipient: Recipient): string | undefined {
  if (!keys.has(recipient)) keys.set(recipient, createKey(recipient));
  return keys.get(recipient);
}

function createKey(recipient: Recipient): string | undefined {
  const lines = withoutName(recipient);
  if (!lines) return undefined;
  const key = lines
    .filter((line) => !country.test(line))
    .join(' ')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    // The last four digits of a long zip code.
    .replace(/\b(\d{5})-\d{4}$/, '$1')
    .replace(/['’.]/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .map((word) => sameWords.get(word) ?? word)
    .join('');
  return key || undefined;
}

/** The lines of an address after the name, or undefined if there is no street. */
function withoutName(recipient: Recipient): string[] | undefined {
  if (!recipient.lines) {
    return recipient.address.trim() ? addressLines({ ...recipient, name: '' }) : undefined;
  }
  const lines = addressLines(recipient);
  if (lines.length < 2) return undefined;
  const missing = missingFromLines(lines);
  if (missing.includes('address')) return undefined;
  return missing.includes('name') ? lines : lines.slice(1);
}
