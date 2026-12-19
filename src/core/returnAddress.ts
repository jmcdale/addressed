import type { FontMetrics, PositionedText } from './layout';

const LEFT = 27; // 0.375 in, inside the margin most printers can't reach.
const FIRST_BASELINE_FROM_TOP = 36; // 0.5 in
const LEADING = 18.5 / 14;
const LARGEST_SIZE = 9;
const SIZE_BESIDE_RECIPIENT = 0.8;
/** How far across the envelope it may reach, leaving the top right for the stamp. */
const WIDEST = 0.6;

interface Surroundings {
  /** Of the envelope, in points. */
  width: number;
  height: number;
  /** The recipient's lines as printed on this envelope, from the top. */
  recipientTexts: PositionedText[];
  font: FontMetrics;
}

/**
 * Positions the sender's address at the top left. It is always smaller than the recipient's, and
 * shrinks as far as it must to clear the stamp and the recipient.
 */
export function layoutReturnAddress(
  typed: string,
  { width, height, recipientTexts, font }: Surroundings,
): PositionedText[] {
  const lines = typed
    .split(/\r\n|\r|\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  const top = height - FIRST_BASELINE_FROM_TOP;
  const [recipientTop] = recipientTexts;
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
  }));
}
