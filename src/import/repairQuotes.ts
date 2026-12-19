import { cityStateZip } from '../core/addressPatterns';

/** More lines than any address should need. */
export const maxAddressLines = 8;
/** Wider rows aren't addresses, and comparing ways to read them would take long. */
const maxCellsCompared = 100;

interface Cell {
  /** With quotation marks around it if it needs them, and any inside it doubled. */
  written: string;
  /** Where the delimiter or line break after it is. */
  end: number;
}

interface ScannedRow {
  cells: string[];
  end: number;
  /** Has a cell that starts with a quotation mark, but isn't quoted properly. */
  stray: boolean;
}

/**
 * People write quotation marks that don't quote a cell, as in `"Buddy" Fake` or `5" Street`. Read as
 * the start of a quoted cell, one of them can swallow the rows after it. This writes every such cell
 * properly, so that text can be split as usual. Where the marks could be read in more than one way,
 * it goes by how many cells the other rows have, and reports the row if that doesn't settle it.
 */
export function repairQuotes(text: string, delimiter: string): { text: string; unclearRows: number[] } {
  if (!text.includes('"')) return { text, unclearRows: [] };
  const { usualWidths, certain } = findUsualWidths();
  const isUsual = (width: number) => usualWidths.has(width);

  const rows: string[] = [];
  /** Counting from 1. */
  const unclearRows: number[] = [];
  for (let start = 0; start <= text.length; ) {
    const row = readRow(start);
    rows.push(row.cells.join(delimiter));
    if (row.unclear) unclearRows.push(rows.length);
    start = row.end + 1;
  }
  return { text: rows.join('\n'), unclearRows };

  function readRow(start: number): ScannedRow & { unclear: boolean } {
    let unclear = false;
    const row = scanRow(start, (cellStart, position) => {
      const plain = readPlain(cellStart);
      const quoted = readQuoted(cellStart);
      if (position >= maxCellsCompared) return quoted ?? plain;
      if (quoted) {
        const contents = text.slice(cellStart + 1, quoted.end);
        if (!contents.includes('\n')) return quoted;
        const choice = chooseForLines(start, position, plain, quoted, contents);
        unclear ||= choice.unclear;
        return choice.cell;
      }
      const widthWithinLine = widthFrom(plain, position, readWithinLine);
      if (isUsual(widthWithinLine) || isUsual(widthFrom(plain, position))) return plain;
      // Perhaps a quoted cell whose inner marks should have been doubled. It only goes on to
      // the next line if this one is plainly too short to be a row.
      const careless = readCarelesslyQuoted(cellStart);
      if (!careless || !isUsual(widthFrom(careless, position))) return plain;
      const joinsLines = text.slice(cellStart, careless.end).includes('\n');
      const tooShort = certain && widthWithinLine < Math.min(...usualWidths);
      return joinsLines && !tooShort ? plain : careless;
    });
    if (row.stray && !isUsual(row.cells.length)) unclear = true;
    return { ...row, unclear };
  }

  /** Decides between one cell of several lines, and a stray mark that joins rows together. */
  function chooseForLines(
    rowStart: number,
    position: number,
    plain: Cell,
    quoted: Cell,
    contents: string,
  ): { cell: Cell; unclear: boolean } {
    const lines = contents.split('\n').filter((line) => line.trim());
    const quotedWidth = widthFrom(quoted, position);
    const firstWidth = widthFrom(plain, position, readWithinLine);
    // Without a plain row to go by, lines that match each other could still be rows.
    const couldBeRow = certain ? isUsual : (width: number) => width > 1 && width === firstWidth;
    const firstIsUsual = couldBeRow(firstWidth);
    const quotedFits = isUsual(quotedWidth) && lines.length <= maxAddressLines;
    const restAreUsual = linesCouldBeRows(rowStart, quoted.end, couldBeRow);

    if (firstIsUsual && restAreUsual) {
      if (!quotedFits) return { cell: plain, unclear: false };
      // "Testville, OR 00123" looks like two cells, but is how an address ends.
      const lastLine = lines.at(-1)?.replace(/"\s*$/, '').trim() ?? '';
      if (cityStateZip.test(lastLine)) return { cell: quoted, unclear: false };
      // The more cells line up, the less likely that they are text within one cell. Tabs never are.
      const linesUp = lines[0]?.includes(delimiter) && (delimiter === '\t' || quotedWidth > 3);
      return { cell: linesUp ? plain : quoted, unclear: true };
    }
    if (quotedFits) return { cell: quoted, unclear: false };
    if (firstIsUsual) return { cell: plain, unclear: true };
    const rowInside = lines[0]?.includes(delimiter) || /\n\s*\n/.test(contents);
    return { cell: quoted, unclear: !!rowInside };
  }

  /** How many cells the row has if it goes on after this cell, which is at `position` in it. */
  function widthFrom(cell: Cell, position: number, readMarked = readByItself): number {
    if (isRowEnd(cell.end)) return position + 1;
    const rest = scanRow(cell.end + delimiter.length, readMarked, maxCellsCompared);
    return position + 1 + rest.cells.length;
  }

  /** Whether every line after the first could be a row, or the start of one. Skips blank lines. */
  function linesCouldBeRows(
    start: number,
    end: number,
    couldBeRow: (width: number) => boolean,
  ): boolean {
    for (let at = scanRow(start, readWithinLine).end + 1; at <= end; ) {
      const line = scanRow(at, readWithinLine);
      const isBlank = !line.cells.some((cell) => cell.trim());
      if (!isBlank && !couldBeRow(line.cells.length)) {
        const joined = scanRow(at, readByItself, maxCellsCompared);
        if (!couldBeRow(joined.cells.length)) return false;
      }
      at = line.end + 1;
    }
    return true;
  }

  /** How many cells rows have, going by the ones with the least doubt about them. */
  function findUsualWidths(): { usualWidths: Set<number>; certain: boolean } {
    const plain = new Set<number>();
    const likely = new Set<number>();
    const possible = new Set<number>();
    for (let start = 0; start <= text.length; ) {
      const { cells, stray, end } = scanRow(start);
      if (cells.some((cell) => cell.trim())) {
        const joinsLines = text.slice(start, end).includes('\n');
        (stray ? possible : joinsLines ? likely : plain).add(cells.length);
      }
      start = end + 1;
    }
    const usualWidths = [plain, likely, possible].find(({ size }) => size > 0) ?? possible;
    return { usualWidths, certain: plain.size > 0 };
  }

  /** Reads to the end of a row, with a say in how to read each cell that starts with a mark. */
  function scanRow(
    start: number,
    readMarked: (cellStart: number, position: number) => Cell = readByItself,
    limit = Infinity,
  ): ScannedRow {
    const cells: string[] = [];
    let stray = false;
    for (let at = start; ; ) {
      const marked = text[at] === '"';
      const cell = marked ? readMarked(at, cells.length) : readPlain(at);
      stray ||= marked && !readQuoted(at);
      cells.push(cell.written);
      if (isRowEnd(cell.end) || cells.length > limit) return { cells, end: cell.end, stray };
      at = cell.end + delimiter.length;
    }
  }

  /** Without looking at the rest of the text. */
  function readByItself(start: number): Cell {
    return readQuoted(start) ?? readPlain(start);
  }

  /** As if a mark never joined lines. */
  function readWithinLine(start: number): Cell {
    const quoted = readQuoted(start);
    return quoted && !text.slice(start, quoted.end).includes('\n') ? quoted : readPlain(start);
  }

  /** A cell whose marks are ordinary characters. */
  function readPlain(start: number): Cell {
    let end = start;
    while (!isCellEnd(end)) end++;
    const contents = text.slice(start, end);
    return { written: contents.startsWith('"') ? quote(contents) : contents, end };
  }

  /** A properly quoted cell: the first mark inside that isn't doubled has to end it. */
  function readQuoted(start: number): Cell | undefined {
    for (let at = start + 1; ; at += 2) {
      at = text.indexOf('"', at);
      if (at === -1) return undefined;
      if (text[at + 1] === '"') continue;
      const end = endAfterMark(at);
      return end === undefined ? undefined : { written: text.slice(start, at + 1), end };
    }
  }

  /** Like `readQuoted`, but goes on past marks that should have been doubled. */
  function readCarelesslyQuoted(start: number): Cell | undefined {
    let lines = 1;
    for (let at = start + 1; at < text.length; at++) {
      if (text[at] === '\n' && ++lines > maxAddressLines) return undefined;
      const end = text[at] === '"' ? endAfterMark(at) : undefined;
      if (end === undefined) continue;
      return { written: quote(text.slice(start + 1, at).replaceAll('""', '"')), end };
    }
    return undefined;
  }

  /** Where the cell ends, if there are only spaces between this mark and there. */
  function endAfterMark(mark: number): number | undefined {
    let end = mark + 1;
    while (text[end] === ' ') end++;
    return isCellEnd(end) ? end : undefined;
  }

  function isRowEnd(at: number): boolean {
    return at >= text.length || text[at] === '\n';
  }

  function isCellEnd(at: number): boolean {
    return isRowEnd(at) || text.startsWith(delimiter, at);
  }
}

const quote = (contents: string) => `"${contents.replaceAll('"', '""')}"`;
