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

  describe.each([
    ['comma-separated text', ','],
    ['tab-separated text', '\t'],
    ['semicolon-separated text', ';'],
  ])('stray quotation marks in %s', (_, delimiter) => {
    const header = ['Name', 'Address', 'City', 'State', 'Zip'];
    const place = ['Testville', 'OR', '00123'];
    const example = ['The Example Family', '12 Sample Street', ...place];
    const read = (...rows: string[][]) =>
      importList([header, ...rows].map((row) => row.join(delimiter)).join('\n'));
    const lines = (...rows: string[][]) => read(...rows).recipients.map(addressLines);
    const last = 'Testville, OR 00123';
    // Cells print on one line, so a tab within one becomes a space.
    const mark = delimiter === '\t' ? '' : delimiter;

    const strays: [string, string, string, string, string][] = [
      ['a nickname first', '"Buddy" Fake', '1 Madeup Way', '"Buddy" Fake', '1 Madeup Way'],
      ['two nicknames', '"Buddy" "Bud" Fake', '1 Madeup Way', '"Buddy" "Bud" Fake', '1 Madeup Way'],
      ['a nickname in the middle', 'Jo "Buddy" Fake', '1 Madeup Way', 'Jo "Buddy" Fake', '1 Madeup Way'],
      ['a nickname last', 'Jo "Buddy"', '1 Madeup Way', 'Jo "Buddy"', '1 Madeup Way'],
      ['a house name first', 'Jo Fake', '"The Barn" Madeup Way', 'Jo Fake', '"The Barn" Madeup Way'],
      ['doubled marks', '""Buddy"" Fake', '1 Madeup Way', '""Buddy"" Fake', '1 Madeup Way'],
      ['an unclosed mark', '"Jo Fake', '1 Madeup Way', '"Jo Fake', '1 Madeup Way'],
      ['an unclosed mark in a street', 'Jo Fake', '"1 Madeup Way', 'Jo Fake', '"1 Madeup Way'],
      ['an inch mark', 'Jo Fake', '5" Street', 'Jo Fake', '5" Street'],
      ['an inch mark last', 'Jo Fake', 'Unit 5"', 'Jo Fake', 'Unit 5"'],
      ['only a mark', '" Jo Fake', '1 Madeup Way', '" Jo Fake', '1 Madeup Way'],
    ];
    const neighbors: [string, string[], string[]][] = [
      ['nothing quoted', example, ['The Example Family', '12 Sample Street', last]],
      [
        'a quoted delimiter',
        ['Ana Pretend', `"2 Pretend St${delimiter} Apt 3"`, ...place],
        ['Ana Pretend', `2 Pretend St${mark} Apt 3`, last],
      ],
      [
        'a quoted line break',
        ['Ana Pretend', '"2 Pretend St\nApt 3"', ...place],
        ['Ana Pretend', '2 Pretend St', 'Apt 3', last],
      ],
      [
        'doubled marks within quotes',
        [`"Pretend${delimiter} ""Annie"""`, '"2 Pretend St"', ...place],
        [`Pretend${mark} "Annie"`, '2 Pretend St', last],
      ],
      ['an empty quoted cell', ['Ana Pretend', '2 Pretend St', '""', 'OR', '00123'], ['Ana Pretend', '2 Pretend St', 'OR 00123']],
      ['an inch mark last', ['Ana Pretend', 'Unit 5"', ...place], ['Ana Pretend', 'Unit 5"', last]],
      ['another stray mark', ['"Annie" Pretend', '2 Pretend St', ...place], ['"Annie" Pretend', '2 Pretend St', last]],
    ];

    for (const [what, name, address, printedName, printedAddress] of strays) {
      const stray = [name, address, ...place];
      const strayLines = [printedName, printedAddress, last];
      it.each(neighbors)(`keeps recipients apart with ${what}, beside %s`, (_, row, rowLines) => {
        expect(lines(stray, row, example)).toEqual([strayLines, rowLines, lines(example)[0]]);
        expect(lines(row, stray, stray, row)).toEqual([rowLines, strayLines, strayLines, rowLines]);
        // An unclosed mark, and then one that could close it, in the same column.
        const unclear = address.startsWith('"1') && row[1]!.startsWith('Unit 5');
        expect(read(stray, row, example).warnings).toEqual(
          unclear ? [expect.stringMatching(/^Row 2 .*quotation mark/)] : [],
        );
      });
    }

    it('reads a stray mark and a quoted cell in the same row', () => {
      const address = `"2 Pretend St${delimiter} Apt 3"`;
      expect(lines(['"Buddy" Fake', address, ...place], example)).toEqual([
        ['"Buddy" Fake', `2 Pretend St${mark} Apt 3`, last],
        lines(example)[0],
      ]);
    });

    it('reads marks that should have been doubled in a quoted cell', () => {
      const name = `"Fake${delimiter} "Buddy" Jo"`;
      expect(lines([name, '1 Madeup Way', ...place], example)).toEqual([
        [`Fake${mark} "Buddy" Jo`, '1 Madeup Way', last],
        lines(example)[0],
      ]);
      const address = '"The "Old" Barn\n1 Madeup Way"';
      expect(lines(['Jo Fake', address, ...place], example)).toEqual([
        ['Jo Fake', 'The "Old" Barn', '1 Madeup Way', last],
        lines(example)[0],
      ]);
    });

    it('keeps recipients apart without a header row', () => {
      const quoted = ['Ana Pretend', `"2 Pretend St${delimiter} Apt 3"`, ...place];
      const rows = [['"Buddy" Fake', '1 Madeup Way', ...place], quoted, ['"Jo Fake', '3 Madeup Way', ...place], example];
      const text = rows.map((row) => row.join(delimiter)).join('\n');
      expect(printed(text).map(([name]) => name)).toEqual([
        '"Buddy" Fake',
        'Ana Pretend',
        '"Jo Fake',
        'The Example Family',
      ]);
    });

    it('keeps several lines in every quoted cell when there is no row without them', () => {
      const rows = ['Ana Pretend', 'Jo Fake', 'Wren Invented'].map((name) => [name, '"2 Pretend St\nApt 3"', ...place]);
      const text = rows.map((row) => row.join(delimiter)).join('\n');
      expect(printed(text)).toEqual(rows.map(([name]) => [name, '2 Pretend St', 'Apt 3', last]));
      expect(importList(text).warnings).toEqual([]);
    });

    // Each of these once lost someone without a word.
    it.each([
      [[['"Jo" Fake', '5" Street'], ['"Ana Pretend', 'Unit 5"']]],
      [[['Jo Fake', '"1 Madeup Way'], ['Ana"', `"2 Pretend St${delimiter} Apt 3"`]]],
      [[['"Jo Fake', '"The Barn" Road'], ['Ana Pretend', '"2 Pretend St'], ['Wren"', '3 Invented Way']]],
      [[['"Jo Fake', '""'], ['"Annie" Pretend', '2 Pretend St'], ['"Wren Invented', 'Unit 5"']]],
    ])('never leaves anyone out silently: %j', (people) => {
      const text = people.map((person) => [...person, ...place].join(delimiter)).join('\n');
      const { recipients, warnings } = importList(text);
      if (recipients.length < people.length) expect(warnings).not.toEqual([]);
    });

    it('warns, naming the row, when a quoted cell could also be two rows', () => {
      const text = [
        ['Name', 'Address'],
        ['"Jo Fake', '1 Madeup Way'],
        ['Ana of Unit 5"', '2 Pretend St'],
      ];
      const { warnings } = importList(text.map((row) => row.join(delimiter)).join('\n'));
      expect(warnings).toEqual([expect.stringMatching(/Row 2 .*quotation mark/)]);
    });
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

  it.each([
    ['Name,St,City,State,Zip', 'Barnaby Notreal,618 Figment Road,Dreamfield,OH,00890'],
    ['Name,City,State,Zip,St', 'Barnaby Notreal,Dreamfield,OH,00890,618 Figment Road'],
    ['Name,St.,City,Province,Postal Code', 'Barnaby Notreal,618 Figment Road,Dreamfield,OH,00890'],
    ['Name,Street,City,St,Zip', 'Barnaby Notreal,618 Figment Road,Dreamfield,OH,00890'],
    ['Name,Address,City,County,St,Zip', 'Barnaby Notreal,618 Figment Road,Dreamfield,Figment,OH,00890'],
    ['Name,Address,City,County,State,Zip', 'Barnaby Notreal,618 Figment Road,Dreamfield,Figment,OH,00890'],
    ['Who,Where,City,St,Zip', 'Barnaby Notreal,618 Figment Road,Dreamfield,OH,00890'],
  ])('tells street and state apart by the whole header row: %s', (headers, row) => {
    expect(printed(`${headers}\n${row}`)).toEqual([barnaby]);
  });

  it('reads a lone St as the street if that is what it holds', () => {
    expect(printed('Name,St,City,Zip\nBarnaby Notreal,618 Figment Road,Dreamfield,00890')).toEqual([
      ['Barnaby Notreal', '618 Figment Road', 'Dreamfield 00890'],
    ]);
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
