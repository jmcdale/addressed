import { cityStateZip, stateAndMaybeZip, wholeAddress, zipOnly } from '../core/addressPatterns';
import { cleanText } from '../core/cleanText';
import { addressLines, type Address, type SeparateFields } from '../core/recipient';
import { isExportHeader } from '../mailing-list/exportCsv';
import { detectHeaderRow, detectUses, namePosition, type ColumnUse } from './detectColumns';
import { parseColumns, type Row } from './parseColumns';
import { maxAddressLines } from './repairQuotes';

/** Where the user disagrees with what was detected. Anything left out is detected. */
export interface Corrections {
  kind?: ListKind;
  /** Counts the rows in `ImportResult.rows`, from 0. Null if every row is a recipient. */
  headerRow?: number | null;
  /** By column index. */
  uses?: Record<number, ColumnUse>;
}

/** Spreadsheet-like columns, or address blocks separated by blank lines. */
export type ListKind = 'columns' | 'blocks';

export interface Column {
  index: number;
  header: string;
  /** Its first few cells that aren't empty. */
  samples: string[];
  use: ColumnUse;
}

export interface ImportResult {
  kind: ListKind;
  /** The rest, up to `columns`, only means something for columns. */
  delimiter: string;
  headerRow: number | null;
  /** The first few rows, to choose the header row from. */
  rows: string[][];
  /** Without the ones that are entirely empty. */
  columns: Column[];
  recipients: Address[];
  /** For the user to read. If nobody was found, the only one says so. */
  warnings: string[];
}

const sampleCount = 3;
const rowsToChooseFrom = 5;

/** Turns pasted text or a file's contents into recipients, and says how it did so. */
export function importList(text: string, corrections: Corrections = {}): ImportResult {
  const cleaned = cleanText(text);
  const detected = detectKind(cleaned);
  const kind = corrections.kind ?? detected.kind;
  const result =
    kind === 'blocks'
      ? importBlocks(cleaned)
      : importColumns(cleaned, detected.delimiter, corrections);

  if (hasAddresses(result)) return result;
  const fix =
    result.columns.length > 1
      ? 'Check what each column holds.'
      : 'Include the column headers if you have them, or put a blank line between addresses.';
  return { ...result, recipients: [], warnings: [`No addresses found. ${fix}`] };
}

/** Anything goes in an address, but without headers, a whole list without a number isn't one. */
function hasAddresses({ recipients, headerRow, rows }: ImportResult): boolean {
  if (headerRow !== null && isExportHeader(rows[headerRow] ?? [])) return recipients.length > 0;
  const printed = recipients.map(addressLines).filter((lines) => lines.length > 1);
  const some = (pattern: RegExp) => printed.some((lines) => pattern.test(lines.join()));
  return some(/\p{L}/u) && (headerRow !== null || some(/\d/));
}

function detectKind(text: string): { kind: ListKind; delimiter: string } {
  const exported = [',', '\t', ';', '|'].find((delimiter) =>
    isExportHeader(parseColumns(text, delimiter).rows[0]?.cells ?? []),
  );
  if (exported) return { kind: 'columns', delimiter: exported };

  const candidates = ['\t', ';', '|', ',']
    .map((delimiter) => {
      const { rows } = parseColumns(text, delimiter);
      const widths = rows.map(({ cells }) => cells.length);
      const atLeast = (width: number) => widths.filter((w) => w >= width).length / widths.length;
      const typical = widths.toSorted((a, b) => a - b)[Math.floor(widths.length / 2)] ?? 0;
      const consistency = widths.filter((width) => width === typical).length / widths.length;
      return { delimiter, rows, two: atLeast(2), three: atLeast(3), consistency };
    })
    // Tabs that only indent each line don't make columns.
    .filter(
      ({ two, rows }) => two > 0.5 && rows.some(({ cells }) => cells.filter(Boolean).length > 1),
    );

  const blocks = { kind: 'blocks', delimiter: ',' } as const;
  // Cells copied from a spreadsheet always have tabs between them, so nothing else can win.
  const best =
    candidates.find(({ delimiter }) => delimiter === '\t') ??
    candidates.toSorted((a, b) => b.consistency - a.consistency)[0];
  if (best) {
    const { delimiter, rows, three } = best;
    const isTable =
      delimiter === '\t' || three > 0.5 || detectHeaderRow(rows) !== null || !looksLikeBlocks(text);
    return isTable ? { kind: 'columns', delimiter } : blocks;
  }

  // A single column has no delimiter to go by, but a cell of several lines is in quotes.
  const { rows: single } = parseColumns(text, '\t');
  const isColumn =
    single.some(({ cells }) => cells.some((cell) => cell.includes('\n'))) ||
    detectHeaderRow(single) === 0;
  return isColumn ? { kind: 'columns', delimiter: '\t' } : blocks;
}

