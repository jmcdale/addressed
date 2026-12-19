import { memo, useId } from 'react';
import type { LayoutPage, PositionedText } from '../core/layout';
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
  const clips = [...new Set(texts.flatMap(({ clip }) => clip ?? []))];
  const id = useId();
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={texts.map((line) => line.text).join(', ')}
    >
      {clips.map((clip, index) => (
        <clipPath key={index} id={`${id}-${index}`}>
          <rect {...clip} />
        </clipPath>
      ))}
      {/* The only place y is flipped: PDF points count up from the bottom, SVG counts down. */}
      <g transform={`translate(0 ${height}) scale(1 -1)`}>
        {texts.map(({ text, x, y, size, color, clip, runs = [{ text, x: 0 }], boxes }, index) => (
          <g key={index} clipPath={clip && `url(#${id}-${clips.indexOf(clip)})`}>
            {runs.map((run, part) => (
              <Line
                key={part}
                text={run.text}
                x={x + run.x}
                y={y}
                size={size}
                color={color}
                font={font}
              />
            ))}
            {boxes?.map(({ lineWidth, ...box }, part) => (
              <rect
                key={part}
                {...box}
                x={x + box.x}
                y={y + box.y}
                fill="none"
                stroke={color}
                strokeWidth={lineWidth}
              />
            ))}
          </g>
        ))}
      </g>
    </svg>
  );
});

type LineProps = Pick<PositionedText, 'text' | 'x' | 'y' | 'size' | 'color'> & { font: AddressFont };

/** Outlines are slow to make, so while one address is edited the rest of a label sheet keeps its own. */
const Line = memo(function Line({ text, x, y, size, color, font }: LineProps) {
  return <path transform={`translate(${x} ${y})`} fill={color} d={font.outline(text, size)} />;
});
