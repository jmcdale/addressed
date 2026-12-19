import { CUSTOM_ENVELOPE_ID, type Format } from './formats';

/** The edges as the test print names them: seen on the printed side, with the address upright. */
export const pageEdges = ['top', 'right', 'bottom', 'left'] as const;
export type PageEdge = (typeof pageEdges)[number];

/** What the user saw on the test print, after drawing an arrow on the side that faced up. */
export interface LoadingAnswers {
  arrowSide: 'printed' | 'other';
  arrowEdge: PageEdge;
}

/** How to load the paper, as seen looking down at the tray with the printer ahead. */
export interface LoadingInstruction {
  /** Such as "Address side down, left edge in first". */
  sentence: string;
  /** The same, told by something that can be seen on blank paper. */
  detail: string;
  printedSide: 'up' | 'down';
  /** Where each edge lies. The one ahead goes in first. */
  edges: Record<'ahead' | 'right' | 'behind' | 'left', PageEdge>;
}

export function loadingInstruction(
  { arrowSide, arrowEdge }: LoadingAnswers,
  { kind }: Pick<Format, 'kind'>,
): LoadingInstruction {
  // The arrow was on the side facing up, pointing into the printer.
  const printedSide = arrowSide === 'printed' ? 'up' : 'down';
  const first = pageEdges.indexOf(arrowEdge);
  // Turned over, the edges run the other way around.
  const clockwise = printedSide === 'up' ? 1 : -1;
  const edge = (quarterTurns: number) => pageEdges[(first + clockwise * quarterTurns + 4) % 4]!;
  const edges = { ahead: edge(0), right: edge(1), behind: edge(2), left: edge(3) };

  const top = {
    [edges.ahead]: 'going in first',
    [edges.right]: 'on your right',
    [edges.behind]: 'going in last',
    [edges.left]: 'on your left',
  }.top;
  const onLabels = kind === 'labelSheet';
  return {
    sentence: `${onLabels ? 'Label' : 'Address'} side ${printedSide}, ${arrowEdge} edge in first`,
    detail: onLabels
      ? `Top of the sheet ${top}.`
      : `Flap ${printedSide === 'up' ? 'underneath' : 'facing up'}, with its fold ${top}.`,
    printedSide,
    edges,
  };
}

/**
 * What a loading guide is remembered by. Print dialogs turn an envelope to suit its shape, so a
 * guide for one size of custom envelope could be wrong for another.
 */
export function loadingGuideKey({ id, widthInches, heightInches }: Format): string {
  return id === CUSTOM_ENVELOPE_ID ? `${id} ${widthInches}x${heightInches}` : id;
}
