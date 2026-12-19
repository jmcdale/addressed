import { describe, expect, it } from 'vitest';
import { a7 } from './formats';
import { layout, type FontMetrics, type LayoutInput } from './layout';
import type { Recipient } from './recipient';

/** Every character is half as wide as the text is tall, so widths are easy to work out by hand. */
const font: FontMetrics = { widthOfText: (text, size) => text.length * size * 0.5 };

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
  return { recipients, format: a7, style: { size: 14 }, font };
}

describe('layout of an A7 envelope', () => {
  it('makes the page 7.25 x 5.25 in', () => {
    const [page] = layout(input([recipient('a')])).pages;
    expect(page).toMatchObject({ width: 522, height: 378 });
  });

  it('starts 14pt text at x 2.25 in, y 2.75 in from the bottom left, with 18.5pt leading', () => {
    const [page] = layout(input([recipient('a')])).pages;
    expect(page?.texts).toEqual([
      { text: 'The Example Family', x: 162, y: 198, size: 14, width: 126 },
      { text: '12 Sample Street', x: 162, y: 179.5, size: 14, width: 112 },
      { text: 'Testville, OR 00123', x: 162, y: 161, size: 14, width: 133 },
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
