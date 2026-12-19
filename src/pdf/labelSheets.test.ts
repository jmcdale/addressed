import { readFile, writeFile } from 'node:fs/promises';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { describe, expect, it } from 'vitest';
import { avery5160 } from '../core/formats';
import { layout, type LayoutInput } from '../core/layout';
import { addressLines, type Recipient } from '../core/recipient';
import { defaultStyles } from '../core/style';
import { openFont } from '../fonts/openFont';
import { sampleRecipients } from '../mailing-list/sampleRecipients';
import { writePdf } from './writePdf';

const recipients: Recipient[] = Array.from({ length: 35 }, (_, index) => ({
  ...sampleRecipients[index % sampleRecipients.length]!,
  id: `r${index}`,
}));

async function createPdf(name: string, changes: Partial<LayoutInput>) {
  const font = await openFont(await readFile('src/fonts/arimo/Arimo-Regular.ttf'));
  const style = defaultStyles.labelSheet;
  const result = layout({ recipients, format: avery5160, style, font, ...changes });
  const bytes = await writePdf(result, font);
  // Set PDF_OUT_DIR to keep the files, so they can be rendered and looked at.
  if (process.env.PDF_OUT_DIR) await writeFile(`${process.env.PDF_OUT_DIR}/${name}.pdf`, bytes);

  const pdf = await getDocument({ data: bytes }).promise;
  const pages = [];
  for (let number = 1; number <= pdf.numPages; number++) {
    const page = await pdf.getPage(number);
    const { items } = await page.getTextContent();
    const printed = items.flatMap((item) => ('str' in item && item.str.trim() ? [item] : []));
    pages.push({ view: page.view, printed });
  }
  return { result, pages };
}

describe('the PDF of label sheets', () => {
  it('continues on a second Letter sheet, with every line where it was laid out', async () => {
    const { result, pages } = await createPdf('labels', { startLabel: 5 });
    expect(pages.map(({ view }) => view)).toEqual(Array(2).fill([0, 0, 612, 792]));
    for (const [index, { printed }] of pages.entries()) {
      const { texts } = result.pages[index]!;
      expect(printed.map((item) => item.str)).toEqual(texts.map((line) => line.text));
      for (const [line, { x, y }] of texts.entries()) {
        expect(printed[line]!.transform[4]).toBeCloseTo(x, 2);
        expect(printed[line]!.transform[5]).toBeCloseTo(y, 2);
      }
    }
    // 26 recipients fit after the four blank labels.
    const [first, second] = pages;
    expect(first!.printed[0]!.transform.slice(4)).toEqual([216, 666]);
    expect(second!.printed[0]!.transform.slice(4)).toEqual([18, 738]);
    expect(second!.printed[0]!.str).toBe(addressLines(recipients[26]!)[0]);
  });

  it('fills one sheet with the return address', async () => {
    const returnAddress = 'Imogen Pretend\n3 Fictional Row\nMockton, VT 00987';
    const { pages } = await createPdf('return-address', { labelContent: 'returnAddress', returnAddress });
    expect(pages).toHaveLength(1);
    expect(pages[0]!.printed).toHaveLength(90);
  });

  it('keeps the whole of a name that is cut off at the edge of its label', async () => {
    const long = { ...recipients[0]!, id: 'long', name: 'The Extraordinarily Long-Winded Household '.repeat(2).trim() };
    const style = { ...defaultStyles.labelSheet, size: 16 };
    const { pages, result } = await createPdf('oversized', {
      recipients: [recipients[0]!, long, ...recipients.slice(1, 9)],
      style,
    });
    expect(pages[0]!.printed.map((item) => item.str)).toContain(long.name);
    expect(result.warnings.filter(({ type }) => type === 'does-not-fit')).toHaveLength(1);
  });
});
