import { create, type Font } from '@cantoo/fontkit';
import type fontkit from '@pdf-lib/fontkit';
import type { Glyph, SubsetStream } from '@pdf-lib/fontkit';

type Fontkit = typeof fontkit;
type UsualFont = ReturnType<Fontkit['create']>;

/** Opens OTF fonts with PostScript (CFF) outlines, in the form that pdf-lib expects. */
export const postScriptFontkit: Pick<Fontkit, 'create'> = {
  create(bytes) {
    const font = create(bytes) as Font;
    const createSubset = font.createSubset.bind(font);
    return Object.assign(font, {
      createSubset() {
        const subset = createSubset();
        return {
          // How pdf-lib knows which kind of font it is.
          cff: true,
          includeGlyph: (glyph: number | Glyph) =>
            subset.includeGlyph(typeof glyph === 'number' ? glyph : glyph.id),
          encodeStream() {
            const stream: SubsetStream = {
              // pdf-lib listens for the data first, then for the end.
              on(event, callback) {
                if (event !== 'data' && event !== 'end') return stream;
                callback(event === 'data' ? subset.encode() : new Uint8Array());
                return stream;
              },
            };
            return stream;
          },
        };
      },
    }) as unknown as UsualFont;
  },
};
