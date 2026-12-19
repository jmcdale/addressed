import { readFile, writeFile } from 'node:fs/promises';
import { PDFDict, PDFDocument, PDFName } from 'pdf-lib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { describe, expect, it } from 'vitest';
import { a7 } from '../core/formats';
import { layout } from '../core/layout';
import { openFont } from '../fonts/openFont';
import { sampleRecipients } from '../mailing-list/sampleRecipients';
import { writePdf } from './writePdf';

async function samplePdf() {
  const font = openFont(await readFile('src/fonts/poppins/Poppins-Regular.ttf'));
  const result = layout({ recipients: sampleRecipients, format: a7, style: { size: 14 }, font });
  const bytes = await writePdf(result, font);
  // Set PDF_OUT to keep the file, so it can be rendered and looked at.
  if (process.env.PDF_OUT) await writeFile(process.env.PDF_OUT, bytes);
  return { result, bytes };
}

describe('PDF of the sample mailing list', () => {
  it('has one 7.25 x 5.25 in page per recipient', async () => {
    const { bytes } = await samplePdf();
    const sizes = (await PDFDocument.load(bytes)).getPages().map((page) => page.getSize());
    expect(sizes).toEqual(Array(8).fill({ width: 522, height: 378 }));
  });

  it('embeds Poppins in the file', async () => {
    const { bytes } = await samplePdf();
    const { context } = await PDFDocument.load(bytes);
    const embedded = context
      .enumerateIndirectObjects()
      .map(([, object]) => object)
      .filter((object) => object instanceof PDFDict)
      .filter((dict) => dict.has(PDFName.of('FontFile2')))
      .map((dict) => dict.get(PDFName.of('FontName'))?.toString());
    expect(embedded).toEqual([expect.stringContaining('Poppins-Regular')]);
  });

  it('contains every line of text, at the position and width the layout gave it', async () => {
    const { result, bytes } = await samplePdf();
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
  });
});
