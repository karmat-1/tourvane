import { expect, test } from '@playwright/test';
import { exampleWanted, runStandardTour, watchErrors } from './shared';

/**
 * Apps with a router. Each one has the same contract: Home and Settings links, a layout level
 * tour that spans both routes, and a page level tour on /settings. `ssr` apps are also checked
 * for server output and hydration.
 */
const apps = [
  { name: 'Next.js App Router', port: 4304, ssr: true, customText: /Rendered by React on \// },
  { name: 'Next.js Pages Router', port: 4305, ssr: true, customText: /Rendered by React on \// },
  { name: 'Nuxt', port: 4306, ssr: true, customText: /Rendered by Vue for Ada on \// },
  { name: 'TanStack Router', port: 4307, ssr: false, customText: /Rendered by React on \// },
  { name: 'TanStack Start', port: 4308, ssr: true, customText: /Rendered by React on \// },
];

for (const { name, port, ssr, customText } of apps) {
  test.describe(name, () => {
    // Skip apps whose server was not requested (see playwright.config.ts).
    test.skip(
      !exampleWanted(name.toLowerCase().replace(/[^a-z]+/g, '-')),
      `server for ${name} not started`,
    );
    const base = `http://localhost:${port}`;

    test('server renders without tour markup and hydrates without errors', async ({ page }) => {
      test.skip(!ssr, 'client rendered app');
      const errors = watchErrors(page);
      const response = await page.request.get(`${base}/settings`);
      const html = await response.text();
      expect(html).toContain('data-tour="settings-form"');
      expect(html).not.toContain('tv-root');
      await page.goto(`${base}/settings`);
      await expect(page.locator('nav')).toHaveAttribute('data-tour-status', 'idle');
      await page.goto(`${base}/`);
      await expect(page.locator('#start-tour')).toBeVisible();
      await page.waitForLoadState('networkidle');
      expect(errors).toEqual([]);
    });

    test('a layout level tour guides across routes and back', async ({ page }) => {
      const errors = watchErrors(page);
      await page.goto(`${base}/`);
      await page.waitForLoadState('networkidle');
      await runStandardTour(page, {
        customText,
        routeStep: { id: 'settings', path: /\/settings$/ },
      });
      await expect(page.locator('nav')).toHaveAttribute('data-tour-status', 'completed');
      expect(errors).toEqual([]);
    });

    test('a page level tour is removed when its route unmounts', async ({ page }) => {
      await page.goto(`${base}/settings`);
      await page.waitForLoadState('networkidle');
      await page.locator('#show-tips').click();
      await expect(page.locator('.tv-card[data-ready]')).toHaveAttribute('data-step-id', 'tip');
      await page.getByRole('link', { name: 'Home' }).click();
      await expect(page).toHaveURL(`${base}/`);
      await expect(page.locator('.tv-root')).toHaveCount(0);
    });

    test('the browser back button mid step hides the card instead of pointing at nothing', async ({
      page,
    }) => {
      await page.goto(`${base}/settings`);
      await page.waitForLoadState('networkidle');
      await page.getByRole('link', { name: 'Home' }).click();
      await expect(page).toHaveURL(`${base}/`);
      await page.locator('#start-tour').click();
      await expect(page.locator('.tv-card[data-ready]')).toBeVisible();
      // The modal backdrop blocks the page's links, but the browser's own navigation still works.
      await page.goBack();
      await expect(page).toHaveURL(/\/settings$/);
      await expect(page.locator('.tv-card')).toHaveAttribute('data-hidden', '');
      await expect(page.locator('.tv-root')).toHaveCount(1); // still one overlay, never duplicated
      await page.keyboard.press('Escape');
      await expect(page.locator('.tv-root')).toHaveCount(0);
    });
  });
}
