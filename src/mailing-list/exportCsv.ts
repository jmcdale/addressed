import Papa from 'papaparse';
import { addressLines, type Recipient } from '../core/recipient';

const fieldHeaders = {
  name: 'Name',
  address: 'Address',
  address2: 'Address 2',
  city: 'City',
  state: 'State',
  zip: 'Zip',
};
const fields = Object.keys(fieldHeaders) as (keyof typeof fieldHeaders)[];

const lineHeader = (index: number) => `Line ${index + 1}`;

/** True for exactly the header row that exporting writes, so that importing needn't guess. */
export function isExportHeader(cells: string[]): boolean {
  const names = Object.values(fieldHeaders);
  const hasFields = names.every((name, index) => cells[index] === name);
  const lines = hasFields ? cells.slice(names.length) : cells;
  return cells.length > 0 && lines.every((cell, index) => cell === lineHeader(index));
}

/** The whole mailing list, with headers that importing recognizes. */
export function exportCsv(recipients: Recipient[]): string {
  const hasFields = recipients.some(({ lines }) => !lines);
  const lineCount = Math.max(
    0,
    ...recipients.map((recipient) => (recipient.lines ? addressLines(recipient).length : 0)),
  );
  const lineNumbers = Array.from({ length: lineCount }, (_, index) => index);

  const headers = [
    ...(hasFields ? Object.values(fieldHeaders) : []),
    ...lineNumbers.map(lineHeader),
  ];
  const rows = recipients.map((recipient) => {
    const lines = recipient.lines ? addressLines(recipient) : [];
    return [
      ...(hasFields ? fields.map((field) => (recipient.lines ? '' : recipient[field])) : []),
      ...lineNumbers.map((index) => lines[index] ?? ''),
    ].map((text) => protect(text.replace(/\s+/g, ' ').trim()));
  });
  // Without the mark at the start, Excel misreads accents.
  return `\uFEFF${Papa.unparse([headers, ...rows], { newline: '\r\n' })}\r\n`;
}

/** What a spreadsheet would run as a formula, or turn into a number, a date or a time. */
const changedBySpreadsheets = [
  /^[=+\-@]/,
  /^[^\p{L}]*\d[^\p{L}]*$/u,
  /^\d+e\d+$/i,
  /^[\d:]+ ?[ap]m?$/i,
  /^(?=.*\d)(\d+[ /-]*)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?[ /,-]*[\d ,/-]*$/i,
];

/** Writes such text as ="00123", which spreadsheets show as plain text. Importing undoes it. */
function protect(text: string): string {
  return changedBySpreadsheets.some((pattern) => pattern.test(text))
    ? `="${text.replaceAll('"', '""')}"`
    : text;
}
