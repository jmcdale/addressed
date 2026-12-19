import type { LayoutResult } from '../core/layout';
import type { AddressFont } from '../fonts/openFont';

/** Creates the PDF on this device and hands it to the browser as a download. */
export async function savePdf(layout: LayoutResult, font: AddressFont, fileName: string) {
  const { writePdf } = await import('../pdf/writePdf');
  const bytes = await writePdf(layout, font);
  const url = URL.createObjectURL(new Blob([bytes.slice()], { type: 'application/pdf' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  // Give the browser time to start reading the file before letting go of it.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
