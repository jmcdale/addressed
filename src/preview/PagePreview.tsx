import { memo } from 'react';
import type { LayoutPage } from '../core/layout';
import type { AddressFont } from '../fonts/openFont';

interface PagePreviewProps {
  page: LayoutPage;
  font: AddressFont;
}

/**
 * Draws a layout page as an SVG measured in points. Text is drawn as the font file's own outlines,
 * so the browser's text shaping can't make it differ from the PDF.
 */
export const PagePreview = memo(function PagePreview({ page, font }: PagePreviewProps) {
  const { width, height, texts } = page;
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={texts.map((line) => line.text).join(', ')}
    >
      {/* The only place y is flipped: PDF points count up from the bottom, SVG counts down. */}
      <g transform={`translate(0 ${height}) scale(1 -1)`}>
        {texts.map(({ text, x, y, size, color }, index) => (
          <path
            key={index}
            transform={`translate(${x} ${y})`}
            fill={color}
            d={font.outline(text, size)}
          />
        ))}
      </g>
    </svg>
  );
});
