import { expect, test } from '@playwright/test';
import { exampleWanted, runStandardTour, watchErrors } from './shared';

test('vanilla: bundled ES module build', async ({ page }) => {
  test.skip(!exampleWanted('vanilla'));
  const errors = watchErrors(page);
  await page.goto('http://localhost:4301/');
  await runStandardTour(page, { customText: /Rendered by vanilla DOM/ });
  await expect(page.locator('body')).toHaveAttribute('data-tour-complete', '');
  expect(errors).toEqual([]);
});

test('vanilla: script tag build without a bundler', async ({ page }) => {
  test.skip(!exampleWanted('vanilla'));
  const errors = watchErrors(page);
  await page.goto('http://localhost:4301/cdn.html');
  await page.locator('#start-tour').click();
  await expect(page.locator('.tv-card[data-ready] .tv-card__title')).toHaveText(
    'Loaded from a script tag',
  );
  await expect(page.locator('.tv-card__icon svg')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.tv-root')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('react: hooks, portals with app context, StrictMode', async ({ page }) => {
  test.skip(!exampleWanted('react'));
  const errors = watchErrors(page);
  await page.goto('http://localhost:4302/');
  await runStandardTour(page, { customText: /Rendered by React for Ada/ });
  await expect(page.locator('main')).toHaveAttribute('data-tour-status', 'completed');
  expect(errors).toEqual([]);
});

test('vue: composables, teleported components and slots, v-tour', async ({ page }) => {
  test.skip(!exampleWanted('vue'));
  const errors = watchErrors(page);
  await page.goto('http://localhost:4303/');
  await page.locator('#start-tour').click();
  await expect(page.locator('.tv-card[data-ready] .custom-note')).toHaveText(
    /Rendered by Vue for Ada/,
  );
  await page.keyboard.press('Escape');
  await runStandardTour(page, { customText: /Rendered by Vue for Ada/ });
  await expect(page.locator('main')).toHaveAttribute('data-tour-status', 'completed');
  expect(errors).toEqual([]);
});

test('vue: slot content renders on its page', async ({ page }) => {
  test.skip(!exampleWanted('vue'));
  await page.goto('http://localhost:4303/');
  await page.locator('#start-tour').click();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.locator('.tv-card[data-step-id="create"] .custom-note')).toHaveText(
    'Slot content on page 1',
  );
});
