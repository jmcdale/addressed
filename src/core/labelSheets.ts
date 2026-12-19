import { labelsPerSheet, POINTS_PER_INCH, type LabelSheetFormat } from './formats';
import type { Box, LayoutInput, LayoutPage, LayoutResult, LayoutWarning } from './layout';
import { addressLines } from './recipient';
import { returnAddressLines } from './returnAddress';
import { setLines } from './setLines';

const LEADING = 14 / 10;
/** Kept clear inside the edges of a label, because sheets never feed perfectly straight. */
const MARGIN = 0.0625 * POINTS_PER_INCH;
/** From the top of a label. With the sheet's top margin, this is 0.75 in from the top. */
const FIRST_BASELINE = 0.25 * POINTS_PER_INCH;

interface LabelContent {
  recipientId?: string;
  lines: string[];
}

/** Fills sheets with labels, row by row, leaving those before the start label blank. */
export function layoutLabelSheets(input: LayoutInput, format: LabelSheetFormat): LayoutResult {
  const { style, font, startLabel = 1 } = input;
  const boxes = labelBoxes(format);
  const contents: (LabelContent | undefined)[] = labelContents(input, boxes.length);
  if (contents.length === 0) return { pages: [], warnings: [] };
  contents.unshift(...Array<undefined>(startLabel - 1).fill(undefined));

  const pages: LayoutPage[] = [];
  const warnings: LayoutWarning[] = [];
  for (let first = 0; first < contents.length; first += boxes.length) {
    const page = {
      width: format.widthInches * POINTS_PER_INCH,
      height: format.heightInches * POINTS_PER_INCH,
      texts: [] as LayoutPage['texts'],
      recipientIds: [] as string[],
      labels: [] as NonNullable<LayoutPage['labels']>,
    };
    for (const [index, box] of boxes.entries()) {
      const content = contents[first + index];
      page.labels.push({ box, recipientId: content?.recipientId, lines: content?.lines });
      if (!content) continue;

      const { recipientId, lines } = content;
      const area = {
        left: box.x + MARGIN,
        right: box.x + box.width - MARGIN,
        top: box.y + box.height - MARGIN,
        firstBaseline: box.y + box.height - FIRST_BASELINE,
        bottom: box.y + MARGIN,
        leading: LEADING,
      };
      const { texts, fits } = setLines(lines, area, style, font);
      page.texts.push(...texts.map((text) => ({ ...text, clip: box })));
      if (recipientId !== undefined) page.recipientIds.push(recipientId);
      if (!fits) warnings.push(doesNotFit(content));
    }
    pages.push(page);
  }
  // Every label of a return address sheet is the same, so it has only one problem to report.
  return { pages, warnings: input.labelContent === 'returnAddress' ? warnings.slice(0, 1) : warnings };
}

function labelContents(input: LayoutInput, labelCount: number): LabelContent[] {
  if (input.labelContent === 'returnAddress') {
    const lines = returnAddressLines(input.returnAddress);
    const toEndOfSheet = labelCount + 1 - (input.startLabel ?? 1);
    const count = lines.length === 0 ? 0 : input.testPrint ? 1 : toEndOfSheet;
    return Array.from({ length: count }, () => ({ lines }));
  }
  return input.recipients.map((recipient) => ({
    recipientId: recipient.id,
    lines: addressLines(recipient),
  }));
}

function doesNotFit({ recipientId, lines }: LabelContent): LayoutWarning {
  const name = lines[0] ?? '';
  return recipientId === undefined
    ? { type: 'return-address-does-not-fit', name }
    : { type: 'does-not-fit', recipientId, name };
}

/** Every label on a sheet from left to right, then down. The grid is centered on the sheet. */
function labelBoxes(format: LabelSheetFormat): Box[] {
  const { widthInches, heightInches, columns, rows, columnGapInches } = format;
  const { labelWidthInches, labelHeightInches } = format;
  const pitch = labelWidthInches + columnGapInches;
  const left = (widthInches - columns * pitch + columnGapInches) / 2;
  const top = (heightInches + rows * labelHeightInches) / 2;
  return Array.from({ length: labelsPerSheet(format) }, (_, index) => ({
    x: (left + (index % columns) * pitch) * POINTS_PER_INCH,
    y: (top - (Math.floor(index / columns) + 1) * labelHeightInches) * POINTS_PER_INCH,
    width: labelWidthInches * POINTS_PER_INCH,
    height: labelHeightInches * POINTS_PER_INCH,
  }));
}