function looksLikeBlocks(text: string): boolean {
  const blocks = splitBlocks(text);
  const sizesFit = blocks.every(({ length }) => length > 1 && length <= maxAddressLines);
  const endsLikeBlock = cityStateZip.test(blocks[0]?.at(-1) ?? '');
  return sizesFit && (blocks.length > 1 || endsLikeBlock);
}

function splitBlocks(text: string): string[][] {
  return text
    .split(/\n\s*\n/)
    .map(splitLines)
    .filter((lines) => lines.length > 0);
}

function splitLines(text: string): string[] {
  return text.split('\n').map(oneLine).filter(Boolean);
}

function importBlocks(text: string): ImportResult {
  const recipients = splitBlocks(text).map((lines) => ({ lines }));
  const long = recipients.filter(({ lines }) => lines.length > maxAddressLines);
  return {
    kind: 'blocks',
    delimiter: '',
    headerRow: null,
    rows: [],
    columns: [],
    recipients,
    warnings: long.map(
      ({ lines }) =>
        `The address starting “${lines[0]}” has ${lines.length} lines. If that’s several addresses, put a blank line between them.`,
    ),
  };
}

function importColumns(text: string, delimiter: string, corrections: Corrections): ImportResult {
  const { rows: parsed, unclearRows } = parseColumns(text, delimiter);
  const headerRow =
    corrections.headerRow === undefined ? detectHeaderRow(parsed) : corrections.headerRow;
  const rows = headerRow === null ? alignEnds(parsed) : parsed;
  const headers = headerRow === null ? undefined : rows[headerRow]?.cells;
  const body = headerRow === null ? rows : rows.slice(headerRow + 1);
  const width = Math.max(0, ...rows.map(({ cells }) => cells.length));
  const uses = detectUses(headers, body, width).map(
    (use, column) => corrections.uses?.[column] ?? use,
  );

  const columns = uses.map((use, index) => ({
    index,
    header: oneLine(headers?.[index] ?? ''),
    samples: body.flatMap(({ cells }) => cells[index] || []).slice(0, sampleCount),
    use,
  }));
  // An exported list already has everything in its own field.
  const exported = isExportHeader(headers ?? []);
  const read = body.map((row) => ({ row, address: readRow(row, columns, exported) }));
  const empty = read.filter(({ address }) => addressLines(address).length === 0);

  const warnings: string[] = [];
  if (headerRow) {
    warnings.push(
      headerRow === 1
        ? 'The row above the header row is left out.'
        : `The ${headerRow} rows above the header row are left out.`,
    );
  }
  if (unclearRows.length > 0) warnings.push(describeUnclearRows(unclearRows));
  if (empty.length > 0) warnings.push(describeEmptyRows(empty.map(({ row }) => row.number)));

  return {
    kind: 'columns',
    delimiter,
    headerRow,
    rows: rows.slice(0, rowsToChooseFrom).map(({ cells }) => cells),
    columns: columns.filter(({ header, samples }) => header || samples.length > 0),
    recipients: read.filter((each) => !empty.includes(each)).map(({ address }) => address),
    warnings,
  };
}

/**
 * Typed lists often leave out an apartment altogether, rather than leaving its place empty. This
 * lines up the cities, states and zips at the ends of such rows.
 */
function alignEnds(rows: Row[]): Row[] {
  const width = Math.max(0, ...rows.map(({ cells }) => cells.length));
  return rows.map((row) => {
    const last = row.cells.at(-1) ?? '';
    const ending = zipOnly.test(last) ? 3 : stateAndMaybeZip.test(last) ? 2 : 0;
    if (!ending || row.cells.length === width) return row;
    const gap = Array<string>(width - row.cells.length).fill('');
    return { ...row, cells: row.cells.toSpliced(-ending, 0, ...gap) };
  });
}

