/** An address in separate fields. A missing field is an empty string. */
export interface SeparateFields {
  name: string;
  address: string;
  address2: string;
  city: string;
  state: string;
  zip: string;
  lines?: undefined;
}

/** An address that came as finished lines. Which line is the name or the city isn't known. */
export interface ReadyMadeLines {
  lines: string[];
}

/** A name and address, before it joins the mailing list. Check `lines` to tell the kinds apart. */
export type Address = SeparateFields | ReadyMadeLines;

/** One person or household on the mailing list. */
export type Recipient = Address & {
  id: string;
  /** Stays on the list, but isn't printed. */
  skipped?: boolean;
};

/** What to call a recipient in the app: the first line of their address. */
export function recipientName(address: Address): string {
  return displayName(addressLines(address)[0]);
}

/** Something to call a recipient whose name may be empty, as it can be in a warning. */
export function displayName(name: string | undefined): string {
  return name || 'Unnamed recipient';
}

/** The lines to print for a recipient, without blank ones. */
export function addressLines(address: Address): string[] {
  return (address.lines ?? linesFromFields(address)).map((line) => line.trim()).filter(Boolean);
}

function linesFromFields({ name, address, address2, city, state, zip }: SeparateFields): string[] {
  const stateAndZip = joinPresent([state, zip], ' ');
  const lastLine = joinPresent([city, stateAndZip], state.trim() ? ', ' : ' ');
  return [name, address, address2, lastLine];
}

function joinPresent(parts: string[], separator: string): string {
  return parts
    .map((part) => part.trim())
    .filter(Boolean)
    .join(separator);
}
