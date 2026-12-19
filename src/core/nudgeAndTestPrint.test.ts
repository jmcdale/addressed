import { describe, expect, it } from 'vitest';
import { fakeFont } from './fakeFont';
import { a2, a7, avery5160, customEnvelope, customLimits, no10, type Format } from './formats';
import { layout, type Box, type LayoutInput } from './layout';
import { NUDGE_LIMIT } from './nudge';
import type { Recipient } from './recipient';
import type { Style } from './style';

const font = fakeFont;
const style: Style = { font: 'any', size: 14, align: 'left', color: '#000000' };
const family: Recipient = {
  id: 'a', name: 'The Example Family', address: '12 Sample Street', address2: '', city: 'Testville', state: 'OR', zip: '00123',
};
/** Shrinks to the edges of whatever it is printed on. */
const large: Recipient = { id: 'b', lines: Array.from({ length: 5 }, () => 'The Extraordinarily Long Household') };
const returnAddress = 'Imogen Pretend\n3 Fictional Row';

const base: LayoutInput = { recipients: [family], format: a7, style, font, returnAddress };

describe('the printer nudge', () => {
  it('moves the address and the return address right and up, in inches', () => {
    const [page] = layout({ ...base, nudge: { right: 0.125, up: 0.25 } }).pages;
    expect(page!.texts.map(({ x, y }) => [x, y])).toEqual([
      [171, 216],
      [171, 197.5],
      [171, 179],
      [36, 360],
      [36, 348.1071428571429],
    ].map(([x, y]) => [expect.closeTo(x!, 5), expect.closeTo(y!, 5)]));
  });

  it('moves them left and down when negative', () => {
    const [page] = layout({ ...base, nudge: { right: -0.125, up: -0.25 } }).pages;
    expect(page!.texts[0]).toMatchObject({ x: 153, y: 180 });
  });

  it('moves labels and the edges they are cut off at, but not the sheet they are on', () => {
    const input = { ...base, format: avery5160, style: { ...style, size: 10 }, startLabel: 2 };
    const [page] = layout({ ...input, nudge: { right: 0.125, up: -0.125 } }).pages;
    expect(page!.texts[0]).toMatchObject({
      x: 225,
      y: 729,
      clip: { x: 220.5, y: 675, width: 189, height: 72 },
    });
    expect(page!.labels).toEqual(layout(input).pages[0]!.labels);
  });

  it('never changes the size of the text or the warnings', () => {
    const input = { ...base, recipients: [family, large], format: a2, style: { ...style, size: 30 } };
    const still = layout(input);
    const nudged = layout({ ...input, nudge: { right: 0.25, up: -0.25 } });
    const sizes = (result: typeof still) => result.pages.map(({ texts }) => texts.map(({ size }) => size));
    expect(sizes(nudged)).toEqual(sizes(still));
    expect(nudged.warnings).toEqual(still.warnings);
  });

  it.each([a7, no10, avery5160])('at its limits keeps text that fits on the page: $name', (format) => {
    // Enough to fill a sheet, each shrinking until it just fits.
    const lines = Array(4).fill('The Extraordinarily Long Fa');
    const recipients = Array.from({ length: 30 }, (_, index) => ({ id: `r${index}`, lines }));
    for (const align of ['left', 'center'] as const) {
      for (const right of [-NUDGE_LIMIT, NUDGE_LIMIT]) {
        for (const up of [-NUDGE_LIMIT, NUDGE_LIMIT]) {
          const bigStyle = { ...style, align, size: 36 };
          const result = layout({ ...base, recipients, format, style: bigStyle, nudge: { right, up } });
          expect(result.warnings.filter(({ type }) => type === 'does-not-fit')).toEqual([]);
          for (const { width, height, texts } of result.pages) {
            for (const text of texts) {
              expect(text.x).toBeGreaterThanOrEqual(-0.001);
              expect(text.x + text.width).toBeLessThanOrEqual(width + 0.001);
              expect(text.y - text.size * 0.25).toBeGreaterThanOrEqual(-0.001);
              expect(text.y + text.size).toBeLessThanOrEqual(height + 0.001);
            }
          }
        }
      }
    }
  });
});

