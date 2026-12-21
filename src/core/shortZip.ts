import { usStates } from './addressPatterns';
import type { Address } from './recipient';

/** A US zip code that a spreadsheet has shortened, and what it should be. */
export interface ShortZip {
  zip: string;
  fixed: string;
}

const shortZip = /^\d{4}(?:-\d{4})?$/;
/** Such as "Testville, OR" or "12 Sample St, Testville, OR", once any zip code is taken off. */
const cityAndState = /^(?:.*,\s*)?([^,\d]+?),?\s+([A-Z]{2})$/;
/** Words that start a line about a door, such as "Unit AK", rather than a city. */
const unit = /^(?:apt|apartment|unit|suite|ste|bldg|building|floor|fl|room|rm|box|p\.?\s?o\.? box|#)\b/i;

/** A zip code that has lost its leading zero, if the recipient has a US state. */
export function findShortZip(recipient: Address): ShortZip | undefined {
  const zip = recipient.lines ? findInLines(recipient.lines)?.zip : findInFields(recipient);
  return zip === undefined ? undefined : { zip, fixed: `0${zip}` };
}

/** The recipient with the leading zero added back. Changes nothing else, and nobody without one. */
export function withZipFixed<T extends Address>(recipient: T): T {
  if (!recipient.lines) {
    const zip = findInFields(recipient);
    return zip === undefined ? recipient : { ...recipient, zip: `0${zip}` };
  }
  const found = findInLines(recipient.lines);
  if (!found) return recipient;
  // That line ends in the short zip, as `findInLines` checked.
  const lines = recipient.lines.with(
    found.index,
    recipient.lines[found.index]!.replace(/(\d{4}(?:-\d{4})?)(\s*)$/, '0$1$2'),
  );
  return { ...recipient, lines };
}

function findInFields({ state, zip }: { state: string; zip: string }): string | undefined {
  const trimmed = zip.trim();
  return usStates.has(state.trim()) && shortZip.test(trimmed) ? trimmed : undefined;
}

/**
 * Only from the last line with a US city and state, never the first line, which is the name.
 * The zip is at the end of that line or alone on the next.
 */
function findInLines(lines: string[]): { index: number; zip: string } | undefined {
  const present = lines.flatMap((line, index) => (line.trim() ? [{ line: line.trim(), index }] : []));
  const first = present.length > 1 ? 1 : 0;
  for (let at = present.length - 1; at >= first; at--) {
    const { line, index } = present[at]!;
    const [, place = line, zip] = /^(.*?),?\s+(\d{4,5}(?:-\d{4})?)$/.exec(line) ?? [];
    const [, city = '', state = ''] = cityAndState.exec(place) ?? [];
    if (!usStates.has(state) || unit.test(city.trim())) continue;
    if (zip !== undefined) return shortZip.test(zip) ? { index, zip } : undefined;
    const next = present[at + 1];
    return next && shortZip.test(next.line) ? { index: next.index, zip: next.line } : undefined;
  }
  return undefined;
}
