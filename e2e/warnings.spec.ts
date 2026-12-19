import { expect, test, type Page } from '@playwright/test';

const person = (id: string, name: string, changes = {}) => ({
  id,
  name,
  address: `${id.charCodeAt(0)} Sample Street`,
  address2: '',
  city: 'Testville',
  state: 'OR',
  zip: '00123',
  ...changes,
});

/** Opens the app as if this had been stored on an earlier visit. */
async function openWithStored(page: Page, sections: object) {
  await page.goto('./');
  await page.evaluate(
    (record) => localStorage.setItem('addressed', record),
    JSON.stringify({ version: 1, sections }),
  );
  await page.reload();
}

const list = (page: Page) => page.getByRole('region', { name: 'Mailing list' });
const row = (page: Page, name: RegExp) => list(page).getByRole('button', { name });
const preview = (page: Page) => page.getByRole('region', { name: 'Preview' });
const print = (page: Page) => page.getByRole('region', { name: 'Print', exact: true });
const count = (page: Page, text: string) => print(page).getByText(text, { exact: true });

test('lists every warning, leads to its row by keyboard, and clears once fixed', async ({ page }) => {
  await openWithStored(page, {
    mailingList: [
      person('a', 'The Example Family'),
      person('b', 'Barnaby Notreal', { zip: '' }),
      person('c', 'Otto Placeholder', { address: '97 sample st.' }),
      person('d', 'Juniper 李 Madeup'),
      person('e', 'W'.repeat(120)),
    ],
  });
  await count(page, '4 warnings to check').press('Enter');
  await list(page).getByRole('searchbox').fill('example');
  await expect(list(page).getByRole('listitem')).toHaveCount(1);

  await print(page).getByRole('button', { name: /^Barnaby Notreal.*No zip code/ }).press('Enter');
  await expect(row(page, /^Barnaby Notreal \(has a warning\)/)).toBeFocused();
  await expect(preview(page)).toContainText('No zip code. Choose Edit');
  await list(page).getByRole('button', { name: 'Edit Barnaby Notreal' }).press('Enter');
  await list(page).getByRole('textbox', { name: 'Zip' }).fill('00456');
  await expect(count(page, '3 warnings to check')).toBeVisible();
  await expect(preview(page)).not.toContainText('No zip code');
  await page.keyboard.press('Enter');

  await print(page).getByRole('button', { name: /Same address as The Example Family/ }).press('Enter');
  await expect(row(page, /^Otto Placeholder/)).toBeFocused();
  await list(page).getByRole('checkbox', { name: 'Print Otto Placeholder' }).press('Space');
  await expect(count(page, '2 warnings to check')).toBeVisible();

  // Warnings never block the download, or crash it.
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF' }).press('Enter');
  expect((await downloading).suggestedFilename()).toBe('addressed-a7.pdf');

  await list(page).getByRole('checkbox', { name: /^Print WWW/ }).press('Space');
  await expect(count(page, '1 warning to check')).toBeVisible();
  await list(page).getByRole('checkbox', { name: 'Print Juniper' }).press('Space');
  await expect(print(page)).not.toContainText('to check');
});

test('follows the font, and warns about the return address beside its field', async ({ page }) => {
  await openWithStored(page, { mailingList: [person('a', 'Жанна Madeup')] });
  await expect(count(page, '1 warning to check')).toBeVisible();
  await page.getByRole('combobox', { name: 'Font' }).selectOption('montserrat');
  await expect(print(page)).not.toContainText('to check');

  const field = page.getByRole('textbox', { name: 'Your name and address' });
  await field.fill(`Imogen 李 ${'Pretend '.repeat(20)}`);
  await expect(field).toHaveAccessibleDescription(/Not in this font: 李.*Too long to fit/);
  await count(page, '2 warnings to check').press('Enter');
  await print(page).getByRole('button', { name: /^Imogen.*Too long to fit/ }).press('Enter');
  await expect(field).toBeFocused();
  await expect(field).toBeInViewport({ ratio: 0.9 });
  await field.fill('Imogen Pretend');
  await expect(print(page)).not.toContainText('to check');
});

test('stays calm with many warnings, also on a phone', async ({ page }) => {
  await openWithStored(page, {
    mailingList: Array.from({ length: 300 }, (_, index) =>
      person(`p${index}`, `Household 李 ${index}`, { address: `${index} Sample Street`, zip: '' }),
    ),
  });
  await count(page, '600 warnings to check').click();
  await expect(print(page).getByRole('listitem')).toHaveCount(10);
  await expect(page.getByRole('button', { name: 'Download PDF' })).toBeInViewport();
  await print(page).getByRole('button', { name: 'Show all 300' }).first().click();
  await expect(print(page).getByRole('listitem')).toHaveCount(305);

  await page.setViewportSize({ width: 390, height: 844 });
  await print(page).getByRole('button', { name: 'Show fewer' }).click();
  await print(page).getByRole('button', { name: /^Household 李 3/ }).first().click();
  await expect(row(page, /^Household 李 3 /)).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test('keeps the pager clear of the footer when one recipient has every warning', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const name = 'The Extraordinarily Long-Winded Household 李 '.repeat(3).trim();
  const household = { address: '12 Sample Street', zip: '' };
  await openWithStored(page, {
    mailingList: [person('a', 'The Example Family', household), person('b', name, household)],
    startPoint: 'b',
    previewRecipient: 'b',
  });
  await expect(count(page, '4 warnings to check')).toBeVisible();
  await expect(preview(page)).toContainText('above the start point');
  const pager = (await preview(page).getByRole('button', { name: 'Next' }).boundingBox())!;
  const footer = (await page.getByRole('contentinfo').boundingBox())!;
  expect(pager.y + pager.height).toBeLessThanOrEqual(footer.y);
});
