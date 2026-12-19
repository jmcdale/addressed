import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join } from 'node:path';
import { expect, test as base, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import { build } from 'vite';
import { addSampleList, openSampleList } from './helpers';

const types: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };

interface Site {
  url: string;
  /** Publishes another build in place of this one. */
  publish: (folder: string) => void;
  goOffline: () => Promise<void>;
}

/** Serves the build under /addressed/ as GitHub Pages does, until it's taken away. */
const test = base.extend<{ site: Site }>({
  site: async ({}, use) => {
    let folder = 'dist';
    const server = createServer(async (request, response) => {
      const path = new URL(request.url!, 'http://localhost').pathname.replace('/addressed/', '') || 'index.html';
      try {
        const body = await readFile(join(folder, path));
        response.writeHead(200, { 'Content-Type': types[extname(path)] ?? 'application/octet-stream' }).end(body);
      } catch {
        response.writeHead(404).end();
      }
    });
    await new Promise<void>((ready) => server.listen(0, 'localhost', ready));
    const goOffline = () =>
      new Promise<void>((closed) => {
        server.close(() => closed());
        server.closeAllConnections();
      });
    await use({
      url: `http://localhost:${(server.address() as AddressInfo).port}/addressed/`,
      publish: (next) => (folder = next),
      goOffline,
    });
    if (server.listening) await goOffline();
  },
});
test.use({ serviceWorkers: 'allow' });

const font = (page: Page) => page.getByLabel('Font', { exact: true });
const preview = (page: Page) => page.getByRole('region', { name: 'Preview' });
const isStored = (page: Page) => page.evaluate(async () => void (await navigator.serviceWorker.ready));

async function pagesInPdf(page: Page) {
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF' }).click();
  return (await PDFDocument.load(await readFile(await (await downloading).path()))).getPageCount();
}

test('works without a connection after one visit, with every font', async ({ page, site }) => {
  // Only looks at the welcome screen, so nothing else has been downloaded on demand.
  await page.goto(site.url);
  await expect(page.getByRole('button', { name: 'Try it with sample addresses' })).toBeVisible();
  await isStored(page);
  await site.goOffline();

  await page.reload();
  await addSampleList(page);
  const drawn = new Set<string | null>();
  const ids = await font(page).locator('option').evaluateAll((options) => options.map((option) => (option as HTMLOptionElement).value));
  expect(ids).toHaveLength(8);
  for (const id of ids) {
    await font(page).selectOption(id);
    const name = await font(page).locator('option:checked').textContent();
    await expect(page.getByRole('contentinfo')).toContainText(`Addresses set in ${name}`);
    await expect(page.getByRole('button', { name: 'Download PDF' })).toBeEnabled();
    expect(await pagesInPdf(page)).toBe(8);
    drawn.add(await preview(page).getByRole('img').locator('path').first().getAttribute('d'));
  }
  expect(drawn.size).toBe(8);
  await expect(page.getByRole('alert')).toHaveCount(0);

  // This kind of font needs another part of the app.
  await page.locator('input[accept*=".otf"]').setInputFiles('test-fonts/playfair-display/PlayfairDisplay-Regular.otf');
  await expect(font(page).locator('option:checked')).toHaveText('Playfair Display Regular');
  expect(await pagesInPdf(page)).toBe(8);
});

test('moves to a new version when asked, or at the next visit, and keeps everything', async ({ page, context, site }, testInfo) => {
  test.slow();
  const newVersion = testInfo.outputPath('new-version');
  await build({
    logLevel: 'silent',
    build: {
      outDir: newVersion,
      // No file keeps its name, so anything still asking for an old one fails.
      rolldownOptions: { output: { entryFileNames: 'new/[name].js', chunkFileNames: 'new/[name].js', assetFileNames: 'new/[name]-[hash][extname]' } },
    },
    plugins: [{ name: 'new-title', transformIndexHtml: (html) => html.replace('<title>Addressed', '<title>New Addressed') }],
  });

  await openSampleList(page, site.url);
  await isStored(page);
  await page.locator('input[accept*=".otf"]').setInputFiles('src/fonts/caveat/Caveat-Regular.ttf');
  await expect(font(page).locator('option:checked')).toHaveText('Caveat Regular');
  await page.getByRole('checkbox', { name: 'Print Barnaby Notreal' }).click();
  const otherVisit = await context.newPage();
  await otherVisit.goto(site.url);

  site.publish(newVersion);
  await page.reload();
  await expect(page).toHaveTitle('Addressed');
  const refresh = page.getByRole('button', { name: 'Refresh' });
  await expect(page.getByText('A new version is ready.')).toBeVisible();
  // Nothing from the old version is missing in the meantime.
  expect(await pagesInPdf(page)).toBe(7);

  await refresh.click();
  // No tab is left on the old version, where parts of it would be missing.
  for (const tab of [page, otherVisit]) {
    await expect(tab).toHaveTitle('New Addressed');
    await expect(font(tab).locator('option:checked')).toHaveText('Caveat Regular');
    await expect(tab.getByRole('checkbox', { name: 'Print Barnaby Notreal' })).not.toBeChecked();
    expect(await pagesInPdf(tab)).toBe(7);
  }
  await expect(refresh).toBeHidden();

  // Someone who never presses Refresh gets the next version anyway.
  site.publish('dist');
  await page.reload();
  await expect(refresh).toBeVisible();
  await otherVisit.close();
  const nextVisit = await context.newPage();
  await page.close();
  // The browser may take a moment to notice that the last tab closed, so an instant visit can be too early.
  await expect(async () => {
    await nextVisit.goto('about:blank');
    await nextVisit.goto(site.url);
    await expect(nextVisit).toHaveTitle('Addressed', { timeout: 1000 });
  }).toPass({ timeout: 10_000 });
  await expect(nextVisit.getByRole('checkbox', { name: 'Print Barnaby Notreal' })).not.toBeChecked();
});
