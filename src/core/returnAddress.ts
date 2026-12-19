import { cleanText } from './cleanText';
import type { Box, FontMetrics, LayoutInput, LayoutPage, LayoutResult, PositionedText } from './layout';
import { drawnWidth, placeLine, unsupportedCharacters } from './missingCharacters';
import type { LayoutWarning } from './warnings';

const LEFT = 27; // 0.375 in, inside the margin most printers can't reach.
const FIRST_BASELINE_FROM_TOP = 36; // 0.5 in
const LEADING = 18.5 / 14;
const LARGEST_SIZE = 9;
/** Still readable, and smaller than a recipient whose text was shrunk to 8pt. */
const SMALLEST_SIZE = 6;
const SIZE_BESIDE_RECIPIENT = 0.8;
/** How far across the envelope it may reach, leaving the top right for the stamp. */
const WIDEST = 0.6;

/** The lines to print for a return address as typed, without blank ones. */
export function returnAddressLines(typed = ''): string[] {
  return cleanText(typed)
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

/**
 * Adds the return address to every envelope, after the recipient's own lines, and its warnings. A
 * label sheet filled with it already has it, so only gets the warning about missing characters.
 */
export function withReturnAddress(result: LayoutResult, input: LayoutInput): LayoutResult {
  const { format, style, font, returnAddress, labelContent } = input;
  const lines = returnAddressLines(returnAddress);
  const onEnvelopes = format.kind === 'envelope';
  const printed = onEnvelopes || labelContent === 'returnAddress';
  const [name] = lines;
  if (!printed || name === undefined || result.pages.length === 0) return result;

  // It's the same on every page, so each problem is only reported once.
  const warnings: LayoutWarning[] = [];
  const characters = unsupportedCharacters(lines, font);
  if (characters.length > 0) {
    warnings.push({ type: 'return-address-unsupported-characters', name, characters });
  }
  if (!onEnvelopes) return { ...result, warnings: [...result.warnings, ...warnings] };

  let allFit = true;
  const pages = result.pages.map((page) => {
    const { texts, fits } = positionLines(lines, page, font, style.color);
    allFit &&= fits;
    return { ...page, texts: [...page.texts, ...texts] };
  });
  if (!allFit) warnings.push({ type: 'return-address-does-not-fit', name });
  return { pages, warnings: [...result.warnings, ...warnings] };
}

/**
 * Positions the sender's address at the top left. It is always smaller than the recipient's, and
 * shrinks to clear the stamp and the recipient. At its smallest size, the rest is cut off.
 */
function positionLines(
  lines: string[],
  { width, height, texts: [recipientTop] }: LayoutPage,
  font: FontMetrics,
  color: string,
): { texts: PositionedText[]; fits: boolean } {
  const top = height - FIRST_BASELINE_FROM_TOP;
  const lowest = recipientTop ? recipientTop.y + recipientTop.size : height / 2;

  const preferred = Math.min(
    LARGEST_SIZE,
    (recipientTop?.size ?? LARGEST_SIZE) * SIZE_BESIDE_RECIPIENT,
  );
  const widest = Math.max(...lines.map((line) => drawnWidth(line, preferred, font)));
  // Counting a full line below the first baseline for every line leaves a gap above the recipient.
  const tallest = lines.length * preferred * LEADING;
  const fittingSize =
    preferred * Math.min(1, (width * WIDEST - LEFT) / widest, (top - lowest) / tallest);
  const fits = fittingSize >= SMALLEST_SIZE;
  const size = Math.max(fittingSize, SMALLEST_SIZE);
  const clip: Box = { x: 0, y: lowest, width: width * WIDEST, height: height - lowest };

  const texts = lines.map((text, line) =>
    placeLine(
      {
        text,
        x: LEFT,
        y: top - line * size * LEADING,
        size,
        width: drawnWidth(text, size, font),
        color,
        ...(!fits && { clip }),
      },
      font,
    ),
  );
  return { texts, fits };
}
