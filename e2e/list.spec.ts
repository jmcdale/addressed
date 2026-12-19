import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import { openSampleList, openWithStored } from './helpers';

const list = (page: Page) => page.getByRole('region', { name: 'Mailing list' });
const rows = (page: Page) => list(page).getByRole('listitem');
const preview = (page: Page) => page.getByRole('region', { name: 'Preview' });
const print = (page: Page) => page.getByRole('region', { name: 'Print', exact: true });

async function download(page: Page, name: string) {
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name }).click();
  return readFile(await (await downloading).path());
}

const pageCount = async (page: Page) =>
  (await PDFDocument.load(await download(page, 'Download PDF'))).getPageCount();

test('fixes, skips and resumes with the keyboard, and remembers it all', async ({ page }) => {
  await openSampleList(page);
  await list(page).getByRole('button', { name: 'Edit The Example Family' }).press('Enter');
  const name = list(page).getByRole('textbox', { name: 'Name' });
  await expect(name).toBeFocused();
  await name.fill('The  Sample Family');
  await expect(preview(page).getByRole('img', { name: /^The Sample Family/ })).toBeVisible();
  await name.press('Enter');
  await expect(list(page).getByRole('button', { name: 'Edit The Sample Family' })).toBeFocused();

  // Escape puts everything back.
  await page.keyboard.press('Enter');
  await list(page).getByRole('textbox', { name: 'Zip' }).fill('99999');
  await page.keyboard.press('Escape');
  await expect(rows(page).first()).toContainText('00123');

  const barnaby = list(page).getByRole('checkbox', { name: 'Print Barnaby Notreal' });
  await list(page).getByRole('checkbox', { name: 'Print Dr. Juniper Madeup' }).press('Space');
  await barnaby.press('Space');
  await expect(list(page).getByText('6 of 8 to print')).toBeVisible();

  await list(page).getByRole('button', { name: 'Start from here: Zoë Fictícia' }).press('Enter');
  await expect(list(page).getByRole('button', { name: 'Go back to everyone' })).toBeFocused();
  await expect(print(page)).toContainText('Starting from Zoë Fictícia, 4 of 8');
  await expect(list(page).getByText('4 of 8 to print')).toBeVisible();
  await expect(preview(page).getByRole('status')).toHaveText('Envelope 1 of 4');
  expect(await pageCount(page)).toBe(4);

  await page.reload();
  await expect(rows(page).first()).toContainText('The Sample Family');
  await expect(barnaby).not.toBeChecked();
  await expect(print(page)).toContainText('Starting from Zoë Fictícia, 4 of 8');

  await print(page).getByRole('button', { name: 'Go back to everyone' }).press('Enter');
  await expect(page.getByRole('button', { name: 'Download PDF' })).toBeFocused();
  await expect(list(page).getByText('6 of 8 to print')).toBeVisible();
  await expect(barnaby).not.toBeChecked();
});

for (const [how, options] of [
  ['mouse', { viewport: { width: 1440, height: 900 } }],
  ['touch', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }],
] as const) {
  test.describe(`by ${how}`, () => {
    test.use(options);

    test('starts from any row in one go, without selecting it first', async ({ page }) => {
      await openSampleList(page);
      const press = (name: string) => {
        const button = list(page).getByRole('button', { name });
        return how === 'mouse' ? button.click() : button.tap();
      };
      await expect(rows(page)).toHaveCount(8);
      for (const row of await rows(page).all()) {
        const action = row.getByRole('button', { name: /^Start from here/ });
        await expect(action).toHaveCSS('opacity', '1');
        const { width, height } = (await action.boundingBox())!;
        expect(Math.min(width, height)).toBeGreaterThanOrEqual(24);
      }
      await press('Start from here: Dr. Juniper Madeup');
      await expect(print(page)).toContainText('Starting from Dr. Juniper Madeup, 3 of 8');
      await press('Start from here: Zoë Fictícia');
      await expect(print(page)).toContainText('Starting from Zoë Fictícia, 4 of 8');

      // The rest of a row only selects it.
      const other = list(page).getByRole('button', { name: /^Barnaby Notreal/ });
      await (how === 'mouse' ? other.click() : other.tap());
      await expect(print(page)).toContainText('Starting from Zoë Fictícia, 4 of 8');
      await press('Go back to everyone');
      await expect(list(page).getByText('8 of 8 to print')).toBeVisible();
    });
  });
}

