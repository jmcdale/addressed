import { avery5160 } from '../core/formats';
import type { LabelSheetContent } from '../core/layout';
import { isObject, type Section } from '../storage/remembered';

/** The label sheet controls as the user left them. They belong to the paper, not the mailing list. */
export interface LabelSheetChoice {
  content: LabelSheetContent;
  /** The first unused label on the first sheet, counting from 1. */
  startLabel: number;
}

const fallback: LabelSheetChoice = { content: 'recipients', startLabel: 1 };
const labelsPerSheet = avery5160.columns * avery5160.rows;

export const rememberedLabelSheet: Section<LabelSheetChoice> = {
  key: 'labelSheet',
  fallback,
  read: (stored) => {
    if (!isObject(stored)) return undefined;
    const { content, startLabel } = stored;
    const usable =
      typeof startLabel === 'number' &&
      Number.isInteger(startLabel) &&
      startLabel >= 1 &&
      startLabel <= labelsPerSheet;
    return {
      content: content === 'returnAddress' ? content : fallback.content,
      startLabel: usable ? startLabel : fallback.startLabel,
    };
  },
};
