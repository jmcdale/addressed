import { MIN_SIZE, type Style } from '../core/style';
import { bundledFonts } from '../fonts/bundledFonts';
import { isObject, type Section } from '../storage/remembered';

export const MAX_SIZE = 36;

/** Each kind of format has its own default style, and remembers its own changes. */
export const defaultStyles = {
  envelope: { font: 'poppins', size: 14, align: 'left', color: '#000000' },
} satisfies Record<string, Style>;

export type StyleKind = keyof typeof defaultStyles;

export const rememberedStyles: Record<StyleKind, Section<Style>> = {
  envelope: styleSection('envelopeStyle', defaultStyles.envelope),
};

function styleSection(key: string, fallback: Style): Section<Style> {
  return { key, fallback, read: (stored) => readStyle(stored, fallback) };
}

/** Uses the default for each part that can't be read. */
function readStyle(stored: unknown, fallback: Style): Style | undefined {
  if (!isObject(stored)) return undefined;
  const { font, size, align, color } = stored;
  return {
    font: bundledFonts.find(({ id }) => id === font)?.id ?? fallback.font,
    size:
      typeof size === 'number' && size >= MIN_SIZE && size <= MAX_SIZE ? size : fallback.size,
    align: align === 'left' || align === 'center' ? align : fallback.align,
    color: typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color) ? color : fallback.color,
  };
}
