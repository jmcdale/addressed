import { describe, expect, it } from 'vitest';
import { addressLines } from '../core/recipient';
import { importList, type Corrections } from './importList';

/** What would be printed for each recipient. */
const printed = (text: string, corrections?: Corrections) =>
  importList(text, corrections).recipients.map(addressLines);
const uses = (text: string, corrections?: Corrections) =>
  importList(text, corrections).columns.map((column) => column.use);

const example = ['The Example Family', '12 Sample Street', 'Testville, OR 00123'];
const barnaby = ['Barnaby Notreal', '618 Figment Road', 'Dreamfield, OH 00890'];

describe('importing columns', () => {
  const cells = [
    ['Name', 'Address', 'Address 2', 'City', 'State', 'Zip'],
    ['The Example Family', '12 Sample Street', '', 'Testville', 'OR', '00123'],
    ['Dr. Juniper Madeup', '7 Nowhere Lane', 'Apt 4', 'Pretend Falls', 'MN', '00789'],
  ];

  it.each([
    ['spreadsheet cells', '\t'],
    ['comma-separated text', ','],
    ['semicolon-separated text', ';'],
  ])('reads %s into separate fields', (_, delimiter) => {
    const result = importList(cells.map((row) => row.join(delimiter)).join('\n'));
    expect(result).toMatchObject({ kind: 'columns', delimiter, headerRow: 0, warnings: [] });
    expect(result.recipients).toEqual([
      {
        name: 'The Example Family',
        address: '12 Sample Street',
        address2: '',
        city: 'Testville',
        state: 'OR',
        zip: '00123',
      },
      {
        name: 'Dr. Juniper Madeup',
        address: '7 Nowhere Lane',
        address2: 'Apt 4',
        city: 'Pretend Falls',
        state: 'MN',
        zip: '00789',
      },
    ]);
  });

  it('keeps the first row as a recipient when there is no header row', () => {
    const text = cells
      .slice(1)
      .map((row) => row.join(','))
      .join('\n');
    expect(importList(text).headerRow).toBeNull();
    expect(printed(text)).toEqual([
      example,
      ['Dr. Juniper Madeup', '7 Nowhere Lane', 'Apt 4', 'Pretend Falls, MN 00789'],
    ]);
  });

  it('keeps a first row without a street number when there is no header row', () => {
    const text =
      'Wren Invented\tRose Cottage\tSupposeburg\tWA\t00345\nBarnaby Notreal\t618 Figment Road\tDreamfield\tOH\t00890';
    expect(printed(text)).toEqual([
      ['Wren Invented', 'Rose Cottage', 'Supposeburg, WA 00345'],
      barnaby,
    ]);
  });

  it('lines up rows that leave out the second address line', () => {
    const text =
      'The Example Family, 12 Sample Street, Testville, OR 00123\nWren Invented, 9 Hypothetical Hill, Unit 12, Supposeburg, WA 00345';
    expect(printed(text)).toEqual([
      example,
      ['Wren Invented', '9 Hypothetical Hill', 'Unit 12', 'Supposeburg, WA 00345'],
    ]);
  });

  it('keeps a recipient above what looks like a header row', () => {
    const text = 'Wren Invented,9 Hypothetical Hill\nName,Address\nOtto Placeholder,4 Hill Road';
    expect(printed(text)).toHaveLength(3);
  });

  it('accepts addresses without any numbers below a header row', () => {
    expect(printed('Name\tAddress\nWren Invented\tRose Cottage')).toEqual([
      ['Wren Invented', 'Rose Cottage'],
    ]);
  });

  it('imports a single recipient without a header row', () => {
    expect(printed('The Example Family\t12 Sample Street\tTestville\tOR\t00123')).toEqual([example]);
  });

  it('reads quoted cells containing delimiters, quotes and line breaks', () => {
    const text =
      'Name,Address,City,State,Zip\r\n"Madeup, Juniper ""June""","7 Nowhere Lane\r\nApt 4","Pretend Falls",MN,00789\r\n';
    expect(printed(text)).toEqual([
      ['Madeup, Juniper "June"', '7 Nowhere Lane', 'Apt 4', 'Pretend Falls, MN 00789'],
    ]);
  });

  it('never lets an unmatched quotation mark swallow the rows after it', () => {
    const text =
      'Name\tAddress\tCity\tState\tZip\n"Bunny" Madeup\t7 Nowhere Lane\tPretend Falls\tMN\t00789\n"The Example Family\t12 Sample Street\tTestville\tOR\t00123\nBarnaby Notreal\t618 Figment Road\tDreamfield\tOH\t00890';
    expect(printed(text)).toHaveLength(3);
    expect(printed(text)[2]).toEqual(barnaby);
  });

  it('copes with empty columns, cells and rows', () => {
    const text =
      ',,,,,,\n,Name,,Address,City,State,Zip\n,,,,,,\n,The Example Family,,12 Sample Street,Testville,OR,00123\n,Wren Invented,,,,,\n\n,Barnaby Notreal,,618 Figment Road,Dreamfield,OH,00890,,\n,,,,,,\n';
    expect(printed(text)).toEqual([example, ['Wren Invented'], barnaby]);
    expect(importList(text).warnings).toEqual([]);
  });

  it('copes with an empty column when there is no header row', () => {
    const text =
      '\tThe Example Family\t\t12 Sample Street\tTestville\tOR\t00123\n\tBarnaby Notreal\t\t618 Figment Road\tDreamfield\tOH\t00890';
    expect(printed(text)).toEqual([example, barnaby]);
  });

  it('puts first and last names together, whichever comes first', () => {
    const text =
      'Last Name,First Name,Street Address,City,State,ZIP Code,Email Address\nNotreal,Barnaby,618 Figment Road,Dreamfield,OH,00890,barnaby@example.com';
    expect(printed(text)).toEqual([barnaby]);
  });

  it('finds a header row below a title, and says that the title is left out', () => {
    const text =
      'Card list,,,,\nName,Address,City,State,Zip\nBarnaby Notreal,618 Figment Road,Dreamfield,OH,00890';
    expect(importList(text).headerRow).toBe(1);
    expect(printed(text)).toEqual([barnaby]);
    expect(importList(text).warnings).toEqual([expect.stringMatching(/above the header/)]);
  });

  it('works out columns whose headers it doesn’t know', () => {
    const text =
      'Who,Where,Place,Region,ZIP\nBarnaby Notreal,618 Figment Road,Dreamfield,OH,00890';
    expect(uses(text)).toEqual(['name', 'address', 'city', 'state', 'zip']);
  });

  it('splits city, state and zip that share a column', () => {
    const [recipient] = importList(
      'Name,Address,City State Zip\nBarnaby Notreal,618 Figment Road,"Dreamfield, OH 00890"',
    ).recipients;
    expect(recipient).toMatchObject({ city: 'Dreamfield', state: 'OH', zip: '00890' });
  });

  it('splits a whole address in one column', () => {
    const text = 'Name\tAddress\nBarnaby Notreal\t618 Figment Road, Dreamfield, OH 00890';
    expect(printed(text)).toEqual([barnaby]);
  });

  describe.each(['Name,Address,Address 2,City,State,Zip', 'Name,Street,Unit,City,State,Zip'])(
    'with a whole address of several lines in one cell, below %s',
    (headers) => {
      it.each([
        [['12 Sample Street', 'Testville, OR 00123']],
        [['12 Sample Street', 'Apt 4', 'Testville, OR 00123']],
        [['c/o Wren Invented', '12 Sample Street', 'Apt 4', 'Testville, OR 00123']],
        [['1 Fake Road', 'Inventon', 'AB1 2CD', 'United Kingdom']],
      ])('prints each line separately: %j', (lines) => {
        const text = `${headers}\nThe Example Family,"${lines.join('\n')}",,,,`;
        expect(printed(text)).toEqual([['The Example Family', ...lines]]);
      });

      it('prints a second address line from its own column above the city', () => {
        const text = `${headers}\nThe Example Family,"12 Sample Street\nTestville, OR 00123",Apt 4,,,`;
        expect(printed(text)).toEqual([
          ['The Example Family', '12 Sample Street', 'Apt 4', 'Testville, OR 00123'],
        ]);
      });
    },
  );

  it.each([
    ['"c/o Wren Invented\n12 Sample Street",Apt 4,Testville,OR,00123'],
    ['"c/o Wren Invented\n12 Sample Street\nTestville, OR 00123",Apt 4,,,'],
  ])('keeps the lines of a street apart when there is a second address line too: %j', (cells) => {
    expect(printed(`Name,Address,Address 2,City,State,Zip\nThe Example Family,${cells}`)).toEqual([
      ['The Example Family', 'c/o Wren Invented', '12 Sample Street', 'Apt 4', 'Testville, OR 00123'],
    ]);
  });

  it('says which rows have nothing to print, by their row in the spreadsheet', () => {
    const text =
      'Name,Address,City,State,Zip,Notes\nBarnaby Notreal,618 Figment Road,Dreamfield,OH,00890,\n\n,,,,,Order more stamps';
    const { recipients, warnings } = importList(text);
    expect(recipients).toHaveLength(1);
    expect(warnings).toEqual([expect.stringMatching(/Row 4 /)]);
  });
});

