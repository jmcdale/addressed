import type { FontMetrics, LayoutInput, LayoutPage, LayoutResult, PositionedText } from './layout';

const LEFT = 27; // 0.375 in, inside the margin most printers can't reach.
const FIRST_BASELINE_FROM_TOP = 36; // 0.5 in
const LEADING = 18.5 / 14;
const LARGEST_SIZE = 9;
const SIZE_BESIDE_RECIPIENT = 0.8;
/** How far across the envelope it may reach, leaving the top right for the stamp. */
const WIDEST = 0.6;

/** The lines to print for a return address as typed, without blank ones. */
export function returnAddressLines(typed = ''): string[] {
  return typed
    .split(/\r\n|\r|\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

/** Adds the return address to every envelope, after the recipient's own lines. */
export function withReturnAddress(
  result: LayoutResult,
  { format, style, font, returnAddress }: LayoutInput,
): LayoutResult {
  const lines = returnAddressLines(returnAddress);
  if (format.kind !== 'envelope' || lines.length === 0) return result;
  return {
    ...result,
    pages: result.pages.map((page) => ({
      ...page,
      texts: [...page.texts, ...positionLines(lines, page, font, style.color)],
    })),
  };
}

/**
 * Positions the sender's address at the top left. It is always smaller than the recipient's, and
 * shrinks as far as it must to clear the stamp and the recipient.
 */
function positionLines(
  lines: string[],
  { width, height, texts: [recipientTop] }: LayoutPage,
  font: FontMetrics,
  color: string,
): PositionedText[] {
  const top = height - FIRST_BASELINE_FROM_TOP;
  const lowest = recipientTop ? recipientTop.y + recipientTop.size : height / 2;

  const preferred = Math.min(
    LARGEST_SIZE,
    (recipientTop?.size ?? LARGEST_SIZE) * SIZE_BESIDE_RECIPIENT,
  );
  const widest = Math.max(...lines.map((line) => font.widthOfText(line, preferred)));
  // Counting a full line below the first baseline for every line leaves a gap above the recipient.
  const tallest = lines.length * preferred * LEADING;
  const size =
    preferred * Math.min(1, (width * WIDEST - LEFT) / widest, (top - lowest) / tallest);

  return lines.map((text, line) => ({
    text,
    x: LEFT,
    y: top - line * size * LEADING,
    size,
    width: font.widthOfText(text, size),
    color,
  }));
}
