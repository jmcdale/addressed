import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { openSampleList, openWithStored } from './helpers';

const person = (id: string, name: string, changes = {}) => ({
  id, name, address: `${id} Sample Street`, address2: '', city: 'Testville', state: 'OR', zip: '00123', ...changes,
});
const mailingList = [
  person('1', 'The Example Family'),
  person('2', 'Barnaby Notreal', { skipped: true }),
  person('3', 'Juniper 李 Madeup'),
  person('4', 'Wren Invented', { zip: '' }),
  person('3', 'Otto Placeholder', { id: '5' }),
];
const loadingGuides = { a7: { arrowSide: 'other', arrowEdge: 'left' } };
const cells = 'Name\tStreet\tCity\tState\tZip\tPhone\nThe Example Family\t12 Sample Street\tTestville\tOR\t00123\t555-0100';

const press = (page: Page, name: string | RegExp) => page.getByRole('button', { name }).first().click();
const importText = async (page: Page, text: string) => {
  await page.getByRole('textbox', { name: 'Addresses' }).fill(text);
  await press(page, 'Continue');
};

interface State {
  stored?: object;
  open?: (page: Page) => Promise<void>;
}

const states: Record<string, State> = {
  'the welcome screen': {},
  'importing': { open: (page) => press(page, 'Import your addresses') },
  'an import that fails': {
    async open(page) {
      await press(page, 'Import your addresses');
      await importText(page, 'Hello there');
      await expect(page.getByRole('alert')).toBeVisible();
    },
  },
  'checking an import': {
    async open(page) {
      await press(page, 'Import your addresses');
      await importText(page, cells);
      await expect(page.getByRole('heading', { name: 'Check your addresses' })).toBeVisible();
    },
  },
  'replacing the list': {
    stored: { mailingList },
    async open(page) {
      await press(page, 'Import a new list');
      await importText(page, cells);
      await press(page, 'Import 1 recipient');
      await expect(page.getByRole('heading', { name: 'Replace your mailing list?' })).toBeVisible();
    },
  },
  'envelopes, with a start point, warnings and a loading guide': {
    stored: { mailingList, startPoint: '3', previewRecipient: '3', loadingGuides, returnAddress: 'Imogen Pretend', printerNudges: { a7: { right: 0.1, up: 0 } } },
    async open(page) {
      await press(page, /to check$/);
      await page.getByText('Advanced').click();
    },
  },
  'zip codes to fix': {
    stored: { mailingList: [person('6', 'Ana Pretend', { zip: '0123' }), person('7', 'Bo Madeup', { zip: '0456' })], previewRecipient: '6' },
    open: (page) => press(page, /to check$/),
  },
  'editing a recipient': { stored: { mailingList }, open: (page) => press(page, 'Edit The Example Family') },
  'a skipped recipient': { stored: { mailingList, previewRecipient: '2' } },
  'nobody to print': { stored: { mailingList: [mailingList[1]] } },
  'a size that can’t be used': { stored: { mailingList, format: { formatId: 'custom', customWidth: '99', customHeight: '5' } } },
  'labels': { stored: { mailingList, format: { formatId: 'avery5160' }, labelSheet: { content: 'recipients', startLabel: 5 } } },
  'return address labels': { stored: { mailingList, format: { formatId: 'avery5160' }, labelSheet: { content: 'returnAddress', startLabel: 1 } } },
  'clearing data': { stored: { mailingList }, open: (page) => press(page, 'Clear my data') },
  'the loading guide: printing': { stored: { mailingList }, open: (page) => press(page, 'Find out') },
  'the loading guide: which side': {
    stored: { mailingList },
    async open(page) {
      await press(page, 'Find out');
      await press(page, 'I have my test print');
      await page.getByRole('dialog').getByRole('button', { name: 'Next' }).click();
      await expect(page.getByRole('alert')).toBeVisible();
    },
  },
  'the loading guide: which edge, then the answer': {
    stored: { mailingList },
    async open(page) {
      await press(page, 'Find out');
      await press(page, 'I have my test print');
      await page.getByRole('radio', { name: 'No, the other side' }).check();
      await page.getByRole('dialog').getByRole('button', { name: 'Next' }).click();
      await expectAccessible(page);
      await page.getByRole('radio', { name: 'Left edge' }).check();
      await press(page, 'Show me how to load');
    },
  },
};

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html.slice(0, 160)).join(' | ')}`)).toEqual([]);
}

// Colors are checked as they end up, not halfway through a change.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

for (const [name, { stored, open }] of Object.entries(states)) {
  test(`passes the accessibility check: ${name}`, async ({ page }) => {
    await openWithStored(page, stored ?? {});
    await expect(page.getByRole('contentinfo')).toContainText('Addresses set in');
    await open?.(page);
    await expectAccessible(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await expectAccessible(page);
  });
}

test('has no motion when the user prefers less', async ({ page }) => {
  await openSampleList(page);
  const moving = await page.evaluate(() =>
    [...document.querySelectorAll('*')].filter((element) => {
      const { transitionDuration, animationName } = getComputedStyle(element);
      return /[1-9]/.test(transitionDuration) || animationName !== 'none';
    }).length,
  );
  expect(moving).toBe(0);
});
