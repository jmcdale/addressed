import { describe, expect, it } from 'vitest';
import { a2, a6, a7, customEnvelope, no10, type EnvelopeFormat } from './formats';
import { layout, type FontMetrics } from './layout';
import type { Recipient } from './recipient';
import type { Style } from './style';

/** Every character is half as wide as the text is tall, so widths are easy to work out by hand. */
const font: FontMetrics = {
  widthOfText: (text, size) => text.length * size * 0.5,
  ascent: (size) => size,
  descent: (size) => size * 0.25,
};

const recipient: Recipient = {
  id: 'a',
  name: 'The Example Family',
  address: '12 Sample Street',
  address2: '',
  city: 'Testville',
  state: 'OR',
  zip: '00123',
};

function onlyPage(format: EnvelopeFormat, returnAddress?: string, size = 14) {
  const style: Style = { font: 'any', size, align: 'left', color: '#1f3b6d' };
  const { pages } = layout({ recipients: [recipient], format, style, font, returnAddress });
  return pages[0]!;
}

describe('the address block on each envelope', () => {
  const custom = customEnvelope(8, 6);
  it.each([
    [a7, 522, 378, 162, 198],
    [a6, 468, 342, 145.241, 179.143],
    [a2, 414, 315, 128.483, 165],
    [no10, 684, 297, 212.276, 155.571],
    [custom, 576, 432, 178.759, 226.286],
  ])('starts at the same proportions: $name', (format, width, height, x, y) => {
    const page = onlyPage(format);
    expect(page).toMatchObject({ width, height });
    expect(page.texts[0]?.x).toBeCloseTo(x, 3);
    expect(page.texts[0]?.y).toBeCloseTo(y, 3);
    expect(page.texts[1]?.y).toBeCloseTo(y - 18.5, 3);
  });
});

describe('the return address', () => {
  const sender = 'Imogen Pretend\n3 Fictional Row\nMockton, VT 00987';
  const returnTexts = (...args: Parameters<typeof onlyPage>) => onlyPage(...args).texts.slice(3);

  it('starts 0.375 in from the left, with its first baseline 0.5 in from the top', () => {
    const texts = returnTexts(a7, sender);
    expect(texts.map(({ text }) => text)).toEqual(sender.split('\n'));
    expect(texts[0]).toEqual({ text: 'Imogen Pretend', x: 27, y: 342, size: 9, width: 63, color: '#1f3b6d' });
    expect(texts[1]).toMatchObject({ x: 27, y: expect.closeTo(330.107, 3) });
    expect(returnTexts(no10, sender)[0]).toMatchObject({ x: 27, y: 261 });
  });

  it('leaves the recipient where they were', () => {
    expect(onlyPage(a7, sender).texts.slice(0, 3)).toEqual(onlyPage(a7).texts);
  });

  it.each([8, 10, 24])('is smaller than the recipient’s, at %d pt', (size) => {
    for (const line of returnTexts(a7, sender, size)) expect(line.size).toBeLessThan(size);
  });

  it('stays smaller than a recipient whose text was shrunk to fit', () => {
    const { pages } = layout({
      recipients: [{ ...recipient, name: 'W'.repeat(100) }],
      format: a7,
      style: { font: 'any', size: 14, align: 'left', color: '#000000' },
      font,
      returnAddress: sender,
    });
    expect(pages[0]!.texts[0]!.size).toBe(8);
    for (const line of pages[0]!.texts.slice(3)) expect(line.size).toBeLessThan(8);
  });

  it.each([undefined, '', ' \n\n  '])('prints nothing when it is empty: %j', (empty) => {
    expect(returnTexts(a7, empty)).toEqual([]);
  });

  it('leaves out blank lines and stray spaces', () => {
    const texts = returnTexts(a7, '  Imogen\tPretend \r\n\r\n3 Fictional Row\n');
    expect(texts.map(({ text }) => text)).toEqual(['Imogen Pretend', '3 Fictional Row']);
  });

  it('shrinks long lines to leave room for the stamp', () => {
    for (const line of returnTexts(a2, 'W'.repeat(120))) {
      expect(line.x + line.width).toBeLessThan(414 - 1.25 * 72);
    }
  });

  it('shrinks many lines to stay above the recipient', () => {
    const texts = returnTexts(no10, Array(20).fill('Line').join('\n'));
    expect(texts).toHaveLength(20);
    // The recipient's first line reaches up to about 155.6 + 14 pt.
    expect(texts.at(-1)!.y).toBeGreaterThan(169.6);
  });
});
