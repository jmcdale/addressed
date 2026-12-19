export const POINTS_PER_INCH = 72;

/** Dimensions are in inches, as printed on the packet. */
interface FormatBase {
  /** Stored on the device and used in file names, so it must stay the same between releases. */
  id: string;
  name: string;
  widthInches: number;
  heightInches: number;
}

/** One recipient per page. */
export interface EnvelopeFormat extends FormatBase {
  kind: 'envelope';
}

/** What is being printed on. Other kinds join this union. */
export type Format = EnvelopeFormat;

function envelope(id: string, name: string, widthInches: number, heightInches: number): EnvelopeFormat {
  return { kind: 'envelope', id, name, widthInches, heightInches };
}

export const a7 = envelope('a7', 'A7', 7.25, 5.25);
export const a6 = envelope('a6', 'A6', 6.5, 4.75);
export const a2 = envelope('a2', 'A2', 5.75, 4.375);
export const no10 = envelope('no10', '#10', 9.5, 4.125);

/** Every format with a fixed size, in the order they are offered. */
export const standardFormats: Format[] = [a7, a6, a2, no10];

/** The same id whatever the size, so anything remembered per format covers every custom size. */
export const CUSTOM_ENVELOPE_ID = 'custom';

/** From the smallest envelope US mail accepts up to a 10 x 13 in catalog envelope. */
export const customLimits = {
  width: { min: 5, max: 13 },
  height: { min: 3.5, max: 10 },
};

export function customEnvelope(widthInches: number, heightInches: number): EnvelopeFormat {
  return envelope(CUSTOM_ENVELOPE_ID, 'Custom', widthInches, heightInches);
}

/** The inches that were typed, or undefined if they aren't a plain number within the limits. */
export function readInches(typed: string, { min, max }: { min: number; max: number }) {
  if (!/^(\d+\.?\d*|\.\d+)$/.test(typed.trim())) return undefined;
  const inches = Number(typed);
  return inches >= min && inches <= max ? inches : undefined;
}

export function describeSize({ widthInches, heightInches }: Format): string {
  return `${widthInches} × ${heightInches} in`;
}

/** The paper to choose in the print dialog. */
export function describePaper(format: Format): string {
  return `${format.name} envelope, ${describeSize(format)}`;
}
