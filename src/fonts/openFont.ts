import fontkit from '@pdf-lib/fontkit';
import type { FontMetrics } from '../core/layout';

/**
 * One font file, used for measuring, previewing and embedding alike. The PDF library places each
 * glyph by its plain advance width, without kerning, so measuring and outlines do the same.
 */
export interface AddressFont extends FontMetrics {
  bytes: Uint8Array;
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

export function openFont(bytes: Uint8Array): AddressFont {
  const font = fontkit.create(bytes);

  return {
    bytes,
    widthOfText(text, size) {
      const units = font.layout(text).glyphs.reduce((sum, glyph) => sum + glyph.advanceWidth, 0);
      return (units * size) / font.unitsPerEm;
    },
    outline(text, size) {
      const scale = size / font.unitsPerEm;
      let pen = 0;
      let path = '';
      for (const glyph of font.layout(text).glyphs) {
        const { commands } = glyph.path as unknown as { commands: PathCommand[] };
        for (const { command, args } of commands) {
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
