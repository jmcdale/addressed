import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';

async function openSampleList(page: Page) {
  await page.goto('./');
  await page.getByRole('button', { name: 'Try it with sample addresses' }).press('Enter');
}

const printPanel = (page: Page) => page.getByRole('region', { name: 'Print' });
const format = (page: Page) => page.getByRole('combobox', { name: 'Printing on' });
const picture = (page: Page) => page.getByRole('region', { name: 'Preview' }).getByRole('img');

test('prints on the chosen envelope with a return address, and remembers both', async ({ page }) => {
  await openSampleList(page);
  await expect(format(page)).toHaveValue('a7');
  await expect(printPanel(page)).toContainText('A7 envelope, 7.25 × 5.25 in');

  await format(page).focus();
  await page.keyboard.type('#10');
  await expect(printPanel(page)).toContainText('#10 envelope, 9.5 × 4.125 in');

  await page.keyboard.press('Tab');
  await expect(page.getByRole('textbox', { name: 'Your name and address' })).toBeFocused();
  await page.keyboard.type('Imogen Pretend\n3 Fictional Row');
  await expect(picture(page)).toHaveAccessibleName(
    /^The Example Family, .*, Imogen Pretend, 3 Fictional Row$/,
  );

  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF' }).press('Enter');
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('addressed-no10.pdf');
  const pdf = await PDFDocument.load(await readFile(await download.path()));
  expect(pdf.getPage(0).getSize()).toEqual({ width: 684, height: 297 });

  await page.reload();
  await expect(format(page)).toHaveValue('no10');
  await expect(picture(page)).toHaveAccessibleName(/Imogen Pretend/);

  await page.getByRole('button', { name: 'Clear my data' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Clear my data' }).click();
  await page.getByRole('button', { name: 'Try it with sample addresses' }).click();
  await expect(format(page)).toHaveValue('a7');
  await expect(page.getByRole('textbox', { name: 'Your name and address' })).toHaveValue('');
});

test('only prints a custom envelope within the limits', async ({ page }) => {
  await openSampleList(page);
  await format(page).focus();
  await page.keyboard.type('Custom');
  const width = page.getByRole('textbox', { name: 'Width in inches' });
  const height = page.getByRole('textbox', { name: 'Height in inches' });
  const downloadButton = page.getByRole('button', { name: 'Download PDF' });
  let downloads = 0;
  page.on('download', () => downloads++);

  for (const unusable of ['', 'wide', '4.99', '13.01', '-7', '1e1', '0x8']) {
    await width.fill(unusable);
    await expect(width).toHaveAccessibleDescription('Enter a number from 5 to 13');
    await expect(width).toHaveAttribute('aria-invalid', 'true');
    await expect(downloadButton).toHaveAttribute('aria-disabled', 'true');
  }
  await expect(picture(page)).toBeHidden();
  await downloadButton.press('Enter');
  await expect(downloadButton).toHaveAccessibleDescription('Correct the envelope size to download.');

  // What was typed is kept, even while it can't be used.
  await page.reload();
  await expect(width).toHaveValue('0x8');
  await width.fill('13');
  await height.fill('3.4');
  await expect(height).toHaveAccessibleDescription('Enter a number from 3.5 to 10');
  await height.fill('3.5');
  await expect(printPanel(page)).toContainText('Custom envelope, 13 × 3.5 in');
  expect(downloads).toBe(0);

  const downloading = page.waitForEvent('download');
  await downloadButton.press('Enter');
  const pdf = await PDFDocument.load(await readFile(await (await downloading).path()));
  expect(pdf.getPage(0).getSize()).toEqual({ width: 936, height: 252 });
});

test('keeps the format and return address when a new list is loaded', async ({ page }) => {
  const sections = {
    format: { formatId: 'a2', customWidth: '6' },
    returnAddress: 'Imogen Pretend',
  };
  await page.addInitScript(
    (record) => localStorage.setItem('addressed', record),
    JSON.stringify({ version: 1, sections }),
  );
  await openSampleList(page);
  await expect(printPanel(page)).toContainText('A2 envelope, 5.75 × 4.375 in');
  await expect(picture(page)).toHaveAccessibleName(/Imogen Pretend$/);
});

test('falls back to A7 when the stored format is unknown', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'addressed',
      JSON.stringify({ version: 1, sections: { format: { formatId: 'parchment' }, returnAddress: 5 } }),
    ),
  );
  await openSampleList(page);
  await expect(format(page)).toHaveValue('a7');
});
