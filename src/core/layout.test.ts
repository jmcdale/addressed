import { describe, expect, it } from 'vitest';
import { a7 } from './formats';
import { layout, type FontMetrics, type LayoutInput } from './layout';
import { addressLines, type Recipient } from './recipient';
import type { Style } from './style';

/** Every character is half as wide as the text is tall, so widths are easy to work out by hand. */
const font: FontMetrics = {
  widthOfText: (text, size) => text.length * size * 0.5,
  ascent: (size) => size,
  descent: (size) => size * 0.25,
};

const style: Style = { font: 'any', size: 14, align: 'left', color: '#000000' };

function recipient(id: string, fields: Partial<Recipient> = {}): Recipient {
  return {
    id,
    name: 'The Example Family',
    address: '12 Sample Street',
    address2: '',
    city: 'Testville',
    state: 'OR',
    zip: '00123',
    ...fields,
  };
}

function input(recipients: Recipient[]): LayoutInput {
  return { recipients, format: a7, style, font };
}

describe('layout of an A7 envelope', () => {
  it('makes the page 7.25 x 5.25 in', () => {
    const [page] = layout(input([recipient('a')])).pages;
    expect(page).toMatchObject({ width: 522, height: 378 });
  });

  it('starts 14pt text at x 2.25 in, y 2.75 in from the bottom left, with 18.5pt leading', () => {
    const [page] = layout(input([recipient('a')])).pages;
    expect(page?.texts).toEqual([
      { text: 'The Example Family', x: 162, y: 198, size: 14, width: 126, color: '#000000' },
      { text: '12 Sample Street', x: 162, y: 179.5, size: 14, width: 112, color: '#000000' },
      { text: 'Testville, OR 00123', x: 162, y: 161, size: 14, width: 133, color: '#000000' },
    ]);
  });

  it('prints an optional second address line on its own line', () => {
    const [page] = layout(input([recipient('a', { address2: 'Apt 4' })])).pages;
    expect(page?.texts.map((t) => t.text)).toEqual([
      'The Example Family',
      '12 Sample Street',
      'Apt 4',
      'Testville, OR 00123',
    ]);
  });

  it.each([
    [{ city: '' }, 'OR 00123'],
    [{ state: '' }, 'Testville 00123'],
    [{ state: '', zip: '' }, 'Testville'],
    [{ zip: '' }, 'Testville, OR'],
    [{ address: ' ', city: '', state: '', zip: '' }, 'The Example Family'],
  ])('leaves no gaps or stray punctuation when fields are missing: %o', (fields, lastLine) => {
    const [page] = layout(input([recipient('a', fields)])).pages;
    expect(page?.texts.at(-1)?.text).toBe(lastLine);
  });

  it('gives every recipient their own page, in list order', () => {
    const { pages } = layout(input([recipient('b'), recipient('a'), recipient('c')]));
    expect(pages.map((page) => page.recipientIds)).toEqual([['b'], ['a'], ['c']]);
  });

  it('has no pages for an empty mailing list', () => {
    expect(layout(input([])).pages).toEqual([]);
  });
});

describe('who is printed', () => {
  const list = [
    recipient('a'),
    recipient('b', { skipped: true }),
    recipient('c'),
    recipient('d', { skipped: true }),
    recipient('e'),
  ];
  const printed = (recipients: Recipient[], startId?: string) =>
    layout({ ...input(recipients), startId }).pages.flatMap((page) => page.recipientIds);

  it('leaves out skipped recipients', () => {
    expect(printed(list)).toEqual(['a', 'c', 'e']);
  });

  it.each([
    ['c', ['c', 'e']],
    ['d', ['e']],
    ['a', ['a', 'c', 'e']],
  ])('starting from %s, leaves out everyone above and still applies skips', (startId, expected) => {
    expect(printed(list, startId)).toEqual(expected);
  });

  it('prints everyone who isn’t skipped when the start point is no longer on the list', () => {
    expect(printed(list, 'gone')).toEqual(['a', 'c', 'e']);
  });

  it('has no pages when everyone from the start point on is skipped', () => {
    expect(printed(list.slice(0, 4), 'd')).toEqual([]);
  });

  it('only warns about recipients who are printed', () => {
    const long = { name: 'W'.repeat(100) };
    const recipients = [recipient('a', long), recipient('b', { ...long, skipped: true }), recipient('c', long)];
    const { warnings } = layout({ ...input(recipients), startId: 'b' });
    expect(warnings.map(({ recipientId }) => recipientId)).toEqual(['c']);
  });
});

