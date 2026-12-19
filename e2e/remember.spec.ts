import { expect, test, type Page } from '@playwright/test';

async function openSampleList(page: Page) {
  await page.goto('./');
  await page.getByRole('button', { name: 'Try it with sample addresses' }).press('Enter');
}

const previewStatus = (page: Page) =>
  page.getByRole('region', { name: 'Preview' }).getByRole('status');

test('remembers the mailing list and the previewed recipient after a reload', async ({ page }) => {
  await openSampleList(page);
  await page.getByRole('button', { name: /^Zoë Fictícia/ }).press('Enter');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Mailing list' })).toBeVisible();
  await expect(previewStatus(page)).toHaveText('Envelope 4 of 8');
  const record = await page.evaluate(() => localStorage.getItem('addressed'));
  expect(JSON.parse(record!)).toMatchObject({ version: 1 });
});

const household = {
  id: 'one',
  name: 'The Example Family',
  address: '12 Sample Street',
  address2: '',
  city: 'Testville',
  state: 'OR',
  zip: '00123',
};

/** Opens the app as if this had been stored on an earlier visit. */
async function openWithStored(page: Page, stored: unknown) {
  const text = typeof stored === 'string' ? stored : JSON.stringify(stored);
  await page.addInitScript((value) => localStorage.setItem('addressed', value), text);
  await page.goto('./');
}

const unreadable: [string, unknown][] = [
  ['text that isn’t JSON', '{"version":1,"sec'],
  ['JSON that isn’t a record', 'null'],
  ['a record without sections', { version: 1 }],
  ['an unknown version', { version: 999, sections: { mailingList: [household] } }],
  ['a mailing list that isn’t a list', { version: 1, sections: { mailingList: { length: 2 } } }],
];

for (const [what, stored] of unreadable) {
  test(`starts fresh when it finds ${what}`, async ({ page }) => {
    await openWithStored(page, stored);
    await page.getByRole('button', { name: 'Try it with sample addresses' }).click();
    await expect(previewStatus(page)).toHaveText('Envelope 1 of 8');
  });
}

test('keeps everything it can read from partly invalid data', async ({ page }) => {
  await openWithStored(page, {
    version: 1,
    sections: {
      previewRecipient: { nonsense: true },
      mailingList: [
        household,
        null,
        { ...household, name: 'Barnaby Notreal', zip: 890 },
        { name: 'Wren Invented', city: null },
      ],
    },
  });
  await expect(previewStatus(page)).toHaveText('Envelope 1 of 3');
  const rows = page.getByRole('region', { name: 'Mailing list' }).getByRole('listitem');
  await expect(rows).toHaveText([/The Example Family/, /Barnaby Notreal/, /Wren Invented/]);
  await expect(rows.first().getByRole('button', { name: /^The Example Family/ })).toHaveAttribute('aria-current', 'true');
  // Two stored with the same id can still be told apart.
  await rows.nth(1).getByRole('button', { name: /^Barnaby Notreal/ }).click();
  await expect(previewStatus(page)).toHaveText('Envelope 2 of 3');
});

const refusals: [string, () => void][] = [
  [
    'is full',
    () => {
      Storage.prototype.setItem = () => {
        throw new DOMException('Full', 'QuotaExceededError');
      };
    },
  ],
  [
    'is blocked',
    () => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('Blocked', 'SecurityError');
        },
      });
    },
  ],
];

for (const [what, refuse] of refusals) {
  test(`keeps working, and says so, when storage ${what}`, async ({ page }) => {
    await page.addInitScript(refuse);
    await openSampleList(page);
    await expect(page.getByRole('alert')).toContainText('isn’t letting Addressed save');
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(previewStatus(page)).toHaveText('Envelope 2 of 8');

    await page.getByRole('button', { name: 'Clear my data' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Clear my data' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Try it with sample addresses' })).toBeVisible();
  });
}

test('clears everything after confirmation, in every open tab', async ({ page, context }) => {
  await openSampleList(page);
  const otherTab = await context.newPage();
  await otherTab.goto('./');
  await expect(previewStatus(otherTab)).toHaveText('Envelope 1 of 8');

  const clear = page.getByRole('button', { name: 'Clear my data' });
  const dialog = page.getByRole('dialog', { name: 'Clear your data?' });
  await clear.press('Enter');
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(clear).toBeFocused();
  await expect(previewStatus(page)).toHaveText('Envelope 1 of 8');

  await clear.press('Enter');
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  const welcome = { name: 'Try it with sample addresses' };
  await expect(page.getByRole('button', welcome)).toBeVisible();
  await expect(dialog).toBeHidden();
  await expect(otherTab.getByRole('button', welcome)).toBeVisible();
  expect(await page.evaluate(() => localStorage.length)).toBe(0);

  await page.reload();
  await expect(page.getByRole('button', welcome)).toBeVisible();
});
