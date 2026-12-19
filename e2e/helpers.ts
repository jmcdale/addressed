import type { Page } from '@playwright/test';

export async function openSampleList(page: Page, url = './') {
  await page.goto(url);
  await addSampleList(page);
}

export async function addSampleList(page: Page) {
  await page.getByRole('button', { name: 'Try it with sample addresses' }).click();
}

/** Opens the app as if these sections had been stored on an earlier visit. */
export async function openWithStored(page: Page, sections: object) {
  await openWithRecord(page, { version: 1, sections });
}

/** Like `openWithStored`, for a whole record, which may be anything. Text is stored as it is. */
export async function openWithRecord(page: Page, record: unknown) {
  await page.goto('./');
  const text = typeof record === 'string' ? record : JSON.stringify(record);
  await page.evaluate((value) => localStorage.setItem('addressed', value), text);
  await page.reload();
}
