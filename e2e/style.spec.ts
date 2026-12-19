import { expect, test, type Page } from '@playwright/test';

const fontFiles = (urls: string[]) =>
  urls.flatMap((url) => /([^/]+)-Regular[^/]*\.ttf$/.exec(url)?.[1] ?? []);

async function expectDefaultStyle(page: Page) {
  await expect(page.getByLabel('Font')).toHaveValue('poppins');
  await expect(page.getByLabel('Size')).toHaveValue('14');
  await expect(page.getByLabel('Left')).toBeChecked();
  await expect(page.getByLabel('Black')).toBeChecked();
}

async function expectChosenStyle(page: Page) {
  await expect(page.getByLabel('Font')).toHaveValue('eb-garamond');
  await expect(page.getByLabel('Size')).toHaveValue('16');
  await expect(page.getByLabel('Center')).toBeChecked();
  await expect(page.getByLabel('Blue')).toBeChecked();
}

const firstLine = (page: Page) =>
  page.getByRole('region', { name: 'Preview' }).getByRole('img').locator('path').first();

test('styles the text by keyboard, and remembers it until reset or cleared', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));

  await page.goto('./');
  await page.getByRole('button', { name: 'Try it with sample addresses' }).press('Enter');
  await expectDefaultStyle(page);
  const defaultOutline = await firstLine(page).getAttribute('d');
  // Only the font in use is downloaded.
  expect(new Set(fontFiles(requests))).toEqual(new Set(['Poppins']));

  await page.getByLabel('Font').focus();
  await page.keyboard.type('EB');
  await page.getByLabel('Size').press('ArrowRight');
  await page.getByLabel('Size').press('ArrowRight');
  await page.getByLabel('Left').press('ArrowRight');
  await page.getByLabel('Black').press('ArrowRight');
  await expectChosenStyle(page);
  await expect(firstLine(page)).toHaveAttribute('fill', '#1f3b6d');
  await expect(firstLine(page)).not.toHaveAttribute('d', defaultOutline!);
  await expect(page.getByRole('button', { name: 'Download PDF' })).toBeEnabled();
  expect(new Set(fontFiles(requests))).toEqual(new Set(['Poppins', 'EBGaramond']));
  const styledOutline = await firstLine(page).getAttribute('d');

  await page.reload();
  await expectChosenStyle(page);
  await expect(firstLine(page)).toHaveAttribute('d', styledOutline!);

  await page.getByRole('button', { name: 'Reset style' }).press('Enter');
  await expectDefaultStyle(page);
  await expect(firstLine(page)).toHaveAttribute('d', defaultOutline!);

  await page.getByLabel('Custom ink color').fill('#a0522d');
  await expect(firstLine(page)).toHaveAttribute('fill', '#a0522d');

  await page.getByRole('button', { name: 'Clear my data' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Clear my data' }).click();
  await page.getByRole('button', { name: 'Try it with sample addresses' }).click();
  await expectDefaultStyle(page);
});

test('keeps what it can read of a stored style, and warns about text that doesn’t fit', async ({
  page,
}) => {
  const name = 'The Extraordinarily Long-Winded Household '.repeat(3).trim();
  const recipient = { address: '12 Sample Street', address2: '', city: 'Testville', state: 'OR', zip: '00123' };
  const stored = {
    version: 1,
    sections: {
      mailingList: [
        { ...recipient, id: 'long', name },
        { ...recipient, id: 'short', name: 'The Example Family' },
      ],
      envelopeStyle: { font: 'no-such-font', size: 900, align: 'center', color: 'red' },
    },
  };
  await page.addInitScript((text) => localStorage.setItem('addressed', text), JSON.stringify(stored));
  await page.goto('./');
  await expect(page.getByLabel('Font')).toHaveValue('poppins');
  await expect(page.getByLabel('Size')).toHaveValue('14');
  await expect(page.getByLabel('Center')).toBeChecked();
  await expect(page.getByLabel('Black')).toBeChecked();

  const preview = page.getByRole('region', { name: 'Preview' });
  const warning = preview.getByText('This address doesn’t fit');
  await expect(warning).toBeVisible();
  await expect(warning).toContainText(name);
  await expect(preview.getByRole('status')).toHaveText('Envelope 1 of 2');
  await preview.getByRole('button', { name: 'Next' }).click();
  await expect(warning).toBeHidden();
});

test('keeps the style when a new mailing list is loaded', async ({ page }) => {
  const envelopeStyle = { font: 'caveat', size: 20, align: 'center', color: '#1f3b6d' };
  const stored = { version: 1, sections: { envelopeStyle } };
  await page.addInitScript((text) => localStorage.setItem('addressed', text), JSON.stringify(stored));
  await page.goto('./');
  await page.getByRole('button', { name: 'Try it with sample addresses' }).click();
  await expect(page.getByLabel('Font')).toHaveValue('caveat');
  await expect(page.getByLabel('Size')).toHaveValue('20');
  await expect(page.getByLabel('Center')).toBeChecked();
  await expect(firstLine(page)).toHaveAttribute('fill', '#1f3b6d');
});

test('never prints in the previous font when the chosen one can’t be loaded', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Try it with sample addresses' }).click();
  await page.route('**/Caveat-Regular*.ttf', (route) => route.abort());
  await page.getByLabel('Font').selectOption('Caveat');
  await expect(page.getByRole('alert')).toContainText('Caveat couldn’t be loaded');
  const download = page.getByRole('button', { name: 'Download PDF' });
  await expect(download).toBeDisabled();

  await page.unroute('**/Caveat-Regular*.ttf');
  await page.getByRole('button', { name: 'try again' }).click();
  await expect(page.getByRole('alert')).toBeHidden();
  await expect(download).toBeEnabled();
});
