import { describe, expect, it } from 'vitest';
import { a7, avery5160, describePaper } from './formats';
import { layout, type FontMetrics, type LayoutInput } from './layout';
import type { Recipient, SeparateFields } from './recipient';
import { defaultStyles, type Style } from './style';

/** Every character is half as wide as the text is tall, so widths are easy to work out by hand. */
const font: FontMetrics = {
  widthOfText: (text, size) => text.length * size * 0.5,
  ascent: (size) => size,
  descent: (size) => size * 0.25,
  supports: () => true,
};

const style: Style = { font: 'any', size: 10, align: 'left', color: '#000000' };

function recipient(id: string, name = 'The Example Family'): SeparateFields & { id: string } {
  return { id, name, address: '12 Sample Street', address2: '', city: 'Testville', state: 'OR', zip: '00123' };
}

const ids = (count: number) => Array.from({ length: count }, (_, index) => `r${index + 1}`);
const people = (count: number) => ids(count).map((id) => recipient(id));

function sheets(recipients: Recipient[], changes: Partial<LayoutInput> = {}) {
  return layout({ recipients, format: avery5160, style, font, ...changes });
}

describe('a sheet of Avery 5160/8160 labels', () => {
  it('is a Letter page with 3 x 10 labels of 2.625 x 1 in, 0.125 in between columns', () => {
    const [page] = sheets([recipient('a')]).pages;
    expect(page).toMatchObject({ width: 612, height: 792 });
    const labels = page!.labels!;
    expect(labels).toHaveLength(30);
    expect(labels.slice(0, 4).map(({ box }) => box)).toEqual([
      { x: 13.5, y: 684, width: 189, height: 72 },
      { x: 211.5, y: 684, width: 189, height: 72 },
      { x: 409.5, y: 684, width: 189, height: 72 },
      { x: 13.5, y: 612, width: 189, height: 72 },
    ]);
    expect(labels[29]!.box).toEqual({ x: 409.5, y: 36, width: 189, height: 72 });
    expect(describePaper(avery5160)).toBe('Letter, 8.5 × 11 in');
  });

  it('starts 10pt text 0.25 in from the left and 0.75 in from the top, with 14pt leading', () => {
    const [page] = sheets([recipient('a')]).pages;
    expect(page?.texts.map(({ text, x, y, size }) => ({ text, x, y, size }))).toEqual([
      { text: 'The Example Family', x: 18, y: 738, size: 10 },
      { text: '12 Sample Street', x: 18, y: 724, size: 10 },
      { text: 'Testville, OR 00123', x: 18, y: 710, size: 10 },
    ]);
  });

  it('fills each row from left to right, in list order', () => {
    const [page] = sheets(people(4)).pages;
    const firstLines = page!.texts.filter((_, index) => index % 3 === 0);
    expect(firstLines.map(({ x, y }) => [x, y])).toEqual([[18, 738], [216, 738], [414, 738], [18, 666]]);
    expect(page!.labels!.slice(0, 5).map((label) => label.recipientId)).toEqual(['r1', 'r2', 'r3', 'r4', undefined]);
  });

  it('centers text on its own label', () => {
    const [page] = sheets(people(2), { style: { ...style, align: 'center' } }).pages;
    // 90 pt wide, on labels with their middles at 108 and 306 pt.
    expect(page?.texts[0]?.x).toBe(63);
    expect(page?.texts[3]?.x).toBe(261);
  });

  it('has Arimo 10pt as its default style', () => {
    expect(defaultStyles.labelSheet).toMatchObject({ font: 'arimo', size: 10, align: 'left' });
  });

  it('never has the envelope return address on recipient labels', () => {
    const recipients = people(2);
    expect(sheets(recipients, { returnAddress: 'Imogen Pretend' })).toEqual(sheets(recipients));
  });
});

