import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';

async function openSampleList(page: Page) {
  await page.goto('./');
  await page.getByRole('button', { name: 'Try it with sample addresses' }).press('Enter');
}

/** Opens the app as if this had been stored on an earlier visit. */
async function openWithStored(page: Page, sections: object) {
  await page.addInitScript(
    (record) => localStorage.setItem('addressed', record),
    JSON.stringify({ version: 1, sections }),
  );
  await openSampleList(page);
}

const preview = (page: Page) => page.getByRole('region', { name: 'Preview' });
const format = (page: Page) => page.getByRole('combobox', { name: 'Printing on' });
const advanced = (page: Page) => page.getByRole('region', { name: 'Advanced' });
const slider = (page: Page, name: string) => advanced(page).getByRole('slider', { name });
const testPrint = (page: Page) => page.getByRole('button', { name: 'Download a one-page test print' });

test('downloads a one-page test print by keyboard', async ({ page }) => {
  await openSampleList(page);
  for (const [id, size] of [
    ['a7', { width: 522, height: 378 }],
    ['avery5160', { width: 612, height: 792 }],
  ] as const) {
    await format(page).selectOption(id);
    await expect(page.getByRole('button', { name: 'Download PDF' })).toBeEnabled();
    const downloading = page.waitForEvent('download');
    await testPrint(page).press('Enter');
    const file = await downloading;
    expect(file.suggestedFilename()).toBe(`addressed-${id}-test.pdf`);
    const pdf = await PDFDocument.load(await readFile(await file.path()));
    expect(pdf.getPages().map((sheet) => sheet.getSize())).toEqual([size]);
  }
});

test('has no test print while there is nothing to print', async ({ page }) => {
  await openWithStored(page, { format: { formatId: 'custom', customWidth: 'wide' } });
  let downloads = 0;
  page.on('download', () => downloads++);
  await expect(testPrint(page)).toBeDisabled();
  await testPrint(page).press('Enter');
  await page.getByRole('textbox', { name: 'Width in inches' }).fill('8');
  await expect(testPrint(page)).toBeEnabled();
  expect(downloads).toBe(0);
});

test('nudges each format on its own by keyboard, and remembers it', async ({ page }) => {
  await openSampleList(page);
  await expect(slider(page, 'Horizontal')).toBeHidden();
  await advanced(page).locator('summary').press('Enter');

  await slider(page, 'Horizontal').press('ArrowRight');
  await slider(page, 'Horizontal').press('ArrowRight');
  await slider(page, 'Vertical').press('ArrowLeft');
  await expect(slider(page, 'Horizontal')).toHaveAttribute('aria-valuetext', '0.02 inches right');
  await expect(slider(page, 'Vertical')).toHaveAttribute('aria-valuetext', '0.01 inches down');
  await expect(preview(page)).toContainText('moved 0.02 in right and 0.01 in down');

  await format(page).selectOption('avery5160');
  await expect(preview(page)).not.toContainText('moved');
  await slider(page, 'Vertical').press('End');
  await expect(preview(page)).toContainText('moved 0.25 in up');

  await page.reload();
  await expect(preview(page)).toContainText('moved 0.25 in up');
  await format(page).selectOption('a7');
  await expect(advanced(page)).toContainText('Printer nudge: 0.02 in right and 0.01 in down');
  await advanced(page).locator('summary').press('Enter');
  await advanced(page).getByRole('button', { name: 'Reset printer nudge' }).press('Enter');
  await expect(slider(page, 'Horizontal')).toHaveValue('0');
  await expect(preview(page)).not.toContainText('moved');

  await page.getByRole('button', { name: 'Clear my data' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Clear my data' }).click();
  await page.getByRole('button', { name: 'Try it with sample addresses' }).click();
  await format(page).selectOption('avery5160');
  await expect(preview(page)).not.toContainText('moved');
});

test('ignores a stored nudge that can’t be used', async ({ page }) => {
  await openWithStored(page, { printerNudges: { a7: { right: 9, up: 0.1 }, a6: 'up' } });
  await expect(preview(page)).toContainText('moved 0.1 in up');
  await format(page).selectOption('a6');
  await expect(preview(page)).not.toContainText('moved');
});

test('the test print and the nudge work on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openSampleList(page);
  await advanced(page).locator('summary').click();
  await slider(page, 'Horizontal').click({ position: { x: 5, y: 10 } });
  await expect(preview(page)).toContainText('in left');
  await expect(testPrint(page)).toBeEnabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
