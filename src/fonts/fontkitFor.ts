import fontkit from '@pdf-lib/fontkit';
import { readFontTables } from './readFontTables';

/**
 * The library that opens this font file. `@pdf-lib/fontkit` is only right for TrueType outlines,
 * which every bundled font has. In fonts with PostScript outlines (CFF, as in most `.otf` files) it
 * can read the wrong shape for a letter, and what it puts in a PDF is invalid. `@cantoo/fontkit`
 * gets those right, and is only downloaded for them.
 */
export async function fontkitFor(bytes: Uint8Array): Promise<Pick<typeof fontkit, 'create'>> {
  if (!readFontTables(bytes)?.has('CFF ')) return fontkit;
  return (await import('./postScriptFontkit')).postScriptFontkit;
}
