/** One person or household on the mailing list. A missing field is an empty string. */
export interface Recipient {
  id: string;
  name: string;
  address: string;
  address2: string;
  city: string;
  state: string;
  zip: string;
}

/** The lines to print for a recipient, without blank ones. */
export function addressLines({ name, address, address2, city, state, zip }: Recipient): string[] {
  const stateAndZip = joinPresent([state, zip], ' ');
  const lastLine = joinPresent([city, stateAndZip], state.trim() ? ', ' : ' ');
  return [name, address, address2, lastLine].map((line) => line.trim()).filter(Boolean);
}

function joinPresent(parts: string[], separator: string): string {
  return parts
    .map((part) => part.trim())
    .filter(Boolean)
    .join(separator);
}