describe('correcting the columns', () => {
  const text = 'Barnaby Notreal,618 Figment Road,Dreamfield,OH,00890\nZoë Fictícia,1 Cove,Inventia,CA,00234';

  it('lets the user say that a row is the header', () => {
    expect(printed(text, { headerRow: 0 })).toEqual([
      ['Zoë Fictícia', '1 Cove', 'Inventia, CA 00234'],
    ]);
  });

  it('lets the user say that there is no header', () => {
    const { recipients } = importList(`Name,Address,City,State,Zip\n${text}`, { headerRow: null });
    expect(recipients).toHaveLength(3);
  });

  it('lets the user change what a column is', () => {
    const swapped = 'Dreamfield,618 Figment Road,Barnaby Notreal,OH,00890';
    expect(printed(swapped, { uses: { 0: 'city', 2: 'name' } })).toEqual([barnaby]);
    expect(printed(swapped, { uses: { 0: 'city', 1: 'ignore', 2: 'name' } })).toEqual([
      ['Barnaby Notreal', 'Dreamfield, OH 00890'],
    ]);
  });

  it('lets the user map columns to ready-made lines', () => {
    const corrections: Corrections = {
      uses: { 0: 'lines', 1: 'lines', 2: 'lines', 3: 'ignore', 4: 'ignore' },
    };
    expect(importList(text, corrections).recipients[0]).toEqual({
      lines: ['Barnaby Notreal', '618 Figment Road', 'Dreamfield'],
    });
  });

  it('lets the user switch between columns and address blocks', () => {
    expect(importList(text, { kind: 'blocks' })).toMatchObject({
      kind: 'blocks',
      recipients: [{ lines: expect.any(Array) }],
    });
    expect(importList(example.join('\n'), { kind: 'columns' }).kind).toBe('columns');
  });

  it('ignores corrections that don’t fit the text', () => {
    expect(() => importList(text, { headerRow: 40, uses: { 30: 'name' } })).not.toThrow();
  });
});

