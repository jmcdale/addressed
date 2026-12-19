import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { PDFDocument, PDFDict, PDFName } from 'pdf-lib';
import { addSampleList, openSampleList, openWithStored } from './helpers';

const otf = 'test-fonts/playfair-display/PlayfairDisplay-Regular.otf';
const ttf = 'src/fonts/caveat/Caveat-Regular.ttf';

const fontField = (page: Page) => page.getByLabel('Font', { exact: true });
const format = (page: Page) => page.getByRole('combobox', { name: 'Printing on' });
const chosenFont = (page: Page) => fontField(page).locator('option:checked');
const firstLine = (page: Page) =>
  page.getByRole('region', { name: 'Preview' }).getByRole('img').locator('path').first();
const load = (page: Page, file: Parameters<ReturnType<Page['locator']>['setInputFiles']>[0]) =>
  page.locator('input[accept*=".otf"]').setInputFiles(file);

async function clearMyData(page: Page) {
  await page.getByRole('button', { name: 'Clear my data' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Clear my data' }).click();
}

/** The dialog stays open until everything is cleared, and then the page starts again. */
async function expectCleared(page: Page) {
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Try it with sample addresses' })).toBeVisible();
}

async function printedFonts(page: Page) {
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF' }).press('Enter');
  const { context } = await PDFDocument.load(await readFile(await (await downloading).path()));
  return context
    .enumerateIndirectObjects()
    .flatMap(([, object]) => (object instanceof PDFDict ? [object] : []))
    .filter((dict) => dict.get(PDFName.of('Type')) === PDFName.of('FontDescriptor'))
    .map((dict) => dict.get(PDFName.of('FontName'))!.toString());
}

test('loads a font by keyboard, prints with it, keeps it after a reload, and removes it', async ({
  page,
}) => {
  await openSampleList(page);
  const poppins = await firstLine(page).getAttribute('d');
  await expect(page.getByText('It stays on this device.')).toBeVisible();

  const choosing = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Load your own font' }).press('Enter');
  await (await choosing).setFiles(otf);
  await expect(chosenFont(page)).toHaveText('Playfair Display Regular');
  await expect(firstLine(page)).not.toHaveAttribute('d', poppins!);
  const own = await firstLine(page).getAttribute('d');
  expect(await printedFonts(page)).toEqual([expect.stringContaining('PlayfairDisplay-Regular')]);

  await page.reload();
  await expect(chosenFont(page)).toHaveText('Playfair Display Regular');
  await expect(firstLine(page)).toHaveAttribute('d', own!);
  await expect(page.getByRole('alert')).toHaveCount(0);

  await page.getByRole('button', { name: 'Remove Playfair Display Regular' }).press('Enter');
  await expect(chosenFont(page)).toHaveText('Poppins');
  await expect(fontField(page)).toBeFocused();
  await expect(page.getByText('was removed. Now using Poppins.')).toBeVisible();
  await expect(firstLine(page)).toHaveAttribute('d', poppins!);
  await page.reload();
  await expect(chosenFont(page)).toHaveText('Poppins');
  await expect(fontField(page).getByRole('option', { name: 'Playfair Display Regular' })).toHaveCount(0);
});

test('says so when a chosen font is gone, for each kind of format', async ({ page }) => {
  await openSampleList(page);
  await load(page, ttf);
  await expect(chosenFont(page)).toHaveText('Caveat Regular');
  await format(page).selectOption('avery5160');
  await fontField(page).selectOption('Caveat Regular');
  await page.getByRole('button', { name: 'Remove Caveat Regular' }).click();
  await expect(chosenFont(page)).toHaveText('Arimo');
  await expect(page.getByRole('alert')).toHaveCount(0);

  // The envelopes still ask for it.
  await format(page).selectOption('a7');
  const notice = page.getByRole('alert').filter({ hasText: 'no longer on this device' });
  await expect(notice).toContainText('Poppins is used instead');
  await expect(chosenFont(page)).toHaveText('Poppins');
  expect(await printedFonts(page)).toEqual([expect.stringContaining('Poppins')]);
  await page.reload();
  await notice.getByRole('button', { name: 'keep Poppins' }).press('Enter');
  await expect(notice).toBeHidden();
  await page.reload();
  await expect(chosenFont(page)).toHaveText('Poppins');
  await expect(notice).toBeHidden();
});

test('shrinks text and warns about characters with a loaded font', async ({ page }) => {
  const name = 'The Extraordinarily Long-Winded Ω Household of Testville and Sampleton';
  const recipient = { id: 'a', name, address: '12 Sample Street', address2: '', city: 'Testville', state: 'OR', zip: '00123' };
  await openWithStored(page, { mailingList: [recipient] });
  await fontField(page).selectOption('Arimo');
  const preview = page.getByRole('region', { name: 'Preview' });
  await expect(preview.getByText('Not in this font')).toBeHidden();
  await load(page, 'test-fonts/noto-sans-jp/MixedScripts.otf');
  await expect(chosenFont(page)).toHaveText('Noto Sans JP');
  await expect(preview.getByText(/Not in this font:.*Ω/)).toBeVisible();

  await page.getByLabel('Size').press('End');
  await load(page, ttf);
  await expect(chosenFont(page)).toHaveText('Caveat Regular');
  const envelope = await preview.getByRole('img').boundingBox();
  const line = await firstLine(page).boundingBox();
  expect(line!.x + line!.width).toBeLessThan(envelope!.x + envelope!.width);
});

/** A copy of a bundled font with some of its bytes changed. */
async function changedFont(change: (font: Buffer, tableEntry: (tag: string) => number) => Buffer) {
  const font = Buffer.from(await readFile('src/fonts/poppins/Poppins-Regular.ttf'));
  return change(font, (tag) => font.indexOf(tag, 12, 'latin1'));
}

const withStart = (start: string) =>
  changedFont((font) => (font.write(start, 0, 'latin1'), font));
const withLicense = (embedding: number) =>
  changedFont((font, entry) => {
    font.writeUInt16BE(embedding, font.readUInt32BE(entry('OS/2') + 8) + 8);
    return font;
  });

const unusable: [string, () => Promise<Buffer>, string][] = [
  ['a file that isn’t a font', async () => Buffer.from('Ana Madeup,12 Sample Street'), 'isn’t a font'],
  ['an empty file', async () => Buffer.alloc(0), 'isn’t a font'],
  ['a font collection', () => withStart('ttcf'), 'collection of several fonts'],
  ['a WOFF font', () => withStart('wOFF'), 'web font'],
  ['a WOFF2 font', () => withStart('wOF2'), 'web font'],
  [
    'a variable font',
    () => changedFont((font, entry) => (font.write('fvar', entry('GSUB'), 'latin1'), font)),
    'variable font',
  ],
  ['a font that was cut short', () => changedFont((font) => font.subarray(0, 90_000)), 'damaged'],
  ['only the first bytes of a font', () => changedFont((font) => font.subarray(0, 6)), 'damaged'],
  [
    'a font without its character map',
    () => changedFont((font, entry) => (font.write('zzzz', entry('cmap'), 'latin1'), font)),
    'damaged',
  ],
  [
    'a font whose letters are overwritten',
    () =>
      changedFont((font, entry) => {
        const start = font.readUInt32BE(entry('glyf') + 8);
        return font.fill(0xff, start, start + font.readUInt32BE(entry('glyf') + 12));
      }),
    'couldn’t|damaged|no letters',
  ],
  ['a very large file', async () => Buffer.alloc(25 * 1024 * 1024 + 1), 'larger than 25 MB'],
  ['a font without Latin letters', () => readFile('test-fonts/noto-sans-jp/KanaOnly.otf'), 'no letters'],
  ['a font that may not be embedded', () => withLicense(0x2), 'license'],
  ['a font that may only be embedded whole', () => withLicense(0x108), 'license'],
];

for (const [what, create, message] of unusable) {
  test(`explains why it can’t use ${what}, and keeps the current font`, async ({ page }) => {
    await openSampleList(page);
    await fontField(page).selectOption('Montserrat');
    await load(page, { name: 'Invented.ttf', mimeType: 'font/ttf', buffer: await create() });
    const alert = page.getByRole('alert');
    await expect(alert).toContainText('“Invented.ttf”');
    await expect(alert).toContainText(new RegExp(message));
    await expect(chosenFont(page)).toHaveText('Montserrat');
    await expect(page.getByRole('button', { name: 'Download PDF' })).toBeEnabled();

    // Trying another file straight away works, and the message goes.
    await load(page, ttf);
    await expect(chosenFont(page)).toHaveText('Caveat Regular');
    await expect(alert).toHaveCount(0);
  });
}

test('accepts a font whose license allows embedding to view and print', async ({ page }) => {
  await openSampleList(page);
  await load(page, { name: 'Invented.ttf', mimeType: 'font/ttf', buffer: await withLicense(0x4) });
  await expect(chosenFont(page)).toHaveText('Poppins Regular');
});

test('goes by what is in a file, not its extension', async ({ page }) => {
  await openSampleList(page);
  await load(page, { name: 'Invented.ttf', mimeType: 'font/ttf', buffer: await readFile(otf) });
  await expect(chosenFont(page)).toHaveText('Playfair Display Regular');
  expect(await printedFonts(page)).toEqual([expect.stringContaining('PlayfairDisplay-Regular')]);
});

test('tells two fonts with the same name apart, and keeps one copy of the same file', async ({ page }) => {
  await openSampleList(page);
  await load(page, ttf);
  await expect(chosenFont(page)).toHaveText('Caveat Regular');
  const other = Buffer.concat([await readFile(ttf), Buffer.alloc(4)]);
  await load(page, { name: 'Other.ttf', mimeType: 'font/ttf', buffer: other });
  await expect(chosenFont(page)).toHaveText('Caveat Regular (2)');
  await load(page, ttf);
  await expect(chosenFont(page)).toHaveText('Caveat Regular');
  await expect(fontField(page).locator('optgroup[label="Your fonts"] option')).toHaveText([
    'Caveat Regular',
    'Caveat Regular (2)',
  ]);
});

const refusals: [string, () => void][] = [
  [
    'is blocked',
    () => {
      Object.defineProperty(window, 'indexedDB', {
        get() {
          throw new DOMException('Blocked', 'SecurityError');
        },
      });
    },
  ],
  ['doesn’t exist', () => Object.defineProperty(window, 'indexedDB', { value: undefined })],
  [
    'is full',
    () => {
      IDBObjectStore.prototype.put = () => {
        throw new DOMException('Full', 'QuotaExceededError');
      };
    },
  ],
];

for (const [what, refuse] of refusals) {
  test(`uses a font until the page is closed, and says so, when storage ${what}`, async ({ page }) => {
    await page.addInitScript(refuse);
    await openSampleList(page);
    await load(page, otf);
    await expect(chosenFont(page)).toHaveText('Playfair Display Regular');
    await expect(page.getByRole('alert')).toContainText('isn’t letting Addressed keep this font');
    expect(await printedFonts(page)).toEqual([expect.stringContaining('PlayfairDisplay-Regular')]);

    await page.reload();
    await expect(page.getByRole('alert')).toContainText('Poppins is used instead');
    await clearMyData(page);
    await expectCleared(page);
  });
}

test('clears loaded fonts in every open tab', async ({ page, context }) => {
  await openSampleList(page);
  const otherTab = await context.newPage();
  await otherTab.goto('./');
  await load(page, ttf);
  await expect(chosenFont(page)).toHaveText('Caveat Regular');
  await expect(chosenFont(otherTab)).toHaveText('Caveat Regular');
  await expect(otherTab.getByRole('alert')).toHaveCount(0);

  await clearMyData(page);
  await expectCleared(page);
  await openSampleList(page);
  await expect(chosenFont(page)).toHaveText('Poppins');
  await expect(chosenFont(otherTab)).toHaveText('Poppins');
  for (const tab of [page, otherTab]) {
    await expect(fontField(tab).getByRole('option', { name: 'Caveat Regular' })).toHaveCount(0);
  }
});

test('stores nothing again when a font was still loading in another tab while clearing', async ({ page, context }) => {
  await openSampleList(page);
  const otherTab = await context.newPage();
  // Holds up the last part of checking a font.
  let goOn = () => {};
  const held = new Promise<void>((resolve) => (goOn = resolve));
  await otherTab.route('**/writePdf*.js', async (route) => {
    await held;
    await route.continue();
  });
  await otherTab.goto('./');
  const checking = otherTab.waitForRequest('**/writePdf*.js');
  await load(otherTab, ttf);
  await checking;

  await clearMyData(page);
  await expectCleared(page);
  await expect(otherTab.getByRole('button', { name: 'Try it with sample addresses' })).toBeVisible();
  expect(await otherTab.evaluate(() => localStorage.length)).toBe(0);

  // Another font, whose check can only finish after the first one's.
  await addSampleList(otherTab);
  await otherTab.evaluate(() => {
    const setItem = Storage.prototype.setItem;
    const written: string[] = [];
    Object.assign(window, { written });
    Storage.prototype.setItem = function (key, value) {
      written.push(value);
      setItem.call(this, key, value);
    };
  });
  await load(otherTab, otf);
  goOn();
  await expect(chosenFont(otherTab)).toHaveText('Playfair Display Regular');
  const writtenFonts = await otherTab.evaluate(() => {
    const { written } = window as unknown as { written: string[] };
    return written.map((record) => JSON.parse(record).sections.envelopeStyle?.font);
  });
  expect(writtenFonts).toEqual([await fontField(otherTab).inputValue()]);
  await otherTab.reload();
  await expect(fontField(otherTab).locator('optgroup[label="Your fonts"] option')).toHaveText(['Playfair Display Regular']);
});

test('waits for loaded fonts to be deleted before it says that everything is cleared', async ({ page }) => {
  await openSampleList(page);
  await load(page, ttf);
  await expect(chosenFont(page)).toHaveText('Caveat Regular');
  await page.evaluate(() => {
    const original = IDBFactory.prototype.deleteDatabase;
    IDBFactory.prototype.deleteDatabase = function (name) {
      const request = { result: undefined } as unknown as IDBOpenDBRequest;
      Object.assign(window, {
        deleteNow: () => {
          original.call(this, name).onsuccess = (event) => request.onsuccess?.(event);
        },
      });
      return request;
    };
  });
  await clearMyData(page);
  await page.waitForFunction(() => 'deleteNow' in window);
  const dialog = page.getByRole('dialog', { name: 'Clear your data?' });
  await expect(dialog.getByRole('button', { name: 'Clear my data' })).toBeDisabled();
  await page.evaluate(() => (window as unknown as { deleteNow: () => void }).deleteNow());
  await expectCleared(page);
  await openSampleList(page);
  await expect(fontField(page).getByRole('option', { name: 'Caveat Regular' })).toHaveCount(0);
});

test('says so when loaded fonts couldn’t be deleted, and can try again', async ({ page }) => {
  await openSampleList(page);
  await load(page, ttf);
  await expect(chosenFont(page)).toHaveText('Caveat Regular');
  await page.evaluate(() => {
    const original = IDBFactory.prototype.deleteDatabase;
    IDBFactory.prototype.deleteDatabase = function () {
      IDBFactory.prototype.deleteDatabase = original;
      throw new DOMException('Invented failure', 'UnknownError');
    };
  });
  await clearMyData(page);
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('alert')).toContainText('couldn’t be removed');
  await dialog.getByRole('button', { name: 'Clear my data' }).click();
  await expectCleared(page);
  await openSampleList(page);
  await expect(fontField(page).getByRole('option', { name: 'Caveat Regular' })).toHaveCount(0);
});
