import type { FontMetrics, MissingCharacterBox, PositionedText, TextRun } from './layout';

// The room for a missing character, and the box in the middle of it, for text of size 1.
const WIDTH = 0.7;
const BOX = { x: 0.1, y: 0, width: 0.5, height: 0.68 };
const LINE_WIDTH = 0.05;

/** A line as it is drawn: a string is text, and undefined is a character the font doesn't have. */
interface DrawnLine {
  parts: (string | undefined)[];
  /** Once each, in order. */
  missing: string[];
}

const characters = new Intl.Segmenter('en', { granularity: 'grapheme' });
/** Splitting is slow, and every key press lays out the whole mailing list again. */
const drawnLines = new WeakMap<FontMetrics, Map<string, DrawnLine>>();

function drawLine(line: string, font: FontMetrics): DrawnLine {
  let known = drawnLines.get(font);
  if (!known) drawnLines.set(font, (known = new Map()));
  let drawn = known.get(line);
  if (!drawn) known.set(line, (drawn = splitLine(line, font)));
  return drawn;
}

function splitLine(line: string, font: FontMetrics): DrawnLine {
  const parts: DrawnLine['parts'] = [];
  const missing = new Set<string>();
  let text = '';
  for (const { segment } of characters.segment(line)) {
    if (font.supports(segment)) {
      text += segment;
      continue;
    }
    if (text) parts.push(text);
    text = '';
    parts.push(undefined);
    missing.add(segment);
  }
  if (text) parts.push(text);
  return { parts, missing: [...missing] };
}

/** Every character that the font doesn't have, once each. */
export function unsupportedCharacters(lines: string[], font: FontMetrics): string[] {
  return [...new Set(lines.flatMap((line) => drawLine(line, font).missing))];
}

/** The width of a line, counting a box for each missing character. */
export function drawnWidth(line: string, size: number, font: FontMetrics): number {
  return drawLine(line, font).parts.reduce(
    (sum, part) => sum + partWidth(part, size, font),
    0,
  );
}

function partWidth(part: string | undefined, size: number, font: FontMetrics): number {
  return part === undefined ? WIDTH * size : font.widthOfText(part, size);
}

/** Adds what to draw instead, if the font lacks any of the characters. */
export function placeLine(line: PositionedText, font: FontMetrics): PositionedText {
  const { parts, missing } = drawLine(line.text, font);
  if (missing.length === 0) return line;
  const { size } = line;
  const runs: TextRun[] = [];
  const boxes: MissingCharacterBox[] = [];
  let x = 0;
  for (const part of parts) {
    if (part !== undefined) runs.push({ text: part, x });
    else {
      boxes.push({
        x: x + BOX.x * size,
        y: BOX.y * size,
        width: BOX.width * size,
        height: BOX.height * size,
        lineWidth: LINE_WIDTH * size,
      });
    }
    x += partWidth(part, size, font);
  }
  return { ...line, runs, boxes };
}
