import type { FontMetrics } from './layout';

/** For tests. Every character is half as wide as the text is tall, so widths are easy to work out by hand. */
export const fakeFont: FontMetrics = {
  widthOfText: (text, size) => text.length * size * 0.5,
  ascent: (size) => size,
  descent: (size) => size * 0.25,
  supports: () => true,
};
