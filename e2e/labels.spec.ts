import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';

const household = { address: '12 Sample Street', address2: '', city: 'Testville', state: 'OR', zip: '00123' };
const mailingList = Array.from({ length: 35 }, (_, index) => ({
  ...household,
  id: `r${index + 1}`,
  name: `Example Family ${index + 1}`,
}));

/** Opens the app as if this had been stored on an earlier visit. */
async function openWithStored(page: Page, sections: object) {
  await page.goto('./');
  await page.evaluate(
    (record) => localStorage.setItem('addressed', record),
    JSON.stringify({ version: 1, sections }),
  );
  await page.reload();
}

const preview = (page: Page) => page.getByRole('region', { name: 'Preview' });
const printPanel = (page: Page) => page.getByRole('region', { name: 'Print' });
const format = (page: Page) => page.getByRole('combobox', { name: 'Printing on' });
const label = (page: Page, name: string) => preview(page).getByRole('radio', { name, exact: true });

async function download(page: Page) {
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF' }).press('Enter');
  const file = await downloading;
  const pdf = await PDFDocument.load(await readFile(await file.path()));
  return { name: file.suggestedFilename(), sizes: pdf.getPages().map((sheet) => sheet.getSize()) };
}

async function clearMyData(page: Page) {
  await page.getByRole('button', { name: 'Clear my data' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Clear my data' }).click();
  await page.getByRole('button', { name: 'Try it with sample addresses' }).click();
}

test('prints label sheets from the start label chosen by keyboard, and remembers it', async ({ page }) => {
  await openWithStored(page, { mailingList });
  await format(page).focus();
  await page.keyboard.type('Avery');
  await expect(printPanel(page)).toContainText('Letter, 8.5 × 11 in');
  await expect(printPanel(page)).toContainText('35 labels on 2 sheets');

  await label(page, 'Label 1, Example Family 1').focus();
  await page.keyboard.press('ArrowDown');
  await expect(label(page, 'Label 4, Example Family 1')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(label(page, 'Label 5, Example Family 1')).toBeChecked();
  await expect(label(page, 'Label 5, Example Family 1')).toBeFocused();
  await expect(label(page, 'Label 4, blank')).toBeVisible();
  await expect(preview(page)).toContainText('Labels 1 to 4 stay blank');

  await preview(page).getByRole('button', { name: 'Next' }).press('Enter');
  await expect(preview(page).getByRole('status')).toHaveText('Sheet 2 of 2');
  await expect(preview(page).getByRole('img')).toHaveAccessibleName(/^Example Family 27, /);
  expect(await download(page)).toEqual({
    name: 'addressed-avery5160.pdf',
    sizes: Array(2).fill({ width: 612, height: 792 }),
  });

  await page.reload();
  await expect(format(page)).toHaveValue('avery5160');
  await preview(page).getByRole('button', { name: 'Previous' }).click();
  await expect(label(page, 'Label 5, Example Family 1')).toBeChecked();

  await preview(page).getByRole('button', { name: 'Use a full sheet' }).click();
  await expect(label(page, 'Label 1, Example Family 1')).toBeChecked();

  await label(page, 'Label 30, Example Family 30').click();
  await expect(printPanel(page)).toContainText('35 labels on 3 sheets');
  // The sheet that was clicked stays in view.
  await expect(preview(page).getByRole('status')).toHaveText('Sheet 1 of 3');

  await clearMyData(page);
  await expect(format(page)).toHaveValue('a7');
  await format(page).selectOption('avery5160');
  await expect(label(page, 'Label 1, The Example Family')).toBeChecked();
});

test('asks for a return address, then fills a sheet with it', async ({ page }) => {
  await openWithStored(page, { mailingList, format: { formatId: 'avery5160' }, labelSheet: { startLabel: 4 } });
  const address = page.getByRole('textbox', { name: 'Your name and address' });
  await expect(address).toBeHidden();
  await page.getByRole('radio', { name: 'My return address on every label' }).press('Space');
  const button = page.getByRole('button', { name: 'Download PDF' });
  await expect(button).toBeDisabled();
  await expect(button).toHaveAccessibleDescription('Enter your return address to download.');

  await preview(page).getByRole('button', { name: 'Enter your return address' }).press('Enter');
  await expect(address).toBeFocused();
  await expect(address).toBeInViewport({ ratio: 0.9 });
  await page.keyboard.type('Imogen Pretend\n3 Fictional Row');
  await expect(printPanel(page)).toContainText('27 labels on 1 sheet');
  await expect(label(page, 'Label 3, blank')).toBeVisible();
  await expect(label(page, 'Label 30, Imogen Pretend')).toBeVisible();
  expect((await download(page)).sizes).toHaveLength(1);

  await page.reload();
  await expect(label(page, 'Label 4, Imogen Pretend')).toBeChecked();
});

test('keeps separate styles for envelopes and labels', async ({ page }) => {
  await openWithStored(page, { mailingList });
  const font = page.getByRole('combobox', { name: 'Font' });
  const size = page.getByRole('slider', { name: 'Size' });
  await size.fill('20');
  await format(page).selectOption('avery5160');
  await expect(font).toHaveValue('arimo');
  await expect(size).toHaveValue('10');
  await font.selectOption('caveat');
  await size.fill('12');

  await format(page).selectOption('a7');
  await expect(font).toHaveValue('poppins');
  await expect(size).toHaveValue('20');
  await format(page).selectOption('avery5160');
  await expect(font).toHaveValue('caveat');
  await page.getByRole('button', { name: 'Reset style' }).click();
  await expect(font).toHaveValue('arimo');
  await expect(size).toHaveValue('10');
  await format(page).selectOption('a7');
  await expect(size).toHaveValue('20');
});

test('keeps the label sheet choices when a new list is loaded, and ignores unusable ones', async ({ page }) => {
  const sheet = { format: { formatId: 'avery5160' }, labelSheet: { content: 'recipients', startLabel: 7 } };
  await openWithStored(page, sheet);
  await page.getByRole('button', { name: 'Try it with sample addresses' }).click();
  await expect(label(page, 'Label 7, The Example Family')).toBeChecked();
  await page.getByRole('button', { name: 'Import a new list' }).click();
  await page.getByRole('textbox', { name: 'Addresses' }).fill('Wren Invented\n9 Hypothetical Hill\nSupposeburg, WA 00345');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Import 1 recipient' }).click();
  await page.getByRole('button', { name: 'Replace list' }).click();
  await expect(label(page, 'Label 7, Wren Invented')).toBeChecked();
  await expect(printPanel(page)).toContainText('1 label on 1 sheet');

  await openWithStored(page, { ...sheet, mailingList, labelSheet: { content: 5, startLabel: 31 } });
  await expect(label(page, 'Label 1, Example Family 1')).toBeChecked();
});

test('label sheets work on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openWithStored(page, { mailingList, format: { formatId: 'avery5160' } });
  const last = label(page, 'Label 30, Example Family 30');
  const { width, height } = (await last.boundingBox())!;
  expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
  await last.click();
  await expect(label(page, 'Label 30, Example Family 1')).toBeChecked();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
