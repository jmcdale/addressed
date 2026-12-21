import { describe, expect, it } from 'vitest';
import { fakeFont } from './fakeFont';
import { a7, avery5160 } from './formats';
import { layout, type FontMetrics, type LayoutInput } from './layout';
import { fixWarnings } from './warnings';
import type { Recipient, SeparateFields } from './recipient';

/** Only has Latin letters and the like. */
const font: FontMetrics = {
  ...fakeFont,
  supports: (character) => /^[\u0020-\u024f’]+$/.test(character),
};

function fields(id: string, changes: Partial<SeparateFields> = {}): SeparateFields & { id: string } {
  return {
    id,
    name: `Household ${id}`,
    address: `${id.charCodeAt(0)} Sample Street`,
    address2: '',
    city: 'Testville',
    state: 'OR',
    zip: '00123',
    ...changes,
  };
}

function recipient(id: string, { skipped, ...changes }: Partial<SeparateFields> & { skipped?: boolean } = {}): Recipient {
  return { ...fields(id, changes), skipped };
}

const lines = (id: string, ...printed: string[]): Recipient => ({ id, lines: printed });

function run(recipients: Recipient[], options: Partial<LayoutInput> = {}) {
  const style = { font: 'any', size: 14, align: 'left', color: '#000000' } as const;
  return layout({ recipients, format: a7, style, font, ...options });
}

const warn = (recipients: Recipient[], options?: Partial<LayoutInput>) =>
  run(recipients, options).warnings;

describe('missing fields', () => {
  it('has nothing to warn about in a complete address', () => {
    expect(warn([recipient('a')])).toEqual([]);
  });

  it('lists every field that is missing, but not the optional second address line', () => {
    expect(warn([recipient('a', { city: '', zip: '  ' }), recipient('b', { name: '' })])).toEqual([
      { type: 'missing-fields', recipientId: 'a', name: 'Household a', missing: ['city', 'zip'] },
      { type: 'missing-fields', recipientId: 'b', name: '98 Sample Street', missing: ['name'] },
    ]);
  });

  it('still prints a recipient without any text', () => {
    const blank = { name: '', address: '', city: '', state: '', zip: '' };
    const { pages, warnings } = run([recipient('a', blank), lines('b', ' ')]);
    expect(pages.map(({ texts }) => texts)).toEqual([[], []]);
    expect(warnings).toEqual([
      { type: 'missing-fields', recipientId: 'a', name: '', missing: ['everything'] },
      { type: 'missing-fields', recipientId: 'b', name: '', missing: ['everything'] },
    ]);
  });

  it.each([
    [['Wren Invented', '9 Hypothetical Hill', 'Supposeburg, WA 00345']],
    [['Wren Invented', '9 Hypothetical Hill, Supposeburg, WA 00345']],
    [['Wren Invented, 9 Hypothetical Hill, Supposeburg, WA 00345']],
    [['Wren Invented', 'c/o Alder', 'Blueberry Cottage', 'Supposeburg WA 00345-6789']],
    [['Wren Invented', '9 Hypothetical Hill', 'Supposeburg, WA', '00345']],
    [['Wren Invented', '10 Imaginary Road', 'Pretendham', 'ZZ1 1ZZ', 'United Kingdom']],
    [['Wren Invented', 'Musterweg 3', '00345 Musterdorf']],
    [['3 Little Madeups', '9 Hypothetical Hill', 'Supposeburg, WA 00345', 'USA']],
  ])('has no false alarms about ready-made lines: %j', (printed) => {
    expect(warn([lines('a', ...printed)])).toEqual([]);
  });

  it.each([
    [['Wren Invented'], ['rest']],
    [['Wren Invented', '9 Hypothetical Hill', 'Supposeburg, WA'], ['zip']],
    [['Wren Invented', '9 Hypothetical Hill', 'Supposeburg WA', 'USA'], ['zip']],
    [['Wren Invented', 'Supposeburg, WA 00345'], ['address']],
    [['Wren Invented', 'Supposeburg, WA'], ['address', 'zip']],
    [['9 Hypothetical Hill', 'Supposeburg, WA 00345'], ['name']],
  ])('notices what is plainly missing from ready-made lines: %j', (printed, missing) => {
    expect(warn([lines('a', ...printed)])).toEqual([
      { type: 'missing-fields', recipientId: 'a', name: printed[0], missing },
    ]);
  });
});

