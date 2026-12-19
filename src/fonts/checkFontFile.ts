import { hasSoundGlyphs } from './hasSoundGlyphs';
import { openFont, type AddressFont } from './openFont';
import { readFontTables, type FontTables } from './readFontTables';

export const maxMegabytes = 25;

/** Its message is for the user to read. */
export class UnusableFont extends Error {}

/** Opens a font file the user chose, after making sure that it can be previewed and printed. */
export async function checkFontFile(file: File): Promise<AddressFont> {
  const name = `“${file.name}”`;
  if (file.size > maxMegabytes * 1024 * 1024) {
    throw new UnusableFont(`${name} is larger than ${maxMegabytes} MB, which is too big to use here.`);
  }
  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await file.arrayBuffer());
  } catch {
    throw new UnusableFont(`${name} couldn’t be opened. Try choosing it again.`);
  }
  checkKind(bytes, name);
  const damaged = `${name} is damaged or incomplete. Get a new copy of it, or choose another font.`;
  const tables = readFontTables(bytes);
  const needed = ['cmap', 'head', 'hhea', 'hmtx', 'maxp'];
  if (!tables || needed.some((tag) => !tables.has(tag)) || !hasSoundGlyphs(tables)) {
    throw new UnusableFont(damaged);
  }
  if (tables.has('fvar')) {
    throw new UnusableFont(
      `${name} is a variable font, with many styles in one file. Choose a file with a single style, often found in a folder called “static”.`,
    );
  }
  checkLicense(tables, name);

  const { writePdf } = await import('../pdf/writePdf').catch(() => {
    throw new UnusableFont(`${name} couldn’t be checked. Check your connection, then try again.`);
  });
  let characters: string[];
  try {
    const font = await openFont(bytes);
    characters = printableCharacters.filter((character) => font.supports(character));
    if (characters.some(isLetter)) {
      await writePdf(trialPage(characters.join(''), font), font);
      return font;
    }
  } catch {
    throw new UnusableFont(damaged);
  }
  throw new UnusableFont(`${name} has no letters from A to Z that can be printed. Choose another font.`);
}

/** Goes by what is in the file, since its name can say anything. */
function checkKind(bytes: Uint8Array, name: string) {
  const start = String.fromCharCode(...bytes.subarray(0, 4));
  if (start === '\0\x01\0\0' || start === 'true' || start === 'OTTO') return;
  if (start === 'ttcf') {
    throw new UnusableFont(
      `${name} is a collection of several fonts. Choose a .ttf or .otf file with just one.`,
    );
  }
  if (start === 'wOFF' || start === 'wOF2') {
    throw new UnusableFont(`${name} is a web font. Choose the .ttf or .otf version of it.`);
  }
  throw new UnusableFont(`${name} isn’t a font that can be used here. Choose a .ttf or .otf file.`);
}

/** Respects the setting in which a font says whether it may be put in documents. */
function checkLicense(tables: FontTables, name: string) {
  const os2 = tables.get('OS/2');
  if (!os2 || os2.byteLength < 10) return;
  // From the OpenType specification: fsType. If it gives several permissions, the widest counts.
  const embedding = os2.getUint16(8);
  const restricted = (embedding & 0xe) === 0x2;
  const onlyWhole = (embedding & 0x100) !== 0;
  const onlyBitmaps = (embedding & 0x200) !== 0;
  if (restricted || onlyWhole || onlyBitmaps) {
    throw new UnusableFont(
      `The license setting in ${name} doesn’t allow ${
        restricted ? 'it to be put in a PDF' : 'the way Addressed puts fonts in a PDF'
      }. Choose another font.`,
    );
  }
}

/** Space to tilde. */
const printableCharacters = Array.from({ length: 95 }, (_, index) => String.fromCharCode(32 + index));
const isLetter = (character: string) => /[a-z]/i.test(character);

/** A page with every character, because some damage only shows once a PDF is made. */
function trialPage(text: string, font: AddressFont) {
  const size = 12;
  const width = font.widthOfText(text, size);
  const line = { text, x: 0, y: size, size, width, color: '#000000' };
  return { pages: [{ width, height: 2 * size, recipientIds: [], texts: [line] }], warnings: [] };
}
