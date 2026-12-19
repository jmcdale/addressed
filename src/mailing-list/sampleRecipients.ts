import type { Recipient } from '../core/recipient';

/** Invented households at invented addresses. */
export const sampleRecipients: Recipient[] = [
  ['The Example Family', '12 Sample Street', '', 'Testville', 'OR', '00123'],
  ['Marigold & Otto Placeholder', '480 Imaginary Avenue', 'Apartment 3B', 'Fableton', 'VT', '00456'],
  ['Dr. Juniper Madeup', '7 Nowhere Lane', '', 'Pretend Falls', 'MN', '00789'],
  ['Zoë Fictícia', '2201 Make-Believe Boulevard', 'Suite 900', 'Inventia', 'CA', '00234'],
  ['The Storybook Household', '35 Once Upon Court', '', 'Taleborough', 'ME', '00567'],
  ['Barnaby Notreal', '618 Figment Road', '', 'Dreamfield', 'OH', '00890'],
  ['Wren & Alder Invented', '9 Hypothetical Hill', 'Unit 12', 'Supposeburg', 'WA', '00345'],
  ['Grandma Pretendsworth', '1 Cozy Cottage Way', '', 'Little Notion', 'NH', '00678'],
].map(([name = '', address = '', address2 = '', city = '', state = '', zip = ''], index) => ({
  id: `sample-${index + 1}`,
  name,
  address,
  address2,
  city,
  state,
  zip,
}));