describe('likely duplicates', () => {
  const first = fields('a', {
    name: 'The Example Family',
    address: '12 Sample Street',
    address2: 'Apt. 4B',
  });
  const duplicateOfFirst = (id: string, name: string, above = false) => ({
    type: 'likely-duplicate',
    recipientId: id,
    name,
    other: { recipientId: 'a', name: 'The Example Family', above },
  });

  it.each<[string, Recipient]>([
    ['case, spacing and punctuation', { ...first, id: 'b', address: '12  SAMPLE street.', address2: 'apt 4-b', city: 'Test Ville' }],
    ['accents', { ...first, id: 'b', city: 'Tèstville' }],
    ['usual abbreviations', { ...first, id: 'b', address: '12 Sample St', address2: '#4B' }],
    ['a longer zip code', { ...first, id: 'b', zip: '00123-4567' }],
    ['ready-made lines', lines('b', 'The Example Family', '12 Sample St, Apt 4B', 'Testville, OR 00123', 'USA')],
  ])('are found despite differences in %s', (_, other) => {
    expect(warn([first, other])).toEqual([duplicateOfFirst('b', 'The Example Family')]);
  });

  it('are found by address alone, each pointing to the first', () => {
    const others = ['b', 'c'].map((id) => ({ ...first, id, name: `Otto ${id}` }));
    expect(warn([first, ...others])).toEqual([
      duplicateOfFirst('b', 'Otto b'),
      duplicateOfFirst('c', 'Otto c'),
    ]);
  });

  it('are not neighbors, or different places with the same name', () => {
    const others = [
      { ...first, id: 'b', address2: 'Apt 4C' },
      { ...first, id: 'c', address: '13 Sample Street' },
      { ...first, id: 'd', city: 'Fableton', zip: '00456' },
    ];
    expect(warn([first, ...others])).toEqual([]);
  });

  it('are not people who only share a town because their street is missing', () => {
    const people = [
      recipient('a', { address: '' }),
      recipient('b', { address: '' }),
      lines('c', 'Wren', 'Testville, OR 00123'),
      lines('d', 'Alder', 'Testville, OR 00123'),
    ];
    expect(warn(people).filter(({ type }) => type === 'likely-duplicate')).toEqual([]);
  });

  it('are settled by skipping either one', () => {
    const second = { ...first, id: 'b' };
    expect(warn([{ ...first, skipped: true }, second])).toEqual([]);
    expect(warn([first, { ...second, skipped: true }])).toEqual([]);
  });

  it('include someone above the start point, who may already have been printed', () => {
    const second = { ...first, id: 'b' };
    expect(warn([first, second], { startId: 'b' })).toEqual([
      duplicateOfFirst('b', 'The Example Family', true),
    ]);
  });
});

describe('characters that aren’t in the font', () => {
  it('are listed once each, as someone would see them', () => {
    const name = 'Ana 李明李 x\u0323';
    expect(warn([recipient('a', { name, city: 'Тest' })])).toEqual([
      { type: 'unsupported-characters', recipientId: 'a', name, characters: ['李', '明', 'x\u0323', 'Т'] },
    ]);
  });

  it('leave room for a box, with the text around it in place', () => {
    const { texts } = run([recipient('a', { name: 'Al 李 Bo' })]).pages[0]!;
    expect(texts[0]).toMatchObject({ text: 'Al 李 Bo', x: 162, size: 14 });
    // Six characters of 7pt and a box of 0.7 x 14pt.
    expect(texts[0]!.width).toBeCloseTo(51.8);
    expect(texts[0]!.runs).toEqual([
      { text: 'Al ', x: 0 },
      { text: ' Bo', x: expect.closeTo(30.8) },
    ]);
    expect(texts[0]!.boxes).toHaveLength(1);
    const [box] = texts[0]!.boxes!;
    expect(box!.x).toBeGreaterThan(21);
    expect(box!.x + box!.width).toBeLessThan(30.8);
    expect(texts[1]).not.toHaveProperty('boxes');
  });

  it('move with the printer nudge', () => {
    const people = [recipient('a', { name: 'Al 李 Bo' })];
    const [plain] = run(people).pages[0]!.texts;
    const [moved] = run(people, { nudge: { right: 0.125, up: 0.25 } }).pages[0]!.texts;
    // Boxes are measured from the start of their line.
    expect(moved).toEqual({ ...plain, x: plain!.x + 9, y: plain!.y + 18 });
  });

  it('are counted when shrinking text to fit', () => {
    const { pages, warnings } = run([recipient('a', { name: '李'.repeat(40) })]);
    const [line] = pages[0]!.texts;
    expect(line!.x + line!.width).toBeCloseTo(504);
    expect(warnings.map(({ type }) => type)).toEqual(['unsupported-characters']);
  });

  it('are found in the return address once, however many envelopes there are', () => {
    const people = [recipient('a'), recipient('b')];
    const returnAddress = 'Imogen 李\n3 Fictional Row';
    const expected = {
      type: 'return-address-unsupported-characters',
      name: 'Imogen 李',
      characters: ['李'],
    };
    expect(warn(people, { returnAddress })).toEqual([expected]);
    expect(run(people, { returnAddress }).pages[1]!.texts[3]!.boxes).toHaveLength(1);
    const labels = { format: avery5160, returnAddress };
    expect(warn(people, labels)).toEqual([]);
    expect(warn(people, { ...labels, labelContent: 'returnAddress' })).toEqual([expected]);
  });

  it('are not accents that were typed as separate characters in the return address', () => {
    expect(warn([recipient('a')], { returnAddress: 'Zoe\u0308 Pretend' })).toEqual([]);
  });
});