describe('page breaks and the start label', () => {
  const perSheet = (count: number, startLabel?: number) =>
    sheets(people(count), { startLabel }).pages.map((page) => page.recipientIds.length);

  it.each([
    [0, undefined, []],
    [30, undefined, [30]],
    [31, undefined, [30, 1]],
    [61, 1, [30, 30, 1]],
    [26, 5, [26]],
    [27, 5, [26, 1]],
    [32, 30, [1, 30, 1]],
  ])('prints %d recipients from label %s on sheets of %j', (count, startLabel, expected) => {
    expect(perSheet(count, startLabel)).toEqual(expected);
  });

  it('leaves labels before the start label blank on the first sheet only', () => {
    const { pages } = sheets(people(27), { startLabel: 5 });
    expect(pages[0]!.texts[0]).toMatchObject({ x: 216, y: 666 });
    expect(pages[0]!.labels!.slice(0, 5).map((label) => label.recipientId)).toEqual([
      undefined, undefined, undefined, undefined, 'r1',
    ]);
    expect(pages[1]!.texts[0]).toMatchObject({ x: 18, y: 738 });
    expect(pages.flatMap((page) => page.recipientIds)).toEqual(ids(27));
  });

  it('combines with a start point and skips', () => {
    const list = people(40).map((each) => ({ ...each, skipped: ['r2', 'r6', 'r39'].includes(each.id) }));
    const { pages } = sheets(list, { startId: 'r5', startLabel: 4 });
    const labels = pages.map((page) => page.labels!.map(({ recipientId }) => recipientId));
    const blank = undefined;
    // Labels 4 to 30 hold 27 of the 34 who are printed: r5, then r7 to r32.
    expect(labels[0]).toEqual([blank, blank, blank, 'r5', ...ids(32).slice(6)]);
    expect(labels[1]!.slice(0, 8)).toEqual([...ids(38).slice(32), 'r40', blank]);
    expect(pages).toHaveLength(2);
  });

  it('does not affect envelopes', () => {
    const { pages } = sheets(people(2), { format: a7, startLabel: 5 });
    expect(pages.map((page) => page.recipientIds)).toEqual([['r1'], ['r2']]);
  });
});

describe('text on a label', () => {
  /** Where a label's ink goes, counting ascent and descent. */
  function extent(result: ReturnType<typeof sheets>) {
    const { texts } = result.pages[0]!;
    return {
      right: Math.max(...texts.map((line) => line.x + line.width)),
      top: Math.max(...texts.map((line) => line.y + line.size)),
      bottom: Math.min(...texts.map((line) => line.y - line.size * 0.25)),
    };
  }

  it('shrinks just enough to end 0.0625 in from the right edge', () => {
    const result = sheets([recipient('a', 'W'.repeat(40))]);
    expect(result.pages[0]!.texts[0]!.size).toBeCloseTo(9);
    expect(extent(result).right).toBeCloseTo(198);
    expect(result.warnings).toEqual([]);
  });

  it('shrinks large text so that it stays clear of the labels above and below', () => {
    const result = sheets([{ id: 'a', name: 'Al', address: '', address2: '', city: '', state: '', zip: '' }], {
      style: { ...style, size: 36 },
    });
    expect(extent(result).top).toBeCloseTo(751.5);
    const tall = sheets([{ ...recipient('a'), address2: 'Apt 4' }], { style: { ...style, size: 36 } });
    expect(extent(tall).bottom).toBeCloseTo(688.5);
    expect(extent(tall).top).toBeLessThan(751.5);
  });

  it('is cut off at the edge of its label when it doesn’t fit at 8pt, with a warning', () => {
    const name = 'W'.repeat(60);
    const { pages, warnings } = sheets([recipient('a', name), recipient('b')]);
    expect(pages[0]!.texts[0]).toMatchObject({ size: 8, clip: { x: 13.5, y: 684, width: 189, height: 72 } });
    expect(pages[0]!.texts[3]).toMatchObject({ x: 216, size: 10 });
    expect(warnings.filter(({ type }) => type === 'does-not-fit')).toEqual([
      { type: 'does-not-fit', recipientId: 'a', name },
    ]);
  });
});

describe('a sheet of the return address', () => {
  const returnAddress = ' Imogen  Pretend\n\n3 Fictional Row\r\nMockton, VT 00987 ';
  const options = { labelContent: 'returnAddress', returnAddress } as const;

  it('fills one sheet from the start label on, whoever is on the mailing list', () => {
    const { pages } = sheets(people(40), { ...options, startLabel: 29 });
    expect(pages).toHaveLength(1);
    expect(pages[0]!.recipientIds).toEqual([]);
    expect(pages[0]!.texts.map(({ text, x, y }) => [text, x, y])).toEqual([
      ['Imogen Pretend', 216, 90],
      ['3 Fictional Row', 216, 76],
      ['Mockton, VT 00987', 216, 62],
      ['Imogen Pretend', 414, 90],
      ['3 Fictional Row', 414, 76],
      ['Mockton, VT 00987', 414, 62],
    ]);
    expect(sheets([], options).pages[0]!.texts).toHaveLength(90);
  });

  it('has nothing to print without a return address', () => {
    expect(sheets(people(2), { ...options, returnAddress: ' \n ' }).pages).toEqual([]);
  });

  it('warns once when the address doesn’t fit', () => {
    const { warnings } = sheets([], { ...options, returnAddress: 'W'.repeat(60) });
    expect(warnings).toEqual([{ type: 'return-address-does-not-fit', name: 'W'.repeat(60) }]);
  });
});
