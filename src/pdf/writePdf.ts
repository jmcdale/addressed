import { PDFDocument, PrintScaling } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import type { LayoutResult } from '../core/layout';
import type { AddressFont } from '../fonts/openFont';

/** Draws a layout result as a PDF, exactly as given. */
export async function writePdf(result: LayoutResult, font: AddressFont): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  // Ask print dialogs that support it to start at actual size.
  pdf.catalog.getOrCreateViewerPreferences().setPrintScaling(PrintScaling.None);

  // Subsetting also records the widths of ligatures and alternates, which full embedding omits.
  const embedded = await pdf.embedFont(font.bytes, { subset: true });
  for (const { width, height, texts } of result.pages) {
    const page = pdf.addPage([width, height]);
    for (const { text, x, y, size } of texts) {
      page.drawText(text, { x, y, size, font: embedded });
    }
  }
  return pdf.save();
}