test('searches without changing the PDF, and reveals a row the search hides', async ({ page }) => {
  await openSampleList(page);
  await list(page).getByRole('button', { name: 'Start from here: Dr. Juniper Madeup' }).press('Enter');
  const search = list(page).getByRole('searchbox');
  await search.fill('zoe inventia');
  await expect(rows(page)).toHaveText([/^Zoë Fictícia/]);
  await expect(list(page).getByText('Showing 1 of 8.')).toBeVisible();
  expect(await pageCount(page)).toBe(6);

  await print(page).getByRole('button', { name: 'Dr. Juniper Madeup' }).click();
  await expect(list(page).getByRole('button', { name: /^Dr. Juniper Madeup/ })).toBeFocused();
  await expect(search).toHaveValue('');
  await expect(rows(page)).toHaveCount(8);
});

test('explains why there is nobody to print', async ({ page }) => {
  await openSampleList(page);
  await list(page).getByRole('button', { name: 'Start from here: Grandma' }).press('Enter');
  await list(page).getByRole('checkbox', { name: 'Print Grandma Pretendsworth' }).press('Space');
  await expect(print(page)).toContainText('everyone from the start point on is skipped');
  await expect(preview(page).getByRole('status')).toHaveText('Not in the PDF');
  const button = page.getByRole('button', { name: 'Download PDF' });
  await expect(button).toHaveAttribute('aria-disabled', 'true');
  await expect(button).toHaveAccessibleDescription(/nobody to print/);

  await print(page).getByRole('button', { name: 'Go back to everyone' }).click();
  await expect(button).toHaveAttribute('aria-disabled', 'false');
  await preview(page).getByRole('button', { name: 'Previous' }).click();
  await expect(preview(page).getByRole('status')).toHaveText('Envelope 7 of 7');
});

test('exports inline fixes, and importing them clears the start point and skips', async ({
  page,
}) => {
  await openSampleList(page);
  await list(page).getByRole('button', { name: 'Edit The Example Family' }).click();
  await list(page).getByRole('textbox', { name: 'Address', exact: true }).fill('14 "Sample" Street, Rear');
  await list(page).getByRole('checkbox', { name: 'Print Zoë Fictícia' }).click();
  await list(page).getByRole('button', { name: 'Start from here: Dr. Juniper Madeup' }).press('Enter');
  const csv = await download(page, 'Export CSV');

  await page.getByRole('button', { name: 'Import a new list' }).click();
  const choosing = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose a file' }).click();
  await (await choosing).setFiles({ name: 'list.csv', mimeType: 'text/csv', buffer: csv });
  await page.getByRole('button', { name: 'Import 8 recipients' }).click();
  await page.getByRole('button', { name: 'Replace list' }).click();
  await expect(list(page).getByText('8 of 8 to print')).toBeVisible();
  await expect(rows(page).first()).toContainText('14 "Sample" Street, Rear, Testville, OR 00123');
  await expect(print(page)).not.toContainText('Starting from');
});

test('edits ready-made lines', async ({ page }) => {
  const mailingList = [{ id: 'one', lines: ['Wren Invented', '9 Hypothetical Hill'] }];
  await openWithStored(page, { mailingList, startPoint: 'gone' });
  await expect(list(page).getByText('1 of 1 to print')).toBeVisible();
  await expect(print(page)).not.toContainText('Starting from');
  await list(page).getByRole('button', { name: 'Edit Wren Invented' }).click();
  await list(page).getByRole('textbox', { name: 'Address, as printed' }).press('End');
  await page.keyboard.type(' & Co\nUnit 12');
  await expect(
    preview(page).getByRole('img', { name: 'Wren Invented & Co, Unit 12, 9 Hypothetical Hill' }),
  ).toBeVisible();
});

test('leaves the same people out of label sheets, but not out of return address sheets', async ({
  page,
}) => {
  await openSampleList(page);
  await page.getByRole('combobox', { name: 'Printing on' }).selectOption('avery5160');
  await preview(page).getByRole('radio', { name: /^Label 3,/ }).click();
  await list(page).getByRole('checkbox', { name: 'Print Zoë Fictícia' }).click();
  await list(page).getByRole('button', { name: 'Start from here: Dr. Juniper Madeup' }).press('Enter');
  await expect(print(page)).toContainText('5 labels on 1 sheet');
  await expect(preview(page).getByRole('radio', { name: 'Label 3, Dr. Juniper Madeup' })).toBeVisible();
  await expect(preview(page).getByRole('radio', { name: 'Label 4, The Storybook Household' })).toBeVisible();

  // Choosing someone who is left out still shows the sheet.
  await list(page).getByRole('button', { name: /^Zoë Fictícia/ }).click();
  await expect(preview(page).getByRole('status')).toHaveText('Sheet 1 of 1');

  await page.getByRole('radio', { name: 'My return address on every label' }).press('Space');
  await page.getByRole('textbox', { name: 'Your name and address' }).fill('Imogen Pretend');
  await expect(print(page)).toContainText('28 labels on 1 sheet');
  await expect(print(page)).not.toContainText('Starting from');
  await expect(list(page).getByText('Not printed now')).toBeVisible();
});
