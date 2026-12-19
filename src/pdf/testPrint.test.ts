import { readFile, writeFile } from 'node:fs/promises';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { expect, it } from 'vitest';
import { a7, avery5160, type Format } from '../core/formats';
import { layout, type LayoutInput } from '../core/layout';
import { defaultStyles } from '../core/style';
import { openFont } from '../fonts/openFont';
import { sampleRecipients } from '../mailing-list/sampleRecipients';
import { writePdf } from './writePdf';

const address = ['The Example Family', '12 Sample Street', 'Testville, OR 00123'];
const sender = ['Imogen Pretend', '3 Fictional Row', 'Mockton, VT 00987'];
const marks = ['This is a test print', 'Top edge', 'Bottom edge', 'Left edge', 'Right edge'];
const people = { recipients: sampleRecipients };
const senders = { recipients: sampleRecipients, labelContent: 'returnAddress' } as const;

it.each<[string, Format, string, Pick<LayoutInput, 'recipients' | 'labelContent'>, string[], number[]]>([
  ['envelope', a7, 'poppins/Poppins', people, [...address, ...sender], [522, 378]],
  ['label', avery5160, 'arimo/Arimo', people, address, [612, 792]],
  ['return-address-label', avery5160, 'arimo/Arimo', senders, sender, [612, 792]],
])('the PDF of a test print (%s) is one page with one address and the marks', async (name, format, file, content, printed, size) => {
  const font = await openFont(await readFile(`src/fonts/${file}-Regular.ttf`));
  const input: LayoutInput = {
    ...content,
    format,
    style: defaultStyles[format.kind],
    font,
    returnAddress: sender.join('\n'),
    startLabel: 14,
    nudge: { right: 0.125, up: -0.05 },
  };
  const bytes = await writePdf(layout({ ...input, testPrint: true }), font);
  // Set PDF_OUT_DIR to keep the files, so they can be rendered and looked at.
  if (process.env.PDF_OUT_DIR) await writeFile(`${process.env.PDF_OUT_DIR}/test-${name}.pdf`, bytes);

  const pdf = await getDocument({ data: bytes }).promise;
  expect(pdf.numPages).toBe(1);
  const page = await pdf.getPage(1);
  expect(page.view).toEqual([0, 0, ...size]);
  const { items } = await page.getTextContent();
  const texts = items.flatMap((item) => ('str' in item && item.str.trim() ? [item] : []));
  expect(texts.map(({ str }) => str)).toEqual([...printed, ...marks]);

  // Exactly where the real PDF puts the same address.
  const real = layout(input).pages[0]!.texts;
  for (const index of printed.keys()) {
    expect(texts[index]!.str).toBe(real[index]!.text);
    expect(texts[index]!.transform[4]).toBeCloseTo(real[index]!.x, 2);
    expect(texts[index]!.transform[5]).toBeCloseTo(real[index]!.y, 2);
  }
});
