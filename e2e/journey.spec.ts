import { readFile } from 'node:fs/promises';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';

const spreadsheet = [
  ['Name', 'Street', 'Apt', 'City', 'State', 'Zip'],
  ['The Example Family', '12 Sample Street', '', 'Testville', 'OR', '00123'],
  ['Marigold Placeholder', '480 Imaginary Avenue', 'Apartment 7B', 'Sampleton', 'VT', '00456'],
  ['Barnaby Notreel', '618 Figment Road', '', 'Dreamfield', 'OH', '00890'],
  ['Zoë Fictícia', '2201 Make-Believe Boulevard', '', 'Inventia', 'CA', '00234'],
  ['Wren Invented', '9 Hypothetical Hill', 'Unit 12', 'Supposeburg', 'WA', '00345'],
]
  .map((cells) => cells.join('\t'))
  .join('\n');

// Includes what the part that works offline asks for.
test.use({ serviceWorkers: 'allow' });

test('a whole session with only the keyboard, from import to download, found again after a reload', async ({ page, context, baseURL }) => {
  const problems = watchForProblems(page);
  const requests: string[] = [];
  context.on('request', (request) => requests.push(request.url()));

  const list = page.getByRole('region', { name: 'Mailing list' });
  const print = page.getByRole('region', { name: 'Print', exact: true });
  const preview = page.getByRole('region', { name: 'Preview' });
  const dialog = page.getByRole('dialog');
  const button = (name: string, within: Page | Locator = page) => within.getByRole('button', { name });
  const key = (name: string) => page.keyboard.press(name);

  // Import
  await page.goto('./');
  await tabTo(page, button('Import your addresses'));
  await key('Enter');
  await expect(page.getByRole('textbox', { name: 'Addresses' })).toBeFocused();
  await paste(page, spreadsheet);
  await expect(dialog.getByRole('status')).toContainText('Found 5 recipients');
  await tabTo(page, button('Import 5 recipients'));
  await key('Enter');
  await expect(preview.getByRole('status')).toHaveText('Envelope 1 of 5');

  // Fix a row
  await tabTo(page, button('Edit Barnaby Notreel'));
  await key('Enter');
  await expect(list.getByRole('textbox', { name: 'Name' })).toBeFocused();
  await key('ControlOrMeta+A');
  await page.keyboard.type('Barnaby Notreal');
  await key('Enter');
  await expect(button('Edit Barnaby Notreal')).toBeFocused();

  // Skip a row
  await tabTo(page, list.getByRole('checkbox', { name: 'Print Zoë Fictícia' }));
  await key('Space');
  await expect(list.getByText('4 of 5 to print')).toBeVisible();

  // Start from a later row
  await tabTo(page, button('Start from here: Marigold Placeholder'));
  await key('Enter');
  await expect(print).toContainText('Starting from Marigold Placeholder, 2 of 5');
  await expect(list.getByText('3 of 5 to print')).toBeVisible();

  // Change format
  const format = page.getByRole('combobox', { name: 'Printing on' });
  await tabTo(page, format);
  await page.keyboard.type('A2');
  await expect(format).toHaveValue('a2');
  await tabTo(page, page.getByRole('textbox', { name: 'Your name and address' }));
  await page.keyboard.type('Imogen Pretend\n3 Fictional Row\nMockton, VT 00987');

  // Set up the loading guide
  await tabTo(page, button('Find out with one test print'));
  await key('Enter');
  await tabTo(page, button('Download a one-page test print', dialog));
  expect(await download(page)).toEqual({ name: 'addressed-a2-test.pdf', pages: 1, inches: [5.75, 4.375] });
  await tabTo(page, button('I have my test print'));
  await key('Enter');
  await tabTo(page, dialog.getByRole('radio', { name: 'Yes, the same side' }));
  await key('ArrowDown');
  await expect(dialog.getByRole('radio', { name: 'No, the other side' })).toBeChecked();
  await tabTo(page, button('Next', dialog));
  await key('Enter');
  await tabTo(page, dialog.getByRole('radio', { name: 'Top edge' }));
  await key('ArrowUp');
  await expect(dialog.getByRole('radio', { name: 'Left edge' })).toBeChecked();
  await tabTo(page, button('Show me how to load'));
  await key('Enter');
  await tabTo(page, button('Done', dialog));
  await key('Enter');
  await expect(button('Redo the loading guide')).toBeFocused();

  // Download
  await tabTo(page, button('Download PDF'));
  expect(await download(page)).toEqual({ name: 'addressed-a2.pdf', pages: 3, inches: [5.75, 4.375] });

  // Reload, and find everything still there
  await page.reload();
  await expect(list.getByRole('listitem')).toHaveCount(5);
  await expect(list.getByRole('button', { name: /^Barnaby Notreal/ })).toBeVisible();
  await expect(list.getByRole('checkbox', { name: 'Print Zoë Fictícia' })).not.toBeChecked();
  await expect(print).toContainText('Starting from Marigold Placeholder, 2 of 5');
  await expect(print).toContainText('Address side down, left edge in first');
  await expect(format).toHaveValue('a2');
  await expect(preview.getByRole('status')).toHaveText('Envelope 1 of 3');
  await expect(preview.getByRole('img')).toHaveAccessibleName(/^Marigold Placeholder, .*Imogen Pretend/);

  // Nothing went to another site, and nothing went wrong
  const { origin } = new URL(baseURL!);
  // A font that was never chosen is only asked for to store it for use offline.
  await expect.poll(() => requests.some((url) => url.includes('EBGaramond'))).toBe(true);
  expect(requests.filter((url) => !url.startsWith(origin) && !url.startsWith(`blob:${origin}`))).toEqual([]);
  expect(problems).toEqual([]);
});

/** Moves on with Tab, as someone without a mouse would, making sure that they can see where they are. */
async function tabTo(page: Page, target: Locator) {
  const isFocused = () => target.evaluate((element) => element === document.activeElement);
  for (let presses = 0; presses < 80 && !(await isFocused()); presses++) {
    await page.keyboard.press('Tab');
    const hidden = await page.evaluate(() => {
      const focused = document.activeElement;
      if (!focused || focused === document.body) return undefined;
      const hasOutline = (element: Element | null) => !!element && getComputedStyle(element).outlineStyle !== 'none';
      const { top, bottom, left, right } = focused.getBoundingClientRect();
      const onScreen = bottom > 0 && right > 0 && top < innerHeight && left < innerWidth;
      // Some choices are outlined as a whole, with their label.
      return onScreen && (hasOutline(focused) || hasOutline(focused.closest('label'))) ? undefined : focused.outerHTML.slice(0, 200);
    });
    expect(hidden, 'focus that can’t be seen').toBeUndefined();
  }
  await expect(target).toBeFocused();
}

async function paste(page: Page, text: string) {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.evaluate((value) => navigator.clipboard.writeText(value), text);
  await page.keyboard.press('ControlOrMeta+V');
}

/** Presses the focused button, and opens the PDF that comes out. */
async function download(page: Page) {
  const downloading = page.waitForEvent('download');
  await page.keyboard.press('Enter');
  const file = await downloading;
  const pdf = await PDFDocument.load(await readFile(await file.path()));
  const { width, height } = pdf.getPage(0).getSize();
  return { name: file.suggestedFilename(), pages: pdf.getPageCount(), inches: [width / 72, height / 72] };
}

function watchForProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
  page.on('response', (response) => response.status() >= 400 && problems.push(response.url()));
  return problems;
}
