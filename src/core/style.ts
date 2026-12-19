/** How the address text looks. */
export interface Style {
  /** The id of the font. The layout itself only uses the metrics it is given. */
  font: string;
  /** In points. Text that doesn't fit is printed smaller. */
  size: number;
  align: 'left' | 'center';
  /** Ink color, as #rrggbb. */
  color: string;
}

/** Text is never shrunk below this, in points. */
export const MIN_SIZE = 8;
