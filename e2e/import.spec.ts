import { expect, test, type Page } from '@playwright/test';

const cells = [
  ['Name', 'Street', 'City', 'State', 'Zip'],
  ['The Example Family', '12 Sample Street', 'Testville', 'OR', '00123'],
  ['Barnaby Notreal', '618 Figment Road', 'Dreamfield', 'OH', '00890'],
];
const spreadsheet = cells.map((row) => row.join('\t')).join('\n');

const list = (page: Page) => page.getByRole('region', { name: 'Mailing list' });
const rows = (page: Page) => list(page).getByRole('listitem');

/** Puts text on the clipboard, then pastes it as the user would. */
async function paste(page: Page, text: string) {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.evaluate((value) => navigator.clipboard.writeText(value), text);
  await expect(page.getByRole('textbox', { name: 'Addresses' })).toBeFocused();
  await page.keyboard.press('ControlOrMeta+V');
}

async function dropFile(page: Page, name: string, contents: string) {
  const transfer = await page.evaluateHandle(
    ([fileName, text]) => {
      const data = new DataTransfer();
      data.items.add(new File([text!], fileName!));
      return data;
    },
    [name, contents],
  );
  await page.locator('body').dispatchEvent('dragover', { dataTransfer: transfer });
  await page.locator('body').dispatchEvent('drop', { dataTransfer: transfer });
}

test('imports pasted cells with only the keyboard, correcting a column on the way', async ({
  page,
}) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Import your addresses' }).press('Enter');
  await paste(page, spreadsheet);

  const dialog = page.getByRole('dialog', { name: 'Check your addresses' });
  await expect(dialog.getByRole('status')).toHaveText('Found 2 recipients in columns separated by tabs.');
  const printed = dialog.getByRole('region', { name: 'How they’ll print' }).getByRole('listitem');
  await expect(printed.first()).toHaveText('The Example Family12 Sample StreetTestville, OR 00123');

  await dialog.getByRole('combobox', { name: /^Zip/ }).focus();
  await page.keyboard.type('Don’t use');
  await expect(printed.first()).toHaveText('The Example Family12 Sample StreetTestville, OR');
  await dialog.getByRole('combobox', { name: /^Zip/ }).selectOption('Zip');
  await dialog.getByLabel('Header row').selectOption({ label: 'None, every row is a recipient' });
  await expect(dialog.getByRole('status')).toContainText('Found 3 recipients');
  await dialog.getByLabel('Header row').selectOption({ index: 1 });

  await dialog.getByRole('button', { name: 'Import 2 recipients' }).press('Enter');
  await expect(rows(page)).toHaveText([/The Example Family/, /Barnaby Notreal.*00890/]);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Import a new list' })).toBeFocused();
});

test('replaces the mailing list only after confirmation, and remembers ready-made lines', async ({
  page,
}) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Try it with sample addresses' }).click();
  const format = page.getByRole('combobox', { name: 'Printing on' });
  const returnAddress = page.getByRole('textbox', { name: 'Your name and address' });
  await format.selectOption('no10');
  await returnAddress.fill('Imogen Pretend\n3 Fictional Row');
  await page.getByLabel('Font').selectOption('eb-garamond');
  await page.getByLabel('Size').fill('16');
  await page.getByLabel('Center').press('Space');
  await page.getByLabel('Blue').press('Space');
  const open = page.getByRole('button', { name: 'Import a new list' });
  await open.click();
  await paste(page, 'Wren Invented\n9 Hypothetical Hill\nSupposeburg, WA 00345');
  await page.getByRole('button', { name: 'Import 1 recipient' }).click();

  const confirm = page.getByRole('dialog', { name: 'Replace your mailing list?' });
  await confirm.getByRole('button', { name: 'Cancel' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(open).toBeFocused();
  await expect(rows(page)).toHaveCount(8);

  await open.click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Import 1 recipient' }).click();
  await confirm.getByRole('button', { name: 'Replace list' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.reload();
  await expect(rows(page)).toHaveText([/^Wren Invented9 Hypothetical Hill, Supposeburg, WA 00345/]);
  await expect(format).toHaveValue('no10');
  await expect(returnAddress).toHaveValue('Imogen Pretend\n3 Fictional Row');
  await expect(page.getByLabel('Font')).toHaveValue('eb-garamond');
  await expect(page.getByLabel('Size')).toHaveValue('16');
  await expect(page.getByLabel('Center')).toBeChecked();
  await expect(page.getByLabel('Blue')).toBeChecked();
});

test('imports chosen and dropped files', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Import your addresses' }).click();
  const choosing = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose a file' }).click();
  // As Excel on Windows saves it, rather than in UTF-8.
  const buffer = Buffer.from('Zoë Fictícia,2201 Make-Believe Blvd,Inventia,CA,00234\r\n', 'latin1');
  await (await choosing).setFiles({ name: 'list.csv', mimeType: 'text/csv', buffer });
  await page.getByRole('button', { name: 'Import 1 recipient' }).click();
  await expect(rows(page)).toHaveText([/^Zoë Fictícia/]);

  await dropFile(page, 'list.tsv', spreadsheet);
  await page.getByRole('button', { name: 'Import 2 recipients' }).click();
  await page.getByRole('button', { name: 'Replace list' }).click();
  await expect(rows(page)).toHaveCount(2);
});

test('explains what is wrong with an unusable text or file, and keeps the mailing list', async ({
  page,
}) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Try it with sample addresses' }).click();
  await page.getByRole('button', { name: 'Import a new list' }).click();
  await paste(page, 'Hello there');
  await expect(page.getByRole('alert')).toContainText('No addresses found');

  await dropFile(page, 'list.xlsx', 'PK\u0003\u0004\u0000\u0000');
  await expect(page.getByRole('alert')).toContainText('save or download the list as CSV');

  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(rows(page)).toHaveCount(8);
});
