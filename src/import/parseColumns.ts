import Papa from 'papaparse';

export interface Row {
  cells: string[];
  /** Counting from 1, as a spreadsheet does. */
  number: number;
}

/** Splits text into rows of trimmed cells, without blank rows. */
export function parseColumns(text: string, delimiter: string): Row[] {
  const quoted = parse(text, delimiter, '"');
  if (quoted.errors.some(({ type }) => type === 'Quotes')) {
    // A quotation mark without a partner can swallow every row after it. If the text makes an even
    // table with quotation marks read as ordinary characters, then that's what they are.
    const literal = parse(text, delimiter, '\0');
    if (new Set(literal.rows.map(({ cells }) => cells.length)).size <= 1) return literal.rows;
  }
  return quoted.rows;
}

function parse(text: string, delimiter: string, quoteChar: string) {
  const { data, errors } = Papa.parse<string[]>(text, { delimiter, quoteChar, newline: '\n' });
  const rows = data
    .map((cells, index) => ({ cells: cells.map(readCell), number: index + 1 }))
    .filter(({ cells }) => cells.some(Boolean));
  return { rows, errors };
}

function readCell(cell: string): string {
  // ="00123" is a common trick to make Excel keep the leading zeros. "Export CSV" uses it too.
  const [, text] = /^="((?:[^"]|"")*)"$/.exec(cell.trim()) ?? [];
  return text === undefined ? cell.trim() : text.replaceAll('""', '"').trim();
}
