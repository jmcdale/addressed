export const POINTS_PER_INCH = 72;

/** What is being printed on. Dimensions are in inches, as printed on the packet. */
export interface Format {
  id: string;
  name: string;
  widthInches: number;
  heightInches: number;
}

export const a7: Format = {
  id: 'a7',
  name: 'A7 envelope',
  widthInches: 7.25,
  heightInches: 5.25,
};
