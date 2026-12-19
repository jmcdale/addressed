import {
  clip as clipToPath,
  endPath,
  PDFDocument,
  popGraphicsState,
  PrintScaling,
  pushGraphicsState,
  rectangle,
  rgb,
} from 'pdf-lib';
import type { LayoutResult } from '../core/layout';
import { fontkitFor } from '../fonts/fontkitFor';
import { plainText, type AddressFont } from '../fonts/openFont';

/** Draws a layout result as a PDF, exactly as given. */
export async function writePdf(result: LayoutResult, font: AddressFont): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(await fontkitFor(font.bytes));
  // Ask print dialogs that support it to start at actual size.
  pdf.catalog.getOrCreateViewerPreferences().setPrintScaling(PrintScaling.None);

  const embedded = await pdf.embedFont(font.bytes, { subset: true, features: plainText() });
  for (const { width, height, texts } of result.pages) {
    const page = pdf.addPage([width, height]);
    for (const { text, x, y, size, color, clip, runs = [{ text, x: 0 }], boxes = [] } of texts) {
      if (clip) {
        const area = rectangle(clip.x, clip.y, clip.width, clip.height);
        page.pushOperators(pushGraphicsState(), area, clipToPath(), endPath());
      }
      for (const run of runs) {
        page.drawText(run.text, { x: x + run.x, y, size, font: embedded, color: toRgb(color) });
      }
      for (const { lineWidth, ...box } of boxes) {
        page.drawRectangle({
          ...box,
          x: x + box.x,
          y: y + box.y,
          borderColor: toRgb(color),
          borderWidth: lineWidth,
        });
      }
      if (clip) page.pushOperators(popGraphicsState());
    }
  }
  return pdf.save();
}

function toRgb(hex: string) {
  const channel = (start: number) => parseInt(hex.slice(start, start + 2), 16) / 255;
  return rgb(channel(1), channel(3), channel(5));
}
