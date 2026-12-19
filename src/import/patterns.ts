const zip = String.raw`\d{5}(?:-\d{4})?`;

/** A US, Canadian or UK postal code, or a US one that has lost its leading zero. */
export const zipOnly = new RegExp(
  `^(?:${zip}|\\d{4}|[A-Z]\\d[A-Z] ?\\d[A-Z]\\d|[A-Z]{1,2}\\d[A-Z\\d]? ?\\d[A-Z]{2})$`,
  'i',
);
export const stateAndMaybeZip = new RegExp(`^([A-Z]{2})(?:\\s+(${zip}))?$`);
/** Such as "Testville, OR 00123". */
export const cityStateZip = new RegExp(`^([^,\\d]+?),?\\s+([A-Z]{2}),?\\s+(${zip})$`);
/** Such as "12 Sample Street, Testville, OR 00123". */
export const wholeAddress = new RegExp(`^(.+),\\s*([^,\\d]+?),?\\s+([A-Z]{2}),?\\s+(${zip})$`);
