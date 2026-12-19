import type { Glyph } from '@pdf-lib/fontkit';
import type { FontMetrics } from '../core/layout';
import { fontkitFor } from './fontkitFor';

/**
 * Turns off kerning, ligatures and alternates, so that every character is drawn as its own glyph
 * at its plain width. The PDF library can't kern, and anything measured, previewed and embedded
 * must match. Always pass a new object: fontkit changes the one it is given.
 */
export const plainText = () => ({
  kern: false,
  liga: false,
  clig: false,
  calt: false,
  rlig: false,
  rclt: false,
});

/** One font file, used for measuring, previewing and embedding alike. */
export interface AddressFont extends FontMetrics {
  bytes: Uint8Array;
  /** The font's own name, such as "Poppins Regular", if it has one. */
  fullName: string | undefined;
  /** SVG path data in points with y pointing up, starting from the left end of the baseline. */
  outline(text: string, size: number): string;
}

// fontkit's own types leave out the path commands.
interface PathCommand {
  command: 'moveTo' | 'lineTo' | 'quadraticCurveTo' | 'bezierCurveTo' | 'closePath';
  args: number[];
}

const SVG_COMMANDS: Record<PathCommand['command'], string> = {
  moveTo: 'M',
  lineTo: 'L',
  quadraticCurveTo: 'Q',
  bezierCurveTo: 'C',
  closePath: 'Z',
};

const commandsOf = (glyph: Glyph) => (glyph.path as unknown as { commands: PathCommand[] }).commands;

export async function openFont(bytes: Uint8Array): Promise<AddressFont> {
  const font = (await fontkitFor(bytes)).create(bytes);
  const glyphsOf = (text: string) => font.layout(text, plainText()).glyphs;
  // Measuring is slow, and every key press lays out the whole mailing list again.
  const measured = new Map<string, number>();
  const unitsWide = (text: string) => {
    let units = measured.get(text);
    if (units === undefined) {
      units = glyphsOf(text).reduce((sum, glyph) => sum + glyph.advanceWidth, 0);
      measured.set(text, units);
    }
    return units;
  };

  const supported = new Map<string, boolean>();

  function canDraw(character: string): boolean {
    try {
      // Glyph 0 stands for any missing character. Some fonts also list characters they left blank.
      const glyphs = glyphsOf(character);
      return (
        glyphs.every(({ id, advanceWidth }) => id !== 0 && Number.isFinite(advanceWidth)) &&
        (character.trim() === '' || glyphs.some((glyph) => commandsOf(glyph).length > 0))
      );
    } catch {
      // The font is damaged where it describes this character. The rest may still be fine.
      return false;
    }
  }

  return {
    bytes,
    fullName: font.fullName?.trim() || undefined,
    supports(character) {
      let result = supported.get(character);
      if (result === undefined) {
        result = canDraw(character);
        supported.set(character, result);
      }
      return result;
    },
    ascent: (size) => (font.ascent * size) / font.unitsPerEm,
    descent: (size) => (-font.descent * size) / font.unitsPerEm,
    widthOfText: (text, size) => (unitsWide(text) * size) / font.unitsPerEm,
    outline(text, size) {
      const scale = size / font.unitsPerEm;
      let pen = 0;
      let path = '';
      for (const glyph of glyphsOf(text)) {
        for (const { command, args } of commandsOf(glyph)) {
          // Arguments alternate between x and y.
          const points = args.map((value, i) => ((i % 2 ? value : value + pen) * scale).toFixed(3));
          path += SVG_COMMANDS[command] + points.join(' ');
        }
        pen += glyph.advanceWidth;
      }
      return path;
    },
  };
}