const notice = 'This is a test print';
const edges = ['Top edge', 'Right edge', 'Bottom edge', 'Left edge'];
const isMark = ({ text }: { text: string }) => text === notice || edges.includes(text);

describe('a test print', () => {
  const people = ['one', 'two', 'three', 'four'].map((id) => ({ ...family, id, name: `Family ${id}` }));

  it('is one page for the first recipient who will be printed, exactly where the real one goes', () => {
    const recipients = people.map((person) => ({ ...person, skipped: person.id === 'two' }));
    const input = { ...base, recipients, startId: 'two' };
    const { pages } = layout({ ...input, testPrint: true });
    expect(pages).toHaveLength(1);
    expect(pages[0]!.recipientIds).toEqual(['three']);
    expect(pages[0]!.texts.filter((text) => !isMark(text))).toEqual(layout(input).pages[0]!.texts);
  });

  it('prints only the first recipient on a label sheet, at the start label', () => {
    const input = { ...base, recipients: people, startId: 'three', format: avery5160, startLabel: 8 };
    const [page, ...others] = layout({ ...input, testPrint: true }).pages;
    expect(others).toEqual([]);
    expect(page!.labels!.flatMap(({ lines }, index) => (lines ? [[index + 1, lines[0]]] : []))).toEqual([
      [8, 'Family three'],
    ]);
    expect(page!.texts.filter((text) => !isMark(text))).toEqual(layout(input).pages[0]!.texts.slice(0, 3));
  });

  it('prints one return address at the start label, when that is what fills the sheet', () => {
    const input: LayoutInput = { ...base, format: avery5160, labelContent: 'returnAddress', startLabel: 8 };
    const { pages } = layout({ ...input, testPrint: true });
    expect(pages).toHaveLength(1);
    expect(pages[0]!.texts.filter((text) => !isMark(text))).toEqual(layout(input).pages[0]!.texts.slice(0, 2));
  });

  it('has nothing to print when everyone is skipped', () => {
    expect(layout({ ...base, recipients: [{ ...family, skipped: true }], testPrint: true }).pages).toEqual([]);
  });

  it('names each edge of the page beside it, as seen with the address upright', () => {
    const [page] = layout({ ...base, returnAddress: '', testPrint: true }).pages;
    const middleOf = (name: string) => {
      const { x, y, width } = page!.texts.find(({ text }) => text === name)!;
      return [x + width / 2, y];
    };
    expect(middleOf('Top edge')[0]).toBe(261);
    expect(middleOf('Top edge')[1]).toBeGreaterThan(378 - 40);
    expect(middleOf('Bottom edge')[0]).toBe(261);
    expect(middleOf('Bottom edge')[1]).toBeLessThan(40);
    expect(middleOf('Left edge')[0]).toBeLessThan(60);
    expect(middleOf('Left edge')[1]).toBeCloseTo(189, -1);
    expect(middleOf('Right edge')[0]).toBeGreaterThan(522 - 60);
    expect(middleOf('Right edge')[1]).toBeCloseTo(189, -1);
  });

  it('moves the notice and the edge names with everything else', () => {
    const still = layout({ ...base, testPrint: true }).pages[0]!.texts;
    const nudged = layout({ ...base, testPrint: true, nudge: { right: 0.25, up: 0.125 } }).pages[0]!.texts;
    expect(nudged.map(({ text, x, y }) => [text, x - 18, y - 9])).toEqual(
      still.map(({ text, x, y }) => [text, expect.closeTo(x, 5), expect.closeTo(y, 5)]),
    );
  });

  const smallest = customEnvelope(customLimits.width.min, customLimits.height.min);
  const longReturn = Array(5).fill('The Considerably Long Sender Name').join('\n');
  const addresses: string[][] = [
    ['Wren Invented', '1 Row', 'Mockton, VT 00987'],
    Array(4).fill('The Extraordinarily Long Household'),
    Array(7).fill('12 Sample Street'),
    Array(7).fill('The Extraordinarily Long Household'),
  ];

  it.each([a7, a2, no10, smallest, customEnvelope(13, 10)])(
    'never covers an address on an envelope: $name, $widthInches x $heightInches in',
    (format) => {
      for (const lines of addresses)
        for (const align of ['left', 'center'] as const)
          for (const size of [8, 14, 36])
            for (const sender of ['', returnAddress, longReturn])
              expectClear({ format, recipients: [{ id: 'a', lines }], style: { ...style, align, size }, returnAddress: sender });
    },
  );

  it.each([
    { count: 7, text: '12 Sample Street', size: 18, align: 'left', senderLines: 9 },
    { count: 7, text: '12 Sample Street', size: 30, align: 'center', senderLines: 9 },
    { count: 12, text: 'The Wonderfully Extended Household of Pretendsworth and Notreal', size: 14, align: 'center', senderLines: 0 },
  ] as const)('never covers an address on a small, crowded envelope: $count lines of $size pt', (crowded) => {
    const { count, text, size, align, senderLines } = crowded;
    expectClear({
      format: smallest,
      recipients: [{ id: 'a', lines: Array(count).fill(text) }],
      style: { ...style, align, size },
      returnAddress: Array(senderLines).fill('The Considerably Long Sender Name of Mockton').join('\n'),
    });
  });

  it('never covers the address at any start label', () => {
    for (let startLabel = 1; startLabel <= 30; startLabel++) {
      expectClear({ format: avery5160, recipients: [large], style: { ...style, align: 'center', size: 16 }, startLabel });
    }
  });

  it('keeps the notice and the edge names on the page at the limits of the nudge', () => {
    const roomy = [base, { ...base, format: no10 }, { ...base, format: smallest }, { ...base, format: avery5160 }];
    for (const input of roomy) {
      for (const right of [-NUDGE_LIMIT, NUDGE_LIMIT]) {
        for (const up of [-NUDGE_LIMIT, NUDGE_LIMIT]) {
          const [page] = layout({ ...input, testPrint: true, nudge: { right, up } }).pages;
          for (const box of page!.texts.filter(isMark).map(inkBox)) {
            expect(Math.min(box.x, box.y)).toBeGreaterThanOrEqual(0);
            expect(box.x + box.width).toBeLessThanOrEqual(page!.width);
            expect(box.y + box.height).toBeLessThanOrEqual(page!.height);
          }
        }
      }
    }
  });

  function expectClear(changes: Partial<LayoutInput> & { format: Format }) {
    const [page] = layout({ ...base, ...changes, testPrint: true }).pages;
    const { width, height, texts } = page!;
    const marks = texts.filter(isMark);
    expect(marks.map(({ text }) => text).sort()).toEqual([notice, ...edges].sort());
    const boxes = texts.map((text) => ({ text: text.text, isMark: isMark(text), box: inkBox(text) }));
    for (const mark of boxes.filter((box) => box.isMark)) {
      const { box } = mark;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y + box.height).toBeLessThanOrEqual(height);
      const covered = boxes.filter((other) => other !== mark && overlaps(box, other.box));
      expect(covered, `${mark.text} in ${JSON.stringify(changes)}`).toEqual([]);
    }
  }
});

function inkBox({ x, y, width, size, clip }: { x: number; y: number; width: number; size: number; clip?: Box }): Box {
  return clip ?? { x, y: y - size * 0.25, width, height: size * 1.25 };
}

function overlaps(a: Box, b: Box) {
  return (
    a.x < b.x + b.width - 0.001 &&
    b.x < a.x + a.width - 0.001 &&
    a.y < b.y + b.height - 0.001 &&
    b.y < a.y + a.height - 0.001
  );
}
