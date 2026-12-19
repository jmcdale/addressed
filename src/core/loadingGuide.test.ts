import { describe, expect, it } from 'vitest';
import { a7, avery5160, customEnvelope } from './formats';
import { loadingGuideKey, loadingInstruction, type LoadingAnswers } from './loadingGuide';

// Worked out by holding a card over a tray. Each row is what someone sees looking down, with the
// printer ahead of them. With the address side down, the left and right edges swap over.
const results: [LoadingAnswers, string, string, object][] = [
  [
    { arrowSide: 'printed', arrowEdge: 'top' },
    'Address side up, top edge in first',
    'Flap underneath, with its fold going in first.',
    { ahead: 'top', right: 'right', behind: 'bottom', left: 'left' },
  ],
  [
    { arrowSide: 'printed', arrowEdge: 'right' },
    'Address side up, right edge in first',
    'Flap underneath, with its fold on your left.',
    { ahead: 'right', right: 'bottom', behind: 'left', left: 'top' },
  ],
  [
    { arrowSide: 'printed', arrowEdge: 'bottom' },
    'Address side up, bottom edge in first',
    'Flap underneath, with its fold going in last.',
    { ahead: 'bottom', right: 'left', behind: 'top', left: 'right' },
  ],
  [
    { arrowSide: 'printed', arrowEdge: 'left' },
    'Address side up, left edge in first',
    'Flap underneath, with its fold on your right.',
    { ahead: 'left', right: 'top', behind: 'right', left: 'bottom' },
  ],
  [
    { arrowSide: 'other', arrowEdge: 'top' },
    'Address side down, top edge in first',
    'Flap facing up, with its fold going in first.',
    { ahead: 'top', right: 'left', behind: 'bottom', left: 'right' },
  ],
  [
    { arrowSide: 'other', arrowEdge: 'right' },
    'Address side down, right edge in first',
    'Flap facing up, with its fold on your right.',
    { ahead: 'right', right: 'top', behind: 'left', left: 'bottom' },
  ],
  [
    { arrowSide: 'other', arrowEdge: 'bottom' },
    'Address side down, bottom edge in first',
    'Flap facing up, with its fold going in last.',
    { ahead: 'bottom', right: 'right', behind: 'top', left: 'left' },
  ],
  [
    { arrowSide: 'other', arrowEdge: 'left' },
    'Address side down, left edge in first',
    'Flap facing up, with its fold on your left.',
    { ahead: 'left', right: 'bottom', behind: 'right', left: 'top' },
  ],
];

describe('loading guide', () => {
  it.each(results)('turns %o into "%s"', (answers, sentence, detail, edges) => {
    expect(loadingInstruction(answers, a7)).toEqual({
      sentence,
      detail,
      printedSide: answers.arrowSide === 'printed' ? 'up' : 'down',
      edges,
    });
  });

  it.each([
    ['printed', 'top', 'Label side up, top edge in first', 'Top of the sheet going in first.'],
    ['printed', 'right', 'Label side up, right edge in first', 'Top of the sheet on your left.'],
    ['printed', 'bottom', 'Label side up, bottom edge in first', 'Top of the sheet going in last.'],
    ['printed', 'left', 'Label side up, left edge in first', 'Top of the sheet on your right.'],
    ['other', 'top', 'Label side down, top edge in first', 'Top of the sheet going in first.'],
    ['other', 'right', 'Label side down, right edge in first', 'Top of the sheet on your right.'],
    ['other', 'bottom', 'Label side down, bottom edge in first', 'Top of the sheet going in last.'],
    ['other', 'left', 'Label side down, left edge in first', 'Top of the sheet on your left.'],
  ] as const)('words it for a label sheet: %s side, %s edge', (arrowSide, arrowEdge, sentence, detail) => {
    expect(loadingInstruction({ arrowSide, arrowEdge }, avery5160)).toMatchObject({ sentence, detail });
  });

  it('belongs to one format, and to one size of custom envelope', () => {
    const keys = [a7, avery5160, customEnvelope(9, 6), customEnvelope(6, 9)].map(loadingGuideKey);
    expect(new Set(keys).size).toBe(4);
    expect(loadingGuideKey(customEnvelope(9, 6))).toBe(keys[2]);
  });
});
