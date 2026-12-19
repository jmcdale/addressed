import { POINTS_PER_INCH, type EnvelopeFormat, type Format } from './formats';
import { includedRecipients } from './inclusion';
import { layoutLabelSheets } from './labelSheets';
import { nudged, type Nudge } from './nudge';
import { addressLines, type Recipient } from './recipient';
import { withReturnAddress } from './returnAddress';
import { setLines, type TextArea } from './setLines';
import type { Style } from './style';
import { withTestMarks } from './testPrint';
import { withRecipientWarnings, type LayoutWarning } from './warnings';

export type { LayoutWarning };

/** All the layout needs to know about a font. Read it from the font file, never from the browser. */
export interface FontMetrics {
  /** Proportional to the size. */
  widthOfText(text: string, size: number): number;
  /** How far letters reach above the baseline, proportional to the size. */
  ascent(size: number): number;
  /** How far letters reach below the baseline, as a positive number proportional to the size. */
  descent(size: number): number;
  /** Whether the font can draw this, which is one character as a person would count them. */
  supports(character: string): boolean;
}

export type LabelSheetContent = 'recipients' | 'returnAddress';

/** Everything the printed result depends on. */
export interface LayoutInput {
  /** The whole mailing list. The layout leaves out anyone who isn't printed. */
  recipients: Recipient[];
  /** The id of the start point. Without one, printing starts at the top of the list. */
  startId?: string;
  format: Format;
  style: Style;
  font: FontMetrics;
  /** The sender's address as typed, one printed line per line. Not printed on recipient labels. */
  returnAddress?: string;
  /** What to print on label sheets: the recipients by default. */
  labelContent?: LabelSheetContent;
  /** The first unused label on the first label sheet, counting from 1 along each row. */
  startLabel?: number;
  /** Moves everything printed. */
  nudge?: Nudge;
  /** Prints only the first address, with a notice and the name of each edge of the page. */
  testPrint?: boolean;
}

/** An area of the page, from its bottom left corner. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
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
  /** Anything outside this is cut off, so that it never prints on something else. */
  clip?: Box;
  /**
   * Only if the font lacks some of the characters: what to draw instead of `text`, which is the
   * text in between and a box for each missing character. Measured from `x` and `y`.
   */
  runs?: TextRun[];
  boxes?: MissingCharacterBox[];
}

/** Text on the same baseline as its line. */
export interface TextRun {
  text: string;
  x: number;
}

/** An outline in the color of the text. The app draws it, since some fonts have nothing to show. */
export interface MissingCharacterBox extends Box {
  lineWidth: number;
}

/** One label on a sheet. */
export interface LayoutLabel {
  box: Box;
  /** Missing on a blank label, and on one with the return address. */
  recipientId?: string;
  /** The lines printed on it. Missing on a blank label. */
  lines?: string[];
}

export interface LayoutPage {
  width: number;
  height: number;
  texts: PositionedText[];
  /** Who this page is for, in printing order. */
  recipientIds: string[];
  /** Every label on the sheet, blank ones included. Missing on an envelope. */
  labels?: LayoutLabel[];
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
  const printed = input.testPrint ? recipients.slice(0, 1) : recipients;
  const result = withReturnAddress(
    withRecipientWarnings(layoutRecipients({ ...input, recipients: printed }), input, printed),
    input,
  );
  // Last, so that it corrects the printer without changing the design.
  return nudged(input.testPrint ? withTestMarks(result, input.font) : result, input.nudge);
}

function layoutRecipients(input: LayoutInput): LayoutResult {
  const { format } = input;
  return format.kind === 'labelSheet'
    ? layoutLabelSheets(input, format)
    : layoutEnvelopes(input, format);
}

function layoutEnvelopes(
  { recipients, style, font }: LayoutInput,
  format: EnvelopeFormat,
): LayoutResult {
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
