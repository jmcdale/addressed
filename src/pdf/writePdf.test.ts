import { readFile, writeFile } from 'node:fs/promises';
import { decodePDFRawStream, PDFDict, PDFDocument, PDFName, PDFRawStream } from 'pdf-lib';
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
  const font = await openFont(await readFile(file.startsWith('test-fonts/') ? file : `src/fonts/${file}`));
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
    .filter((dict) => dict.has(PDFName.of('FontFile2')) || dict.has(PDFName.of('FontFile3')))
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

/** The smallest box around an outline's points: left, bottom, right, top. */
function extent(points: number[]): number[] {
  const xs = points.filter((_, index) => index % 2 === 0);
  const ys = points.filter((_, index) => index % 2 === 1);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

/** How many numbers follow each of pdf.js's path commands: move, line, cubic, quadratic, close. */
const argumentCounts = [2, 2, 6, 4, 0];

/** The extent of each different character on the first page, in any order, for text of size 1. */
async function printedExtents(bytes: Uint8Array): Promise<number[][]> {
  // With this, pdf.js reads the outlines itself instead of leaving it to the browser.
  const pdf = await getDocument({ data: bytes.slice(), disableFontFace: true }).promise;
  const page = await pdf.getPage(1);
  await page.getOperatorList();
  const extents: number[][] = [];
  for (const [id, object] of page.commonObjs as Iterable<[string, { path: ArrayLike<number> }]>) {
    if (!id.includes('_path_')) continue;
    const path = Array.from(object.path);
    const points: number[] = [];
    while (path.length > 0) points.push(...path.splice(0, argumentCounts[path.shift()!]));
    extents.push(extent(points));
  }
  return extents;
}

describe('PDF set in an .otf font with PostScript outlines', () => {
  const playfair = 'test-fonts/playfair-display/PlayfairDisplay-Regular.otf';
  // Its letters, digits and Japanese characters are kept in separate parts of the file.
  const mixedScripts = 'test-fonts/noto-sans-jp/MixedScripts.otf';

  it('embeds the font, with a header that every PDF program accepts', async () => {
    const { bytes } = await createPdf(playfair, tricky);
    expect(await embeddedFonts(bytes)).toEqual([expect.stringContaining('PlayfairDisplay-Regular')]);
    const { context } = await PDFDocument.load(bytes);
    const files = context
      .enumerateIndirectObjects()
      .map(([, object]) => object)
      .filter((object) => object instanceof PDFRawStream)
      .filter(({ dict }) => dict.get(PDFName.of('Subtype')) === PDFName.of('CIDFontType0C'));
    expect(files).toHaveLength(1);
    // From the CFF specification: version 1.0, a header of 4 bytes, and offsets of 1 to 4 bytes.
    const [major, minor, headerSize, offsetSize] = decodePDFRawStream(files[0]!).decode();
    expect([major, minor, headerSize]).toEqual([1, 0, 4]);
    expect([1, 2, 3, 4]).toContain(offsetSize);
  });

  it.each(['left', 'center'] as const)('prints the text as laid out, aligned %s', async (align) => {
    const { result, bytes } = await createPdf(playfair, tricky, { size: 20, align });
    await expectTextAsLaidOut(bytes, result);
  });

  it('prints every character of a font for several scripts in full', async () => {
    const line = '漢AあBか①字CいD亜②Eう國FえGお③H齋I々J〆龍Kア';
    const { bytes } = await createPdf(mixedScripts, [{ id: 'a', lines: [line] }]);
    const font = await openFont(await readFile(mixedScripts));
    const printed = await printedExtents(bytes);
    expect(printed).toHaveLength([...line].length);
    for (const character of line) {
      const numbers = font.outline(character, 1).match(/-?[\d.]+/g) ?? [];
      const previewed = extent(numbers.map(Number));
      const match = printed.findIndex((sides) =>
        sides.every((side, index) => Math.abs(side - previewed[index]!) < 0.002),
      );
      expect(match, `${character} is printed as it is previewed`).not.toBe(-1);
      printed.splice(match, 1);
    }
  });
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
    const font = await openFont(await readFile(`src/fonts/${file}`));
    // Each box takes up 0.7 of the size.
    expect(printed[1]!.transform[4]).toBeCloseTo(line.x + font.widthOfText('Ana ', 14) + 1.4 * 14, 2);
    expect(printed[1]!.transform[5]).toBeCloseTo(line.y, 2);

    const { fnArray } = await page.getOperatorList();
    expect(fnArray.filter((operator) => operator === OPS.constructPath)).toHaveLength(3);
  },
);
