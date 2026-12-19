import { POINTS_PER_INCH, type Format } from './formats';
import { addressLines, type Recipient } from './recipient';
import { layoutReturnAddress } from './returnAddress';

/** All the layout needs to know about a font. Read it from the font file, never from the browser. */
export interface FontMetrics {
  widthOfText(text: string, size: number): number;
}

export interface Style {
  /** In points. */
  size: number;
}

/** Everything the printed result depends on. */
export interface LayoutInput {
  recipients: Recipient[];
  format: Format;
  style: Style;
  font: FontMetrics;
  /** The sender's address as typed, one printed line per line. Only printed on envelopes. */
  returnAddress?: string;
}

/** One line of text. `x` and `y` are the left end of its baseline. */
export interface PositionedText {
  text: string;
  x: number;
  y: number;
  size: number;
  width: number;
}

export interface LayoutPage {
  width: number;
  height: number;
  texts: PositionedText[];
  /** Who this page is for, in printing order. */
  recipientIds: string[];
}

/** Lengths are in PDF points and the origin is the bottom left of the page. */
export interface LayoutResult {
  pages: LayoutPage[];
}

// Proportions of the A7 layout: 14pt text with 18.5pt leading, starting 2.25 in across and
// 2.75 in up a 7.25 x 5.25 in envelope.
const ENVELOPE_LEADING = 18.5 / 14;
const ENVELOPE_X = 2.25 / 7.25;
const ENVELOPE_Y = 2.75 / 5.25;

/** Decides everything about what is printed where. The preview and the PDF only draw its result. */
export function layout({
  recipients,
  format,
  style,
  font,
  returnAddress = '',
}: LayoutInput): LayoutResult {
  const width = format.widthInches * POINTS_PER_INCH;
  const height = format.heightInches * POINTS_PER_INCH;
  const leading = style.size * ENVELOPE_LEADING;

  return {
    pages: recipients.map((recipient) => {
      const recipientTexts = addressLines(recipient).map((text, line) => ({
        text,
        x: width * ENVELOPE_X,
        y: height * ENVELOPE_Y - line * leading,
        size: style.size,
        width: font.widthOfText(text, style.size),
      }));
      const surroundings = { width, height, recipientTexts, font };
      return {
        width,
        height,
        recipientIds: [recipient.id],
        texts: [...recipientTexts, ...layoutReturnAddress(returnAddress, surroundings)],
      };
    }),
  };
}
