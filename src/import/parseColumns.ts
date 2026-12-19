import Papa from 'papaparse';
import { repairQuotes } from './repairQuotes';

export interface Row {
  cells: string[];
  /** Counting from 1, as a spreadsheet does. */
  number: number;
}

export interface ParsedColumns {
  rows: Row[];
  /** The numbers of rows with a quotation mark that could be read in more than one way. */
  unclearRows: number[];
}

/** Splits text into rows of trimmed cells, without blank rows. */
export function parseColumns(text: string, delimiter: string): ParsedColumns {
  const repaired = repairQuotes(text, delimiter);
  const { data } = Papa.parse<string[]>(repaired.text, { delimiter, quoteChar: '"', newline: '\n' });
  const rows = data
    .map((cells, index) => ({ cells: cells.map(readCell), number: index + 1 }))
    .filter(({ cells }) => cells.some(Boolean));
  return { rows, unclearRows: repaired.unclearRows };
}

function readCell(cell: string): string {
  // ="00123" is a common trick to make Excel keep the leading zeros. "Export CSV" uses it too.
  const [, text] = /^="((?:[^"]|"")*)"$/.exec(cell.trim()) ?? [];
  return text === undefined ? cell.trim() : text.replaceAll('""', '"').trim();
}
