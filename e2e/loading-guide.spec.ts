import { expect, test, type Page } from '@playwright/test';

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

const guide = (page: Page) =>
  page.getByRole('region', { name: 'Print' }).getByRole('group', { name: 'Loading guide' });
const findOut = (page: Page) => guide(page).getByRole('button', { name: 'Find out' });
const redo = (page: Page) => guide(page).getByRole('button', { name: 'Redo the loading guide' });
const dialog = (page: Page) => page.getByRole('dialog');
const format = (page: Page) => page.getByRole('combobox', { name: 'Printing on' });
const press = (page: Page, name: string) =>
  dialog(page).getByRole('button', { name }).press('Enter');
const choose = (page: Page, name: string) => dialog(page).getByRole('radio', { name }).press('Space');

async function answer(page: Page, side: string, edge: string) {
  await press(page, 'I have my test print');
  await choose(page, side);
  await press(page, 'Next');
  await choose(page, edge);
  await press(page, 'Show me how to load');
}

test('learns from a test print which way to load envelopes, by keyboard, and remembers it', async ({ page }) => {
  await openSampleList(page);
  await expect(page.getByRole('button', { name: 'Download PDF' })).toBeEnabled();
  await findOut(page).press('Enter');
  await expect(dialog(page).getByRole('heading')).toBeFocused();
  await expect(dialog(page).getByRole('listitem')).toHaveText([
    /blank envelope in the tray/,
    /draw an arrow pointing the way it feeds in/,
    /Actual size \/ 100% on A7 envelope.*Download a one-page test print/,
  ]);
  const downloading = page.waitForEvent('download');
  await press(page, 'Download a one-page test print');
  expect((await downloading).suggestedFilename()).toBe('addressed-a7-test.pdf');

  await press(page, 'I have my test print');
  await press(page, 'Next');
  await expect(dialog(page).getByRole('alert')).toContainText('Choose the picture');
  await choose(page, 'No, the other side');
  await press(page, 'Next');
  await expect(dialog(page)).toContainText('Turn the envelope over');
  await choose(page, 'Left edge');
  await press(page, 'Show me how to load');
  await expect(dialog(page)).toContainText('only holds for the same printer, tray and print settings');
  await press(page, 'Done');

  await expect(dialog(page)).toBeHidden();
  await expect(redo(page)).toBeFocused();
  const shown = async () => {
    await expect(guide(page)).toContainText('Address side down, left edge in first');
    await expect(guide(page)).toContainText('Same printer, tray and settings');
    await expect(guide(page).getByRole('img')).toHaveAccessibleName(
      /Address side down, left edge in first\. Flap facing up, with its fold on your left/,
    );
  };
  await shown();
  await page.reload();
  await shown();

  await page.getByRole('button', { name: 'Clear my data' }).click();
  await dialog(page).getByRole('button', { name: 'Clear my data' }).click();
  await page.getByRole('button', { name: 'Try it with sample addresses' }).click();
  await expect(findOut(page)).toBeVisible();
});

test('keeps an earlier guide until a new one is finished', async ({ page }) => {
  await openWithStored(page, { loadingGuides: { a7: { arrowSide: 'printed', arrowEdge: 'top' } } });
  await redo(page).click();
  await press(page, 'I have my test print');
  await choose(page, 'No, the other side');
  await press(page, 'Next');
  await choose(page, 'Right edge');
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toBeHidden();
  await expect(redo(page)).toBeFocused();
  await expect(guide(page)).toContainText('Address side up, top edge in first');

  await redo(page).click();
  await answer(page, 'No, the other side', 'Right edge');
  await page.keyboard.press('Escape');
  await expect(guide(page)).toContainText('Address side down, right edge in first');
});

test('keeps a guide for each format, and for each size of custom envelope', async ({ page }) => {
  await openSampleList(page);
  await format(page).selectOption('avery5160');
  await findOut(page).click();
  await expect(dialog(page)).toContainText('sheet of plain paper');
  await answer(page, 'Yes, the same side', 'Bottom edge');
  await press(page, 'Done');
  await expect(guide(page)).toContainText('Label side up, bottom edge in first');
  await format(page).selectOption('a7');
  await expect(findOut(page)).toBeVisible();

  await format(page).selectOption('custom');
  const width = page.getByRole('textbox', { name: 'Width in inches' });
  await width.fill('9');
  await findOut(page).click();
  await answer(page, 'Yes, the same side', 'Left edge');
  await expect(dialog(page)).toContainText('this envelope size');
  await press(page, 'Done');
  await width.fill('6');
  await expect(findOut(page)).toBeVisible();
  await width.fill('wide');
  await expect(guide(page)).toBeHidden();
  await width.fill('9');
  await expect(guide(page)).toContainText('Address side up, left edge in first');
});

test('ignores stored guides that can’t be used', async ({ page }) => {
  await openWithStored(page, {
    loadingGuides: {
      a7: { arrowSide: 'printed', arrowEdge: 'front' },
      a6: 'left',
      a2: { arrowSide: 'other', arrowEdge: 'bottom' },
    },
  });
  await expect(findOut(page)).toBeVisible();
  await format(page).selectOption('a6');
  await expect(findOut(page)).toBeVisible();
  await format(page).selectOption('a2');
  await expect(guide(page)).toContainText('Address side down, bottom edge in first');
});

test('says what stops the test print, without stopping the setup', async ({ page }) => {
  await openWithStored(page, {
    format: { formatId: 'avery5160' },
    labelSheet: { content: 'returnAddress', startLabel: 1 },
  });
  await findOut(page).click();
  await expect(dialog(page)).toContainText('Enter your return address to download.');
  await answer(page, 'Yes, the same side', 'Top edge');
  await expect(dialog(page)).toContainText('Label side up, top edge in first');
});

test('the loading guide works on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openSampleList(page);
  await findOut(page).click();
  await answer(page, 'No, the other side', 'Left edge');
  await press(page, 'Done');
  await expect(guide(page).getByRole('img')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
