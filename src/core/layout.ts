import { POINTS_PER_INCH, type Format } from './formats';
import { includedRecipients } from './inclusion';
import { addressLines, type Recipient } from './recipient';
import { withReturnAddress } from './returnAddress';
import { setLines, type TextArea } from './setLines';
import type { Style } from './style';

/** All the layout needs to know about a font. Read it from the font file, never from the browser. */
export interface FontMetrics {
  /** Proportional to the size. */
  widthOfText(text: string, size: number): number;
  /** How far letters reach below the baseline, as a positive number proportional to the size. */
  descent(size: number): number;
}

/** Everything the printed result depends on. */
export interface LayoutInput {
  /** The whole mailing list. The layout leaves out anyone who isn't printed. */
  recipients: Recipient[];
  /** The id of the start point. Without one, printing starts at the top of the list. */
  startId?: string;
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
  /** As #rrggbb. */
  color: string;
}

/** A problem with a recipient, who is still printed. */
export interface LayoutWarning {
  type: 'does-not-fit';
  recipientId: string;
  /** The first line of their address, to name them by. */
  name: string;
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
  warnings: LayoutWarning[];
}

// Proportions of the A7 layout: 14pt text with 18.5pt leading, starting 2.25 in across and
// 2.75 in up a 7.25 x 5.25 in envelope.
const ENVELOPE_LEADING = 18.5 / 14;
const ENVELOPE_X = 2.25 / 7.25;
const ENVELOPE_Y = 2.75 / 5.25;
/** Kept clear at the edges, where many printers can't print. */
const ENVELOPE_MARGIN = 0.25 * POINTS_PER_INCH;

/** Decides everything about what is printed where. The preview and the PDF only draw its result. */
export function layout(input: LayoutInput): LayoutResult {
  // Before anything is put on pages, so that every kind of format prints the same recipients.
  const recipients = includedRecipients(input.recipients, input.startId);
  return withReturnAddress(layoutRecipients({ ...input, recipients }), input);
}

function layoutRecipients({ recipients, format, style, font }: LayoutInput): LayoutResult {
  const width = format.widthInches * POINTS_PER_INCH;
  const height = format.heightInches * POINTS_PER_INCH;
  const area: TextArea = {
    // Centered text is centered on the whole envelope.
    left: style.align === 'center' ? ENVELOPE_MARGIN : width * ENVELOPE_X,
    right: width - ENVELOPE_MARGIN,
    firstBaseline: height * ENVELOPE_Y,
    bottom: ENVELOPE_MARGIN,
    leading: ENVELOPE_LEADING,
  };

  const warnings: LayoutWarning[] = [];
  const pages = recipients.map((recipient) => {
    const lines = addressLines(recipient);
    const { texts, fits } = setLines(lines, area, style, font);
    if (!fits) {
      warnings.push({ type: 'does-not-fit', recipientId: recipient.id, name: lines[0] ?? '' });
    }
    return { width, height, recipientIds: [recipient.id], texts };
  });
  return { pages, warnings };
}
