import { POINTS_PER_INCH } from './formats';
import type { Box, FontMetrics, LayoutPage, LayoutResult, PositionedText } from './layout';
import { drawnWidth, placeLine } from './missingCharacters';

/** Just inside the area that every printer reaches, even with a nudge. */
const MARGIN = 0.28 * POINTS_PER_INCH;
/** Closer to the edge than any address, for when an address leaves no room inside the margin. */
const TIGHT_BASELINE = 5;
const NAME_SIZE = 10;
const NOTICE_SIZE = 14;
/** Tried in turn, until there is a place that covers nothing. Only crowded envelopes need the rest. */
const SCALES = [1, 0.8, 0.6];
/** How far apart the places are that are tried for a piece of text. */
const STEP = 4;
/** Kept clear around an address, since some letters reach outside their own width. */
const GAP = 3;
const COLOR = '#000000';

interface Place {
  x: number;
  y: number;
}

/**
 * Adds a notice that this is a test, and the name of each edge as seen with the address upright.
 * They slide along to wherever they don't cover an address.
 */
export function withTestMarks(result: LayoutResult, font: FontMetrics): LayoutResult {
  return { ...result, pages: result.pages.map((page) => markPage(page, font)) };
}

function markPage(page: LayoutPage, font: FontMetrics): LayoutPage {
  const { width, height } = page;
  const taken = page.texts.map((text) => text.clip ?? textBox(text, font));
  const marks: PositionedText[] = [];

  /** Takes the first place that covers nothing, or else the one that covers least. */
  function add(text: string, size: number, places: (textWidth: number) => Place[]) {
    let best: { mark: PositionedText; covered: number } | undefined;
    for (const scale of SCALES) {
      const scaled = size * scale;
      const textWidth = drawnWidth(text, scaled, font);
      for (const place of places(textWidth)) {
        const mark = placeLine({ text, ...place, size: scaled, width: textWidth, color: COLOR }, font);
        const box = textBox(mark, font);
        const covered = taken.reduce((sum, other) => sum + overlap(box, other), 0);
        if (!best || covered < best.covered) best = { mark, covered };
        if (covered === 0) break;
      }
      if (best?.covered === 0) break;
    }
    if (!best) return;
    marks.push(best.mark);
    taken.push(textBox(best.mark, font));
  }

  const lowest = MARGIN + font.descent(NAME_SIZE);
  const highest = height - MARGIN - font.ascent(NAME_SIZE);
  const across = (textWidth: number) =>
    fromMiddle(MARGIN, width - MARGIN - textWidth, (width - textWidth) / 2);
  const upTheSide = fromMiddle(
    lowest,
    highest,
    (height - font.ascent(NAME_SIZE) + font.descent(NAME_SIZE)) / 2,
  );

  // On an envelope the notice goes where the stamp would, and on a sheet in the middle column.
  const left = page.labels ? MARGIN : width * 0.6;
  const room = width - MARGIN - left;
  const noticeSize = Math.min(NOTICE_SIZE, (NOTICE_SIZE * room) / drawnWidth(NOTICE, NOTICE_SIZE, font));
  const noticeTop = highest - font.descent(NAME_SIZE) - 2 * GAP - font.ascent(noticeSize);
  const down = downFrom(page.labels ? height * 0.6 : noticeTop, lowest);
  add(NOTICE, noticeSize, (textWidth) =>
    [left + (room - textWidth) / 2, ...across(textWidth)].flatMap((x) => down.map((y) => ({ x, y }))),
  );
  add('Top edge', NAME_SIZE, (textWidth) =>
    [highest, height - TIGHT_BASELINE - font.ascent(NAME_SIZE)].flatMap((y) =>
      across(textWidth).map((x) => ({ x, y })),
    ),
  );
  add('Bottom edge', NAME_SIZE, (textWidth) =>
    [lowest, TIGHT_BASELINE].flatMap((y) => across(textWidth).map((x) => ({ x, y }))),
  );
  add('Left edge', NAME_SIZE, () => upTheSide.map((y) => ({ x: MARGIN, y })));
  add('Right edge', NAME_SIZE, (textWidth) =>
    upTheSide.map((y) => ({ x: width - MARGIN - textWidth, y })),
  );
  return { ...page, texts: [...page.texts, ...marks] };
}

const NOTICE = 'This is a test print';

/** Places from the middle outward, taking turns on either side. */
function fromMiddle(min: number, max: number, middle: number): number[] {
  const places = [middle];
  for (let away = STEP; middle + away <= max || middle - away >= min; away += STEP) {
    if (middle + away <= max) places.push(middle + away);
    if (middle - away >= min) places.push(middle - away);
  }
  return places;
}

function downFrom(top: number, bottom: number): number[] {
  return Array.from({ length: Math.floor((top - bottom) / STEP) + 1 }, (_, index) => top - index * STEP);
}

function textBox({ x, y, width, size }: PositionedText, font: FontMetrics): Box {
  return { x, y: y - font.descent(size), width, height: font.ascent(size) + font.descent(size) };
}

/** The area that two boxes share, once there is a gap between them. */
function overlap(a: Box, b: Box): number {
  const across = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) + GAP;
  const up = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) + GAP;
  return Math.max(0, across) * Math.max(0, up);
}
