import { expect, type Page } from '@playwright/test';

/** True when E2E_EXAMPLES asks for the example whose package name ends with `suffix`. */
export function exampleWanted(suffix: string): boolean {
  // Mirrors playwright.config.ts: E2E_SUITE=examples without E2E_EXAMPLES means every example.
  const only = process.env.E2E_EXAMPLES ?? (process.env.E2E_SUITE === 'examples' ? '1' : '');
  return only === '1' || only.split(',').some((word) => word && suffix.endsWith(word));
}

/** Fails the test on any console error or uncaught exception (hydration mismatches included). */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    const text = message.text();
    if (message.type() === 'error' || /hydrat/i.test(text)) errors.push(text);
  });
  return errors;
}

/**
 * The same journey for every framework: start, a card with framework content, a multi page
 * card whose pages never advance the tour, an optional route change, completion, and no
 * leftover overlay.
 */
export async function runStandardTour(
  page: Page,
  opts: { customText: RegExp; routeStep?: { id: string; path: RegExp } },
) {
  await page.locator('#start-tour').click();
  const card = page.locator('.tv-card[data-ready]');
  await expect(card).toBeVisible();
  await expect(card).toBeFocused();
  await expect(card).toHaveAttribute('data-step-id', 'stats');
  await expect(page.locator('.tv-root')).toHaveCount(1);
  await expect(card.locator('.custom-note')).toHaveText(opts.customText);
  await expect(page.locator('.tv-indicator')).toHaveText('1');
  // Interactive framework content keeps working inside the card.
  const helpful = card.getByRole('button', { name: /Helpful/ });
  if (await helpful.count()) {
    await helpful.click();
    await expect(helpful).toHaveText('Helpful (1)');
  }

  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.locator('.tv-card[data-step-id="create"][data-ready]')).toBeVisible();
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.locator('.tv-card__page-title')).toHaveText('Invites');
  await expect(page.locator('.tv-card')).toHaveAttribute('data-step-id', 'create');

  await page.getByRole('button', { name: 'Next', exact: true }).click();
  if (opts.routeStep) {
    await expect(page).toHaveURL(opts.routeStep.path);
    await expect(
      page.locator(`.tv-card[data-step-id="${opts.routeStep.id}"][data-ready]`),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page.locator('.tv-card[data-step-id="create"][data-ready]')).toBeVisible();
    await expect(page).not.toHaveURL(opts.routeStep.path);
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(
      page.locator(`.tv-card[data-step-id="${opts.routeStep.id}"][data-ready]`),
    ).toBeVisible();
  } else {
    await expect(page.locator('.tv-card[data-step-id="done"][data-ready]')).toBeVisible();
  }
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.locator('.tv-root')).toHaveCount(0);
}
