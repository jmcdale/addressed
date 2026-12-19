import { readFile, writeFile } from 'node:fs/promises';
import { PDFDict, PDFDocument, PDFName } from 'pdf-lib';
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { describe, expect, it } from 'vitest';
import { a7 } from '../core/formats';
import { layout, type LayoutResult } from '../core/layout';
import type { Recipient } from '../core/recipient';
import type { Style } from '../core/style';
import { openFont } from '../fonts/openFont';
import { sampleRecipients } from '../mailing-list/sampleRecipients';
import { writePdf } from './writePdf';

const style: Style = { font: 'poppins', size: 14, align: 'left', color: '#000000' };

async function createPdf(file: string, recipients: Recipient[], changes: Partial<Style> = {}) {
  const font = openFont(await readFile(`src/fonts/${file}`));
  const result = layout({ recipients, format: a7, style: { ...style, ...changes }, font });
  return { result, bytes: await writePdf(result, font) };
}

async function samplePdf() {
  const pdf = await createPdf('poppins/Poppins-Regular.ttf', sampleRecipients);
  // Set PDF_OUT to keep the file, so it can be rendered and looked at.
  if (process.env.PDF_OUT) await writeFile(process.env.PDF_OUT, pdf.bytes);
  return pdf;
}

async function embeddedFonts(bytes: Uint8Array) {
  const { context } = await PDFDocument.load(bytes);
  return context
    .enumerateIndirectObjects()
    .map(([, object]) => object)
    .filter((object) => object instanceof PDFDict)
    .filter((dict) => dict.has(PDFName.of('FontFile2')))
    .map((dict) => dict.get(PDFName.of('FontName'))?.toString());
}

/** Checks that the PDF has every line of text, at the position and width the layout gave it. */
async function expectTextAsLaidOut(bytes: Uint8Array, result: LayoutResult) {
  const pdf = await getDocument({ data: bytes.slice() }).promise;
  for (const [index, page] of result.pages.entries()) {
    const { items } = await (await pdf.getPage(index + 1)).getTextContent();
    const printed = items.flatMap((item) => ('str' in item && item.str.trim() ? [item] : []));

    expect(printed.map((item) => item.str)).toEqual(page.texts.map((line) => line.text));
    for (const [line, expected] of page.texts.entries()) {
      const item = printed[line]!;
      expect(item.transform[4]).toBeCloseTo(expected.x, 2);
      expect(item.transform[5]).toBeCloseTo(expected.y, 2);
      expect(item.height).toBeCloseTo(expected.size, 2);
      expect(Math.abs(item.width - expected.width)).toBeLessThan(0.1);
    }
  }
}

describe('PDF of the sample mailing list', () => {
  it('has one 7.25 x 5.25 in page per recipient', async () => {
    const { bytes } = await samplePdf();
    const sizes = (await PDFDocument.load(bytes)).getPages().map((page) => page.getSize());
    expect(sizes).toEqual(Array(8).fill({ width: 522, height: 378 }));
  });

  it('embeds Poppins in the file', async () => {
    const { bytes } = await samplePdf();
    expect(await embeddedFonts(bytes)).toEqual([expect.stringContaining('Poppins-Regular')]);
  });

  it('contains every line of text, at the position and width the layout gave it', async () => {
    const { result, bytes } = await samplePdf();
    await expectTextAsLaidOut(bytes, result);
  });
});

/** Names with letters that fonts may join or swap for alternates. */
const tricky: Recipient[] = [
  ['The Waffle Office', '12 Difficult Fjord Street', 'Affluent Offing'],
  ['Offiah & Ottoline Thistle', '1100 Moonnook Buzz Llane', 'Ğülåse Fictícia'],
].map(([name = '', address = '', city = ''], index) => ({
  id: `tricky-${index}`,
  name,
  address,
  address2: 'Apt 1/2, 2nd ffi ffl fi',
  city,
  state: 'CA',
  zip: '00011',
}));

describe.each([
  ['Poppins', 'poppins/Poppins-Regular.ttf'],
  ['Montserrat', 'montserrat/Montserrat-Regular.ttf'],
  ['Arimo', 'arimo/Arimo-Regular.ttf'],
  ['EB Garamond', 'eb-garamond/EBGaramond-Regular.ttf'],
  ['Playfair Display', 'playfair-display/PlayfairDisplay-Regular.ttf'],
  ['Great Vibes', 'great-vibes/GreatVibes-Regular.ttf'],
  ['Dancing Script', 'dancing-script/DancingScript-Regular.ttf'],
  ['Caveat', 'caveat/Caveat-Regular.ttf'],
])('PDF set in %s', (_, file) => {
  it('embeds the font', async () => {
    const { bytes } = await createPdf(file, tricky);
    const name = file.slice(file.indexOf('/') + 1, -'.ttf'.length);
    expect(await embeddedFonts(bytes)).toEqual([expect.stringContaining(name)]);
  });

  it.each(['left', 'center'] as const)(
    'prints letters that fonts often join as laid out, when aligned %s',
    async (align) => {
      const { result, bytes } = await createPdf(file, tricky, { size: 20, align });
      await expectTextAsLaidOut(bytes, result);
    },
  );
});

it('prints in the ink color', async () => {
  const { bytes } = await createPdf('poppins/Poppins-Regular.ttf', sampleRecipients.slice(0, 1), {
    color: '#1f3b6d',
  });
  const page = await (await getDocument({ data: bytes.slice() }).promise).getPage(1);
  const { fnArray, argsArray } = await page.getOperatorList();
  const colors = argsArray.filter((_, index) => fnArray[index] === OPS.setFillRGBColor);
  expect(colors).toEqual([['#1f3b6d'], ['#1f3b6d'], ['#1f3b6d']]);
});

it.each(['poppins/Poppins-Regular.ttf', 'caveat/Caveat-Regular.ttf'])(
  'prints a box for each character that isn’t in the font, with the text around it in place: %s',
  async (file) => {
    const lines = ['Ana 李😀Madeup 明', '12 Sample Street', 'Testville, OR 00123'];
    const { result, bytes } = await createPdf(file, [{ id: 'a', lines }]);
    const line = result.pages[0]!.texts[0]!;
    const page = await (await getDocument({ data: bytes.slice() }).promise).getPage(1);
    const { items } = await page.getTextContent();
    const printed = items.flatMap((item) => ('str' in item && item.str.trim() ? [item] : []));
    expect(printed[0]!.str.trim()).toBe('Ana');
    expect(printed[0]!.transform[4]).toBeCloseTo(line.x, 2);
    expect(printed[1]!.str.trim()).toBe('Madeup');
    const font = openFont(await readFile(`src/fonts/${file}`));
    // Each box takes up 0.7 of the size.
    expect(printed[1]!.transform[4]).toBeCloseTo(line.x + font.widthOfText('Ana ', 14) + 1.4 * 14, 2);
    expect(printed[1]!.transform[5]).toBeCloseTo(line.y, 2);

    const { fnArray } = await page.getOperatorList();
    expect(fnArray.filter((operator) => operator === OPS.constructPath)).toHaveLength(3);
  },
);
