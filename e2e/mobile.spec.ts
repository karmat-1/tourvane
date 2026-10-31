import { expect, nextTo, openTour, rect, test, viewport } from './fixtures';

test('cards stay readable and inside a phone viewport, even next to huge targets', async ({
  page,
}) => {
  await openTour(page, 'tour=full');
  const vp = viewport(page);
  for (const id of ['analytics', 'settings', 'notifications']) {
    await nextTo(page, id);
    await page.waitForTimeout(300);
    const card = await rect(page, '.tv-card');
    expect(card.x).toBeGreaterThanOrEqual(0);
    expect(card.x + card.width).toBeLessThanOrEqual(vp.width);
    expect(card.y).toBeGreaterThanOrEqual(0);
    expect(card.y + card.height).toBeLessThanOrEqual(vp.height);
    // Title, description and navigation are all visible, not squeezed away.
    await expect(page.locator('.tv-card__title')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.tv-card__next')).toBeInViewport({ ratio: 1 });
  }
});

test('tapping the controls works on touch screens', async ({ page }) => {
  await openTour(page, 'tour=multi');
  await page.getByRole('button', { name: 'Next page' }).tap();
  await expect(page.locator('.tv-card__page-title')).toHaveText('Members');
  await page.getByRole('button', { name: 'Close tour' }).tap();
  await expect(page.locator('.tv-root')).toHaveCount(0);
});

test('the landing page fits a phone and its demo stays readable', async ({ page }) => {
  await page.goto('http://localhost:4400/');
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Start the live demo' }).tap();
  for (const id of ['kpis', 'settings']) {
    await page.getByRole('button', { name: 'Next', exact: true }).tap();
    await expect(page.locator(`.tv-card[data-step-id="${id}"][data-ready]`)).toBeVisible();
    await expect(page.locator('.tv-card__title')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.tv-card__next')).toBeInViewport({ ratio: 1 });
  }
});
