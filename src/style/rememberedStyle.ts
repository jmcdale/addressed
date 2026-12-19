import { defaultStyles, MIN_SIZE, type Style, type StyleKind } from '../core/style';
import { isObject, type Section } from '../storage/remembered';

/** In points. Larger text than this would always be shrunk to fit a label. */
export const maxSizes: Record<StyleKind, number> = { envelope: 36, labelSheet: 16 };

/** One section for each kind of format, so changing one leaves the others alone. */
export const rememberedStyles: Record<StyleKind, Section<Style>> = {
  envelope: styleSection('envelopeStyle', 'envelope'),
  labelSheet: styleSection('labelSheetStyle', 'labelSheet'),
};

function styleSection(key: string, kind: StyleKind): Section<Style> {
  const fallback = defaultStyles[kind];
  return { key, fallback, read: (stored) => readStyle(stored, fallback, maxSizes[kind]) };
}

/** Uses the default for each part that can't be read. */
function readStyle(stored: unknown, fallback: Style, maxSize: number): Style | undefined {
  if (!isObject(stored)) return undefined;
  const { font, size, align, color } = stored;
  return {
    // Kept even if there is no such font, so that the app can say that it's missing.
    font: typeof font === 'string' ? font : fallback.font,
    size:
      typeof size === 'number' && size >= MIN_SIZE && size <= maxSize ? size : fallback.size,
    align: align === 'left' || align === 'center' ? align : fallback.align,
    color: typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color) ? color : fallback.color,
  };
}
