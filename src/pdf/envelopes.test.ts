import { readFile, writeFile } from 'node:fs/promises';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { expect, it } from 'vitest';
import { a2, a6, a7, customEnvelope, no10 } from '../core/formats';
import { layout } from '../core/layout';
import { defaultStyles } from '../core/style';
import { openFont } from '../fonts/openFont';
import { sampleRecipients } from '../mailing-list/sampleRecipients';
import { writePdf } from './writePdf';

it.each([
  [a7, 522, 378],
  [a6, 468, 342],
  [a2, 414, 315],
  [no10, 684, 297],
  [customEnvelope(8.25, 6), 594, 432],
])('the PDF for $name has pages of its size, with the return address', async (format, width, height) => {
  const font = await openFont(await readFile('src/fonts/poppins/Poppins-Regular.ttf'));
  const returnAddress = 'Imogen Pretend\n3 Fictional Row\nMockton, VT 00987';
  const style = defaultStyles.envelope;
  const recipients = sampleRecipients.slice(0, 2);
  const result = layout({ recipients, format, style, font, returnAddress });
  const bytes = await writePdf(result, font);
  // Set PDF_OUT_DIR to keep the files, so they can be rendered and looked at.
  if (process.env.PDF_OUT_DIR) await writeFile(`${process.env.PDF_OUT_DIR}/${format.id}.pdf`, bytes);

  const pdf = await getDocument({ data: bytes }).promise;
  expect(pdf.numPages).toBe(2);
  for (const number of [1, 2]) {
    const page = await pdf.getPage(number);
    expect(page.view).toEqual([0, 0, width, height]);
    const { items } = await page.getTextContent();
    const printed = items.flatMap((item) => ('str' in item && item.str.trim() ? [item] : []));
    const sender = printed.slice(-3);
    expect(sender.map((item) => item.str).join('\n')).toBe(returnAddress);
    expect(sender[0]?.transform.slice(4)).toEqual([27, height - 36]);
    expect(sender[0]!.height).toBeLessThan(printed[0]!.height);
  }
});
