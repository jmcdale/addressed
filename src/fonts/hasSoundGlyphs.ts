import type { FontTables } from './readFontTables';

/** Far more than any real letter is built from. */
const maxParts = 1000;

// From the OpenType specification of the glyf table.
const WORDS = 0x1;
const SCALE = 0x8;
const MORE = 0x20;
const TWO_SCALES = 0x40;
const TWO_BY_TWO = 0x80;

/**
 * Whether each letter that is built from other ones, such as é, can be taken apart. In a damaged
 * file these can refer to each other without end, and opening one would freeze the app.
 */
export function hasSoundGlyphs(tables: FontTables): boolean {
  const glyphs = tables.get('glyf');
  if (!glyphs) return true;
  try {
    const longOffsets = tables.get('head')!.getInt16(50) !== 0;
    const count = tables.get('maxp')!.getUint16(4);
    const loca = tables.get('loca')!;
    const offset = (id: number) => (longOffsets ? loca.getUint32(id * 4) : loca.getUint16(id * 2) * 2);

    /** How many parts each glyph comes down to. While one is being counted, it is Infinity. */
    const counted = new Map<number, number>();
    const countParts = (id: number): number => {
      const known = counted.get(id);
      if (known !== undefined) return known;
      counted.set(id, Infinity);
      let parts = 1;
      if (offset(id + 1) > offset(id) && glyphs.getInt16(offset(id)) < 0) {
        for (const part of partsOf(glyphs, offset(id))) {
          if (part >= count || (parts += countParts(part)) > maxParts) return Infinity;
        }
      }
      counted.set(id, parts);
      return parts;
    };
    for (let id = 0; id < count; id++) if (countParts(id) > maxParts) return false;
    return true;
  } catch {
    // Something lies outside its table, or is nested too deeply to follow.
    return false;
  }
}

function* partsOf(glyphs: DataView, start: number): Generator<number> {
  let at = start + 10;
  let flags = MORE;
  while (flags & MORE) {
    flags = glyphs.getUint16(at);
    yield glyphs.getUint16(at + 2);
    at += 4 + (flags & WORDS ? 4 : 2);
    if (flags & SCALE) at += 2;
    else if (flags & TWO_SCALES) at += 4;
    else if (flags & TWO_BY_TWO) at += 8;
  }
}
