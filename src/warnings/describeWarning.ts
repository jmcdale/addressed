import type { LayoutWarning } from '../core/layout';

type Missing = Extract<LayoutWarning, { type: 'missing-fields' }>['missing'][number];

const fieldNames: Record<Exclude<Missing, 'rest' | 'everything'>, string> = {
  name: 'name',
  address: 'street address',
  city: 'city',
  state: 'state',
  zip: 'zip code',
};
const charactersShown = 6;

/** What is wrong, without a period. */
export function describeProblem(warning: LayoutWarning): string {
  switch (warning.type) {
    case 'missing-fields':
      return describeMissing(warning.missing);
    case 'short-zip':
      return `Zip code ${warning.zip} may have lost its leading zero`;
    case 'likely-duplicate':
      return `Same address as ${warning.other.name}${warning.other.above ? ', above the start point' : ''}`;
    case 'unsupported-characters':
    case 'return-address-unsupported-characters':
      return `Not in this font: ${listCharacters(warning.characters)}`;
    case 'does-not-fit':
    case 'return-address-does-not-fit':
      return 'Too long to fit, even at the smallest size';
  }
}

/** What to do about it, as sentences. */
export function describeFix(warning: LayoutWarning): string {
  switch (warning.type) {
    case 'missing-fields':
      return 'Choose Edit on the mailing list to add what’s missing.';
    case 'short-zip':
      return 'Spreadsheets drop the first zero of a number. Check the zip code, then fix it.';
    case 'likely-duplicate':
      return warning.other.above
        ? 'They may already be printed. If it’s one household, skip this one.'
        : 'If it’s one household, skip one of them.';
    case 'unsupported-characters':
    case 'return-address-unsupported-characters':
      return 'A box is printed instead. Choose another font, or change the text.';
    case 'does-not-fit':
    case 'return-address-does-not-fit':
      return 'It may be cut off when printed. Shorten it, or choose a narrower font.';
  }
}

/** What the button says on a warning that the app can fix. */
export function describeFixButton(warning: LayoutWarning): string {
  return warning.type === 'short-zip' ? `Fix: ${warning.fixed}` : 'Fix';
}

function describeMissing(missing: Missing[]): string {
  if (missing.includes('everything')) return 'Nothing to print';
  const names = missing.flatMap((field) =>
    field === 'rest' || field === 'everything' ? [] : fieldNames[field],
  );
  return names.length === 0 ? 'Only one line' : `No ${listWords(names)}`;
}

function listWords(words: string[]): string {
  return words.length > 1 ? `${words.slice(0, -1).join(', ')} or ${words.at(-1)}` : words.join();
}

function listCharacters(characters: string[]): string {
  const shown = characters.slice(0, charactersShown).map((character) => character.trim() || 'space');
  const more = characters.length - shown.length;
  return shown.join(' ') + (more > 0 ? ` and ${more} more` : '');
}