describe('who warnings are about', () => {
  const problems = { name: '李'.repeat(200), zip: '' };
  const list = [
    recipient('a', problems),
    recipient('b', { ...problems, skipped: true }),
    recipient('c', problems),
  ];

  it('is only people who will be printed', () => {
    const about = (options?: Partial<LayoutInput>) =>
      new Set(warn(list, options).map(({ recipientId }) => recipientId));
    expect(about()).toEqual(new Set(['a', 'c']));
    expect(about({ startId: 'b' })).toEqual(new Set(['c']));
    const labels = { format: avery5160, returnAddress: 'Imogen Pretend' } as const;
    expect(about(labels)).toEqual(new Set(['a', 'c']));
    expect(warn(list, { ...labels, labelContent: 'returnAddress' })).toEqual([]);
  });

  it('never changes who is printed', () => {
    expect(run(list).pages.map(({ recipientIds }) => recipientIds)).toEqual([['a'], ['c']]);
  });
});

describe('zip codes that lost their leading zero', () => {
  it.each([
    ['0123', '00123'],
    ['0123-4567', '00123-4567'],
  ])('warns about %s in a row with a US state, and offers %s', (zip, fixed) => {
    expect(warn([recipient('a', { zip })])).toEqual([
      { type: 'short-zip', recipientId: 'a', name: 'Household a', zip, fixed },
    ]);
  });

  it.each([
    [{ state: 'NSW', zip: '2000' }],
    [{ state: '', zip: '2000' }],
    [{ state: 'or', zip: '0123' }],
    [{ state: 'OR', zip: '00123' }],
    [{ state: 'OR', zip: '123' }],
  ])('leaves alone postal codes that may have four digits, and full zips: %j', (changes) => {
    expect(warn([recipient('a', changes)]).map(({ type }) => type)).not.toContain('short-zip');
  });

  it.each([
    [['Ana Pretend', '12 Sample St', 'Testville, OR 0123'], 2, 'Testville, OR 00123'],
    [['Ana Pretend', '12 Sample St', 'Testville OR 0123-4567'], 2, 'Testville OR 00123-4567'],
    [['Ana Pretend', '12 Sample St', 'Testville, OR', '0123'], 3, '00123'],
    [['Ana Pretend', '12 Sample St, Testville, OR 0123'], 1, '12 Sample St, Testville, OR 00123'],
    [['Ana Pretend, 12 Sample St, Testville, OR 0123'], 0, 'Ana Pretend, 12 Sample St, Testville, OR 00123'],
    [['Ana Pretend', '12 Sample St', 'Testville, PR 0123', 'USA'], 2, 'Testville, PR 00123'],
  ])('warns about ready-made lines %j', (printed, line, fixedLine) => {
    const [warning, ...others] = warn([lines('a', ...printed)]);
    expect(warning).toMatchObject({ type: 'short-zip', recipientId: 'a' });
    expect(others).toEqual([]);
    const fixed = fixWarnings([lines('a', ...printed)], [warning!]);
    expect(fixed).toEqual([lines('a', ...printed.with(line, fixedLine))]);
    expect(warn(fixed)).toEqual([]);
  });

  it.each([
    [['Ana Pretend', '1234 Sample St', 'Testville, OR 01234']],
    [['Ana Pretend', '12 Sample St', 'Apt 1234', 'Testville, OR 01234']],
    [['Ana Pretend', '12 Sample St', 'Suite 1234', 'Testville, OR']],
    [['Ana Pretend', '12 Sample St', 'Unit AK 1234', 'Testville, OR 01234']],
    [['Ana Pretend', 'Testville OR 1234 Sample St']],
    [['Ana Pretend', '12 Sample Street', 'Pretendville NSW 2000', 'Australia']],
    [['Testville, OR 0123', '12 Sample St']],
  ])('has no false alarms about ready-made lines: %j', (printed) => {
    expect(warn([lines('a', ...printed)]).map(({ type }) => type)).not.toContain('short-zip');
  });

  it('fixes every warning asked for in one go, keeps the rest of each recipient, and leaves others alone', () => {
    const mailingList = [
      recipient('a', { zip: ' 0123-4567 ' }),
      recipient('b'),
      lines('c', 'Ana Pretend', '12 Sample St', 'Testville, OR', ' 0123 ', ''),
      recipient('d', { zip: '' }),
    ];
    const warnings = warn(mailingList);
    const fixed = fixWarnings(mailingList, warnings);
    expect(fixed).toEqual([
      recipient('a', { zip: '00123-4567' }),
      recipient('b'),
      lines('c', 'Ana Pretend', '12 Sample St', 'Testville, OR', ' 00123 ', ''),
      recipient('d', { zip: '' }),
    ]);
    expect(fixed[1]).toBe(mailingList[1]);
    expect(warn(fixed).map(({ type }) => type)).toEqual(['missing-fields']);
  });
});
