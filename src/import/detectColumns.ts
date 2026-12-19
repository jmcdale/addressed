import { cityStateZip, stateAndMaybeZip, wholeAddress, zipOnly } from '../core/addressPatterns';
import type { Row } from './parseColumns';

/** What a column holds. Columns with the same use are joined. */
export type ColumnUse =
  | 'name'
  | 'address'
  | 'address2'
  | 'city'
  | 'state'
  | 'zip'
  | 'lines'
  | 'ignore';

/** In the order they are printed. */
const nameParts = ['title', 'first', 'name', 'middle', 'last', 'suffix'] as const;
type NamePart = (typeof nameParts)[number];
type Meaning = Exclude<ColumnUse, 'ignore' | 'name'> | NamePart;

const knownHeaders: Record<Meaning, string> = {
  title: 'title|salutation|prefix|name prefix|honorific',
  first: 'first|first name|firstname|given name|forename|first names',
  name: 'name|names|full name|fullname|household|household name|family|family name|addressee|recipient|guest|guests|contact|display name|envelope name|name on envelope',
  middle: 'middle|middle name|middle initial',
  last: 'last|last name|lastname|surname',
  suffix: 'suffix|name suffix',
  address: 'address|address 1|address1|address line 1|address line|addr|addr 1|street|street 1|street address|street address 1|street name',
  address2:
    'address 2|address2|address line 2|address 3|address3|address line 3|addr 2|street 2|street address 2|extended address|apt|apartment|unit|suite|apt suite|apt unit|apt number',
  city: 'city|town|city town|town city|suburb|locality|city state|city state zip|city state zip code|city st zip|csz',
  state: 'state|st|province|region|state province|state region|state zip|county',
  zip: 'zip|zipcode|zip code|zip 4|postal code|postalcode|postcode|post code|zip postal code|postal',
  lines: 'line|lines|full address|mailing label|address block',
};

const knownMeanings = new Map(
  (Object.keys(knownHeaders) as Meaning[]).flatMap((meaning) =>
    knownHeaders[meaning].split('|').map((header) => [header, meaning] as const),
  ),
);

/** "Mailing Address: City" means "City", and so does "Address 1 - City" from Google Contacts. */
const headerPrefix =
  /^(?:(?:mailing|home|shipping|delivery|postal|recipient|guest|contact|current) )?(?:address (?:1 )?(?=\D))?/;

function wordsOf(header: string): string {
  return header
    .toLowerCase()
    .replace(/\(s\)/g, '')
    .replace(/[^\p{L}\d]+/gu, ' ')
    .trim();
}

function meaningOf(header: string): Meaning | undefined {
  const words = wordsOf(header);
  const withoutPrefix = words.replace(headerPrefix, '');
  if (/^line ?\d+$/.test(withoutPrefix)) return 'lines';
  return knownMeanings.get(words) ?? knownMeanings.get(withoutPrefix);
}

/**
 * What each header means beside the others. "St" is the street if another column holds the state, or
 * if that's what is in it. "County" is only printed where there is no state.
 */
function meaningsOf(headers: string[], contents: string[][]): (Meaning | undefined)[] {
  const found = headers.map(meaningOf);
  const named = headers.map((header) => wordsOf(header).replace(headerPrefix, ''));
  const isState = (column: number) => found[column] === 'state';
  const others = (...names: string[]) =>
    found.some((_, column) => isState(column) && !names.includes(named[column]!));

  return found.map((meaning, column) => {
    if (!isState(column)) return meaning;
    if (named[column] === 'st') {
      const isStreet = others('st', 'county') || mostly(contents[column] ?? [], looksLikeStreet);
      return isStreet ? 'address' : 'state';
    }
    return named[column] === 'county' && others('county') ? undefined : 'state';
  });
}

/** Where a column belongs among the parts of a name. Lower comes first. */
export function namePosition(header: string): number {
  const part = nameParts.indexOf(meaningOf(header) as NamePart);
  return part === -1 ? nameParts.indexOf('name') : part;
}

/** Finds the header row, or null if every row is a recipient. When unsure, nobody is lost. */
export function detectHeaderRow(rows: Row[]): number | null {
  // There may be a title or a note above it.
  const index = rows.slice(0, 5).findIndex(({ cells }) => {
    const known = cells.filter(meaningOf).length;
    return known >= 2 || (known === 1 && cells.every((cell) => meaningOf(cell) || !/\d/.test(cell)));
  });
  if (index === 0 || (index > 0 && isTitleAbove(rows.slice(0, index)))) return index;

  // Unknown words are headers if one stands over a column of zip codes.
  const [first, ...others] = rows;
  if (!first || first.cells.some((cell) => /\d/.test(cell))) return null;
  const overZips = first.cells.some(
    (cell, column) => cell && mostly(cellsOf(others, column), (text) => zipOnly.test(text)),
  );
  return overZips ? 0 : null;
}

