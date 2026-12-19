import { expect, test, type Locator, type Page } from '@playwright/test';

const longName = 'The Wonderfully Extended Household of Pretendsworth, Notreal and Make-Believe';
const person = (id: string, name: string, changes = {}) => ({
  id, name, address: `${id} Sample Street`, address2: '', city: 'Testville', state: 'OR', zip: '00123', ...changes,
});

/** Opens the app with a long start point, a loading guide and some warnings. */
async function openBusyWorkspace(page: Page, sections = {}) {
  const stored = {
    mailingList: [person('1', 'The Example Family'), person('2', longName), person('3', 'Wren Invented', { zip: '' }), person('2', 'Otto Placeholder')],
    startPoint: '2',
    previewRecipient: '3',
    returnAddress: 'Imogen Pretend\n3 Fictional Row\nMockton, VT 00987',
    loadingGuides: { a7: { arrowSide: 'other', arrowEdge: 'left' }, avery5160: { arrowSide: 'other', arrowEdge: 'left' } },
    ...sections,
  };
  await page.addInitScript((record) => localStorage.setItem('addressed', record), JSON.stringify({ version: 1, sections: stored }));
  await page.goto('./');
  await expect(page.getByRole('button', { name: 'Download PDF' })).toBeVisible();
}

const region = (page: Page, name: string) => page.getByRole('region', { name, exact: true });
const box = async (locator: Locator) => (await locator.boundingBox())!;

for (const [what, sections] of [
  ['envelopes', {}],
  ['labels', { format: { formatId: 'avery5160' } }],
] as const) {
  test(`keeps the download, the preview and the settings usable on a small laptop, for ${what}`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openBusyWorkspace(page, sections);
    const print = region(page, 'Print');
    const picture = region(page, 'Preview').getByRole(what === 'envelopes' ? 'img' : 'group');
    const check = async (preview: number, settings: number) => {
      // The whole panel is on the screen, with nothing cut off inside it.
      await expect(print).toBeInViewport({ ratio: 1 });
      expect(await print.evaluate((panel) => panel.scrollHeight - panel.clientHeight)).toBeLessThanOrEqual(0);
      await expect(page.getByRole('button', { name: 'Download PDF' })).toBeInViewport({ ratio: 1 });
      await expect(print.getByRole('img')).toBeInViewport({ ratio: 1 });
      expect((await box(picture)).height).toBeGreaterThan(preview);
      const format = await box(region(page, 'Format'));
      expect((await box(print)).y - format.y).toBeGreaterThan(settings);
    };
    // Leaves room for a system font with wide letters, as on Linux, which takes the print panel another line.
    // A label sheet scrolls, so it can do with less.
    await check(what === 'envelopes' ? 240 : 220, 330);
    await expect(print).toContainText(`Starting from ${longName}, 2 of 4`);
    await print.getByText(/warnings? to check/).click();
    await check(150, 180);
  });
}

for (const [width, height] of [[390, 844], [768, 1024], [1024, 768], [1280, 720], [1440, 900]] as const) {
  test(`fits a window of ${width} by ${height}, with nothing overlapping`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openBusyWorkspace(page);
    await region(page, 'Print').getByText(/warnings? to check/).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    const names = ['Mailing list', 'Preview', 'Print'];
    const boxes = await Promise.all(names.map((name) => box(region(page, name))));
    for (const [index, one] of boxes.entries()) {
      for (const [other, two] of boxes.slice(index + 1).entries()) {
        const apart =
          one.x + one.width <= two.x || two.x + two.width <= one.x || one.y + one.height <= two.y || two.y + two.height <= one.y;
        expect(apart, `${names[index]} and ${names[index + 1 + other]}`).toBe(true);
      }
    }
    const preview = boxes[1]!;
    const envelope = await box(region(page, 'Preview').getByRole('img'));
    expect(envelope.x).toBeGreaterThanOrEqual(preview.x - 1);
    expect(envelope.x + envelope.width).toBeLessThanOrEqual(preview.x + preview.width + 1);
    expect(envelope.y + envelope.height).toBeLessThanOrEqual(preview.y + preview.height);
  });
}