describe('importing ready-made lines', () => {
  const lines = { lines: example };

  it('recognizes columns already laid out as lines', () => {
    const text = [
      example.join('\t') + '\t',
      'Wren Invented\t9 Hypothetical Hill\tUnit 12\tSupposeburg, WA 00345',
    ].join('\n');
    expect(importList(text).recipients).toEqual([
      lines,
      { lines: ['Wren Invented', '9 Hypothetical Hill', 'Unit 12', 'Supposeburg, WA 00345'] },
    ]);
  });

  it('recognizes headers such as Line 1', () => {
    const text = `Line 1,Line 2,Line 3\n${example.map((line) => `"${line}"`).join(',')}`;
    expect(importList(text).recipients).toEqual([lines]);
  });

  it('splits whole addresses held in single spreadsheet cells', () => {
    const text = `"${example.join('\n')}"\n"${barnaby.join('\n')}"`;
    expect(importList(text).recipients).toEqual([lines, { lines: barnaby }]);
  });
});

describe('importing address blocks', () => {
  const blocks = `${example.join('\n')}\n\n${barnaby.join('\n')}`;

  it('keeps each block as ready-made lines, including the last without a trailing newline', () => {
    expect(importList(blocks)).toMatchObject({
      kind: 'blocks',
      recipients: [{ lines: example }, { lines: barnaby }],
      warnings: [],
    });
  });

  it.each([
    ['Windows line endings', blocks.replaceAll('\n', '\r\n')],
    ['several blank lines, some with spaces', `\n \n${blocks.replace('\n\n', '\n \t\n\n')}\n\n`],
    ['indented lines', blocks.replace(/^(?=.)/gm, '\t')],
  ])('copes with %s', (_, text) => {
    expect(printed(text)).toEqual([example, barnaby]);
  });

  it('reads a single block', () => {
    expect(importList(example.join('\n')).recipients).toEqual([{ lines: example }]);
  });

  it('isn’t fooled by a comma in every line', () => {
    const text =
      'Madeup, Juniper\n7 Nowhere Lane, Apt 4\nPretend Falls, MN 00789\n\nNotreal, Barnaby\n618 Figment Road, Unit 2\nDreamfield, OH 00890';
    expect(importList(text)).toMatchObject({ kind: 'blocks' });
    expect(printed(text)).toHaveLength(2);
  });

  it('warns when addresses seem to have run together', () => {
    const { warnings } = importList([...example, ...barnaby, ...example].join('\n'));
    expect(warnings).toEqual([expect.stringMatching(/blank line/)]);
  });
});

describe('cleaning up text', () => {
  it('composes accents and removes invisible characters', () => {
    const text =
      '\uFEFFName,Address,City,State,Zip\nZoe\u0308 Fict\u00ADi\u0301cia\u200B,2201\u00A0Make\u2060-Believe Boulevard,Inventia,CA,\u200E00234';
    expect(importList(text).headerRow).toBe(0);
    expect(printed(text)).toEqual([
      ['Zoë Fictícia', '2201 Make-Believe Boulevard', 'Inventia, CA 00234'],
    ]);
  });
});

describe('text with no usable addresses', () => {
  it.each([
    ['nothing', ''],
    ['only blank space', ' \n\t\n,,,\n'],
    ['only a header row', 'Name,Address,City,State,Zip\n'],
    ['prose', 'Hello there, see you soon.'],
    ['one line', 'The Example Family'],
    ['numbers', '1,2\n3,4'],
    ['only names', 'Name\nBarnaby Notreal\nWren Invented'],
    ['a stray quotation mark', '"'],
  ])('gives a clear message for %s', (_, text) => {
    const { recipients, warnings } = importList(text);
    expect(recipients).toEqual([]);
    expect(warnings).toEqual([expect.stringMatching(/No addresses found/)]);
  });
});
