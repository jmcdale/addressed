import type { FontMetrics, PositionedText } from './layout';
import { drawnWidth, placeLine } from './missingCharacters';
import { MIN_SIZE, type Style } from './style';

/** Where a block of text goes and the room it has, in points from the bottom left of the page. */
export interface TextArea {
  left: number;
  right: number;
  /** Text reaches no higher than this, if given. */
  top?: number;
  /** The baseline of the first line, at any size. */
  firstBaseline: number;
  bottom: number;
  /** Distance between baselines, as a multiple of the text size. */
  leading: number;
}

/** Positions lines in an area, shrinking them together just enough to fit, but never below 8pt. */
export function setLines(
  lines: string[],
  area: TextArea,
  style: Style,
  font: FontMetrics,
): { texts: PositionedText[]; fits: boolean } {
  const widest = Math.max(0, ...lines.map((line) => drawnWidth(line, style.size, font)));
  const depth = Math.max(0, lines.length - 1) * area.leading * style.size + font.descent(style.size);
  const headroom = area.top === undefined ? Infinity : area.top - area.firstBaseline;
  // Widths and heights are proportional to the size.
  const fittingSize =
    style.size *
    Math.min(
      1,
      (area.right - area.left) / widest,
      (area.firstBaseline - area.bottom) / depth,
      headroom / font.ascent(style.size),
    );
  const size = Math.max(fittingSize, MIN_SIZE);

  const texts = lines.map((text, line) => {
    const width = drawnWidth(text, size, font);
    const x = style.align === 'center' ? (area.left + area.right - width) / 2 : area.left;
    const y = area.firstBaseline - line * area.leading * size;
    return placeLine({ text, x, y, size, width, color: style.color }, font);
  });
  return { texts, fits: fittingSize >= MIN_SIZE };
}
