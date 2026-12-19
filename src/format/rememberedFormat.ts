import {
  a7,
  customEnvelope,
  customLimits,
  CUSTOM_ENVELOPE_ID,
  readInches,
  standardFormats,
  type Format,
} from '../core/formats';
import { isObject, type Section } from '../storage/remembered';

/** The format controls as the user left them. */
export interface FormatChoice {
  formatId: string;
  /** In inches, exactly as typed, so it may not be a usable size. Kept while not in use. */
  customWidth: string;
  customHeight: string;
}

const fallback: FormatChoice = { formatId: a7.id, customWidth: '7.25', customHeight: '5.25' };

const formatIds = [...standardFormats.map(({ id }) => id), CUSTOM_ENVELOPE_ID];

export const rememberedFormat: Section<FormatChoice> = {
  key: 'format',
  fallback,
  read: (stored) => {
    if (!isObject(stored)) return undefined;
    const { formatId, customWidth, customHeight } = stored;
    return {
      formatId: formatIds.find((id) => id === formatId) ?? fallback.formatId,
      customWidth: typeof customWidth === 'string' ? customWidth : fallback.customWidth,
      customHeight: typeof customHeight === 'string' ? customHeight : fallback.customHeight,
    };
  },
};

/** The format to print on, or undefined while the custom size can't be used. */
export function chosenFormat({ formatId, customWidth, customHeight }: FormatChoice): Format | undefined {
  if (formatId !== CUSTOM_ENVELOPE_ID) return standardFormats.find(({ id }) => id === formatId);
  const width = readInches(customWidth, customLimits.width);
  const height = readInches(customHeight, customLimits.height);
  return width && height ? customEnvelope(width, height) : undefined;
}