/** True if no row could be a recipient. */
function isTitleAbove(rows: Row[]): boolean {
  return rows.every(({ cells }) => cells.filter(Boolean).length === 1);
}

/** Decides what each column holds, from its header and then from what's in it. */
export function detectUses(headers: string[] | undefined, rows: Row[], width: number): ColumnUse[] {
  const contents = Array.from({ length: width }, (_, column) => cellsOf(rows, column));
  const meanings = meaningsOf(headers ?? [], contents);
  const uses = contents.map((_, column) => useFromMeaning(meanings, column));
  const has = (...wanted: ColumnUse[]) => wanted.some((use) => uses.includes(use));
  /** Gives a use to the columns that don't have one yet. */
  const assign = (use: ColumnUse, columns: number[]) => {
    for (const column of columns) uses[column] = use;
  };
  const free = (matches: (text: string) => boolean, from = 0, to = width) =>
    uses.flatMap((use, column) =>
      use === 'ignore' && column >= from && column < to && mostly(contents[column]!, matches)
        ? [column]
        : [],
    );

  if (!has('lines') && !(has('name') && has('address'))) {
    if (!has('zip')) assign('zip', free((text) => zipOnly.test(text)).slice(-1));
    if (!has('state')) assign('state', free((text) => stateAndMaybeZip.test(text)).slice(-1));
    if (!has('address')) assign('address', free(looksLikeStreet).slice(0, 1));
    if (!has('address') && has('state', 'zip')) {
      // House names have no number to go by, so go by position: name, address, then city.
      const before = uses.findIndex((use) => use === 'state' || use === 'zip');
      const columns = free(Boolean, 0, before);
      if (columns.length > 2) assign('address', columns.slice(1, 2));
    }
    const street = uses.indexOf('address');
    if (street >= 0) {
      const end = Math.min(
        ...uses.flatMap((use, column) =>
          column > street && ['city', 'state', 'zip'].includes(use) ? [column] : [],
        ),
        width,
      );
      const words = free(hasNoDigits, street + 1, end);
      if (end < width && !has('state') && words.length > 1) assign('state', words.splice(-1));
      if (end < width && !has('city')) assign('city', words.splice(-1));
      if (!headers && !has('address2')) assign('address2', free(Boolean, street + 1, end).slice(0, 1));
      if (!has('name')) {
        const names = free(hasNoDigits, 0, street);
        assign('name', headers ? names.slice(0, 1) : names);
      }
    }
  }

  const using = (...wanted: ColumnUse[]) =>
    uses.flatMap((use, column) => (wanted.includes(use) ? [column] : []));
  const someIn = (columns: number[], pattern: RegExp) =>
    columns.some((column) => contents[column]!.some((text) => pattern.test(text)));

  if (has('city', 'state', 'zip') && has('address')) return uses;
  if (headers) {
    const addresses = using('address', 'address2');
    // "Address 1" to "Address 3" may hold finished lines rather than the parts of an address.
    if (someIn(addresses, cityStateZip)) assign('lines', [...using('name'), ...addresses]);
    else if (!has('address', 'lines'))
      assign('lines', free((text) => text.includes('\n') || cityStateZip.test(text)));
  } else if (!someIn(using('address'), wholeAddress) || someIn(using('address'), /\n/)) {
    // Not laid out as fields, so print whatever is there.
    assign('lines', contents.flatMap((cells, column) => (cells.length > 0 ? [column] : [])));
  }
  return uses;
}

function useFromMeaning(all: (Meaning | undefined)[], column: number): ColumnUse {
  const meaning = all[column];
  if (!meaning) return 'ignore';
  const repeated = all.indexOf(meaning) < column;
  if (meaning === 'lines' || meaning === 'address2') return meaning;
  if (meaning === 'address') {
    if (!repeated) return 'address';
    return all.includes('address2') ? 'ignore' : 'address2';
  }
  if (repeated) return 'ignore';
  if (meaning === 'city' || meaning === 'state' || meaning === 'zip') return meaning;
  // A name split across columns, unless there's also a column with the whole of it.
  const whole = all.includes('name') && all.includes('first');
  if (meaning === 'name') return 'name';
  if (meaning === 'first' || meaning === 'last') return whole ? 'ignore' : 'name';
  return all.includes('last') && !whole ? 'name' : 'ignore';
}

function cellsOf(rows: Row[], column: number): string[] {
  return rows.map(({ cells }) => cells[column] ?? '').filter(Boolean);
}

function mostly(cells: string[], matches: (text: string) => boolean): boolean {
  return cells.filter(matches).length > cells.length / 2;
}

function looksLikeStreet(text: string): boolean {
  return /\d/.test(text) && /\p{L}{2}/u.test(text) && !cityStateZip.test(text);
}

function hasNoDigits(text: string): boolean {
  return !/\d/.test(text);
}
