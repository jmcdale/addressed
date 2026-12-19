import { saveFile } from '../app/saveFile';
import type { LayoutResult } from '../core/layout';
import type { AddressFont } from '../fonts/openFont';

/** Creates the PDF on this device and hands it to the browser as a download. */
export async function savePdf(layout: LayoutResult, font: AddressFont, fileName: string) {
  const { writePdf } = await import('../pdf/writePdf');
  const bytes = await writePdf(layout, font);
  saveFile(new Blob([bytes.slice()], { type: 'application/pdf' }), fileName);
}