function describeUnclearRows(numbers: number[]): string {
  const problem = 'a quotation mark that makes it unclear where a cell ends';
  if (numbers.length === 1) {
    return `Row ${numbers[0]} has ${problem}. Check that address, or remove the mark and import again.`;
  }
  return `${numbers.length} rows have ${problem}: ${listRows(numbers)}. Check those addresses, or remove the marks and import again.`;
}

function describeEmptyRows(numbers: number[]): string {
  const reason = 'nothing in the columns you’re using';
  if (numbers.length === 1) return `Row ${numbers[0]} has ${reason}, so it’s left out.`;
  return `${numbers.length} rows have ${reason}, so they’re left out: ${listRows(numbers)}.`;
}

function listRows(numbers: number[]): string {
  return numbers.slice(0, 5).join(', ') + (numbers.length > 5 ? ' and others' : '');
}

function readRow({ cells }: Row, columns: Column[], exported: boolean): Address {
  const cellsFor = (use: ColumnUse) =>
    columns.flatMap((column) => (column.use === use ? cells[column.index] || [] : []));
  const text = (use: ColumnUse, separator: string) => oneLine(cellsFor(use).join(separator));

  const names = columns
    .filter(({ use }) => use === 'name')
    .toSorted((a, b) => namePosition(a.header) - namePosition(b.header));
  const joined = {
    name: oneLine(names.map(({ index }) => cells[index] ?? '').join(' ')),
    // Still with its line breaks, which splitShared needs.
    address: cellsFor('address').join('\n'),
    address2: text('address2', ', ').replaceAll(' ,', ','),
    city: text('city', ' '),
    state: text('state', ' '),
    zip: text('zip', ' '),
  };
  // Exporting never writes line breaks, so a cell with some was filled in by someone else.
  const trusted = exported && !joined.address.includes('\n');
  const fields = trusted ? splitStreet(joined) : keepLines(joined, splitShared(joined));

  if (!columns.some(({ use }) => use === 'lines')) return fields;
  return { lines: [...addressLines(fields), ...cellsFor('lines').flatMap(splitLines)] };
}

/** Uses ready-made lines if separate fields would join lines that came apart. */
function keepLines(joined: SeparateFields, split: SeparateFields): Address {
  const { name, address, address2, city, state, zip } = joined;
  const street = splitLines(address);
  if (street.length < 2) return split;
  const hasPlace = city || state || zip;

  if (!address2) {
    const lines = [name, ...street].filter(Boolean);
    return hasPlace || addressLines(split).join('\n') === lines.join('\n') ? split : { lines };
  }
  // The second address line goes above the city, which may be in the street's own cell.
  const place = hasPlace
    ? addressLines({ ...split, name: '', address: '', address2: '' })
    : cityStateZip.test(street.at(-1)!)
      ? [street.pop()!]
      : [];
  return street.length > 1
    ? { lines: [name, ...street, address2, ...place].filter(Boolean) }
    : split;
}

/** Separates fields that share a cell, such as "Testville, OR 00123" in the city column. */
function splitShared(fields: SeparateFields): SeparateFields {
  const { city, state, zip } = fields;

  if (!city && !state && !zip) {
    const street = splitLines(fields.address).join(', ');
    const [, address, ...place] = wholeAddress.exec(street) ?? [];
    if (address) return { ...fields, address, ...placeFrom(place) };
  }
  const result = splitStreet(fields);

  const shared = !state && !zip && cityStateZip.exec(city);
  if (shared) return { ...result, ...placeFrom(shared.slice(1)) };
  const [, stateOnly, sharedZip] = (!zip && stateAndMaybeZip.exec(state)) || [];
  return stateOnly && sharedZip ? { ...result, state: stateOnly, zip: sharedZip } : result;
}

/** Moves a second line in the street's own cell to the second address line. */
function splitStreet(fields: SeparateFields): SeparateFields {
  const [address = '', ...more] = splitLines(fields.address);
  return { ...fields, address, address2: [...more, fields.address2].filter(Boolean).join(', ') };
}

function placeFrom([city = '', state = '', zip = '']: string[]) {
  return { city, state, zip };
}

function oneLine(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}
