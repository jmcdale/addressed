import Papa from 'papaparse';
import { describe, expect, it } from 'vitest';
import type { Address } from '../core/recipient';
import { importList } from '../import/importList';
import { exportCsv } from './exportCsv';

const household = {
  name: 'The Example Family',
  address: '12 Sample Street',
  address2: '',
  city: 'Testville',
  state: 'OR',
  zip: '00123',
};
const list = (...addresses: Address[]) =>
  addresses.map((address, index) => ({ ...address, id: `id-${index}` }));
const importAgain = (...addresses: Address[]) => importList(exportCsv(list(...addresses)));

describe('a mailing list exported as CSV', () => {
  it('imports again with the same separate fields, skipped recipients included', () => {
    const others = [
      { ...household, name: 'Zoë "Zo" Fictícia, Jr.', address2: 'Suite 900, "Rear"' },
      { ...household, name: '', city: '', zip: '' },
    ];
    const csv = exportCsv([{ ...household, id: 'a', skipped: true }, ...list(...others)]);
    expect(importList(csv)).toMatchObject({ recipients: [household, ...others], warnings: [] });
  });

  it('imports again with the same ready-made lines, however many there are', () => {
    const addresses = [
      { lines: ['Wren "Birdie" Invented', 'Testville, OR 00123'] },
      { lines: ['One', '2', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Testville, OR 00123'] },
    ];
    expect(importAgain(...addresses)).toMatchObject({ recipients: addresses, warnings: [] });
  });

  it.each([
    ['ready-made lines', [{ lines: ['Wren Invented'] }, { lines: ['Barnaby; Notreal'] }, { lines: ['A; B'] }]],
    ['separate fields', [{ ...household, address: '', city: '', state: '', zip: '' }]],
  ])('is recognized with only one line for each recipient, in %s', (_, addresses) => {
    expect(importAgain(...addresses)).toMatchObject({ recipients: addresses, warnings: [] });
  });

  it.each([
    { address: '12 Sample Street, Testville, OR 00123', city: '', state: '', zip: '' },
    { city: 'Testville, OR 00123', state: '', zip: '' },
    { state: 'OR 00123', zip: '' },
  ])('keeps an address that was typed into one field in that field: %o', (changes) => {
    const address = { ...household, ...changes };
    expect(importAgain(address).recipients).toEqual([address]);
  });

  it('keeps every line of a cell that had line breaks', () => {
    const { recipients } = importList(
      'Name,Street,City,State,Zip\nWren Invented,"9 Hypothetical Hill\nUnit 12",Supposeburg,WA,00345',
    );
    expect(recipients).toMatchObject([{ address: '9 Hypothetical Hill', address2: 'Unit 12' }]);
    expect(importAgain(...recipients).recipients).toEqual(recipients);
  });

  it('prints the same lines when the list has both kinds of recipient', () => {
    const lines = ['Wren Invented', '9 Hypothetical Hill', 'Supposeburg, WA 00345'];
    expect(importAgain(household, { lines }).recipients).toEqual([
      { lines: ['The Example Family', '12 Sample Street', 'Testville, OR 00123'] },
      { lines },
    ]);
  });

  const risky = [
    '00456',
    '3-4',
    '1/2',
    '12 A',
    '4E5',
    'May 5',
    '=1+1',
    '="00123"',
    '+1 "Plus" One',
    '-5',
    '@home',
  ];
  it.each(risky)('gives a spreadsheet %s as text, and imports it unchanged', (address2) => {
    const csv = exportCsv(list({ ...household, address2 }));
    const cell = Papa.parse<string[]>(csv, { skipEmptyLines: true }).data[1]?.[2];
    // A formula that is only a piece of text: nothing to run, and nothing to turn into a number.
    expect(cell).toMatch(/^="([^"]|"")*"$/);
    expect(importList(csv).recipients).toEqual([{ ...household, address2 }]);
  });

  it('opens with accents intact in Excel, which needs a byte order mark', () => {
    expect(exportCsv(list(household)).startsWith('\uFEFFName,Address,Address 2,City,State,Zip\r\n')).toBe(true);
  });
});
