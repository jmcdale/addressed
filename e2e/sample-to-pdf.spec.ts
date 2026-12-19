import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('prints the sample addresses, using only the keyboard and no other site', async ({
  page,
  baseURL,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  const failedResponses: string[] = [];
  page.on('response', (response) => {
    if (response.status() >= 400) failedResponses.push(response.url());
  });
  const errors: Error[] = [];
  page.on('pageerror', (error) => errors.push(error));

  await page.goto('./');
  await expect(page.getByText('Your addresses never leave your device.')).toBeVisible();
  await page.getByRole('button', { name: 'Try it with sample addresses' }).press('Enter');

  const preview = page.getByRole('region', { name: 'Preview' });
  await expect(preview.getByRole('status')).toHaveText('Envelope 1 of 8');
  await expect(preview.getByRole('img', { name: /^The Example Family, 12 Sample Street/ })).toBeVisible();

  // Tab goes on into the workspace rather than back to the top of the page.
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: /^The Example Family/ })).toBeFocused();

  const next = preview.getByRole('button', { name: 'Next' });
  for (let envelope = 2; envelope <= 8; envelope++) {
    await next.press('Enter');
    await expect(preview.getByRole('status')).toHaveText(`Envelope ${envelope} of 8`);
  }
  await expect(preview.getByRole('img', { name: /^Grandma Pretendsworth/ })).toBeVisible();

  await page.getByRole('button', { name: /^Zoë Fictícia/ }).press('Enter');
  await expect(preview.getByRole('status')).toHaveText('Envelope 4 of 8');

  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF' }).press('Enter');
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('addressed-a7.pdf');
  expect((await readFile(await download.path())).subarray(0, 5).toString()).toBe('%PDF-');

  const { origin } = new URL(baseURL!);
  const elsewhere = requests.filter((url) => !url.startsWith(origin) && !url.startsWith(`blob:${origin}`));
  expect(elsewhere).toEqual([]);
  expect(failedResponses).toEqual([]);
  expect(errors).toEqual([]);
});