describe('style of the address text', () => {
  it('gives every line the ink color', () => {
    const { pages } = layout({ ...input([recipient('a')]), style: { ...style, color: '#1f3b6d' } });
    expect(pages[0]?.texts.map((line) => line.color)).toEqual(['#1f3b6d', '#1f3b6d', '#1f3b6d']);
  });

  it('scales the leading with the size, from the same first baseline', () => {
    const { pages } = layout({ ...input([recipient('a')]), style: { ...style, size: 28 } });
    expect(pages[0]?.texts.map(({ x, y, size }) => ({ x, y, size }))).toEqual([
      { x: 162, y: 198, size: 28 },
      { x: 162, y: 161, size: 28 },
      { x: 162, y: 124, size: 28 },
    ]);
  });

  it('centers every line on the middle of an envelope', () => {
    const { pages } = layout({ ...input([recipient('a')]), style: { ...style, align: 'center' } });
    expect(pages[0]?.texts.map(({ x, y }) => ({ x, y }))).toEqual([
      { x: 198, y: 198 },
      { x: 205, y: 179.5 },
      { x: 194.5, y: 161 },
    ]);
  });
});

describe('text that is too long for an envelope', () => {
  const longName = (length: number) => recipient('a', { name: 'W'.repeat(length) });

  it('shrinks all lines just enough to end 0.25 in from the right edge', () => {
    const { pages, warnings } = layout(input([longName(60)]));
    const [first, second] = pages[0]!.texts;
    expect(first).toMatchObject({ x: 162, y: 198 });
    expect(first?.size).toBeCloseTo(11.4);
    expect(first!.x + first!.width).toBeCloseTo(504);
    expect(second?.size).toBeCloseTo(11.4);
    expect(second?.y).toBeCloseTo(182.936, 3);
    expect(warnings).toEqual([]);
  });

  it('shrinks centered text just enough to stay 0.25 in from both sides', () => {
    const centered = { ...input([longName(100)]), style: { ...style, align: 'center' as const } };
    const { pages, warnings } = layout(centered);
    const [first] = pages[0]!.texts;
    expect(first?.size).toBeCloseTo(9.72);
    expect(first?.x).toBeCloseTo(18);
    expect(first?.width).toBeCloseTo(486);
    expect(warnings).toEqual([]);
  });

  it('shrinks text that is too tall just enough to end 0.25 in from the bottom', () => {
    const short = { ...a7, heightInches: 2 };
    const { pages, warnings } = layout({ ...input([recipient('a', { address2: 'Apt 4' })]), format: short });
    const last = pages[0]!.texts.at(-1)!;
    expect(last.size).toBeCloseTo(13.627, 3);
    expect(last.y - last.size * 0.25).toBeCloseTo(18);
    expect(warnings).toEqual([]);
  });

  it('leaves other recipients at the chosen size', () => {
    const { pages } = layout(input([longName(60), recipient('b')]));
    expect(pages[1]?.texts[0]?.size).toBe(14);
  });

  it.each([
    ['wide', { format: a7, recipient: longName(100) }],
    ['tall', { format: { ...a7, heightInches: 1 }, recipient: recipient('a') }],
  ])('still prints text at 8pt when it is too %s, with a warning', (_, { format, recipient: long }) => {
    const short = recipient('b', { address: '', city: '', state: '', zip: '' });
    const { pages, warnings } = layout({ ...input([short, long]), format });
    expect(pages.map((page) => page.recipientIds)).toEqual([['b'], ['a']]);
    expect(pages[1]?.texts).toHaveLength(3);
    expect(pages[1]?.texts.every((line) => line.size === 8)).toBe(true);
    expect(warnings).toEqual([{ type: 'does-not-fit', recipientId: 'a', name: addressLines(long)[0] }]);
  });

  it('has nothing to warn about for a recipient without any text', () => {
    const blank = recipient('a', { name: '', address: '', city: '', state: '', zip: '' });
    expect(layout(input([blank]))).toMatchObject({ pages: [{ texts: [] }], warnings: [] });
  });

  it('warns only once text would have to be smaller than 8pt', () => {
    // 342 pt of room, at 4 pt for each 8pt character.
    const { pages, warnings } = layout(input([longName(85)]));
    expect(pages[0]?.texts[0]?.size).toBeCloseTo(8.047, 3);
    expect(warnings).toEqual([]);
    expect(layout(input([longName(86)])).warnings).toHaveLength(1);
  });
});
