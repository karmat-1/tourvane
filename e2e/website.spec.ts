import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const site = 'http://localhost:4400/';

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}

const next = (page: Page) => page.getByRole('button', { name: 'Next', exact: true }).click();
const card = (page: Page, id: string) => page.locator(`.tv-card[data-step-id="${id}"][data-ready]`);

test.describe('landing page', () => {
  for (const theme of ['light', 'dark'] as const) {
    test(`renders without errors and passes axe (${theme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      const errors = watchErrors(page);
      await page.goto(site);
      await expect(page.getByRole('heading', { level: 1 })).toContainText('Product tours');
      const results = await new AxeBuilder({ page }).analyze();
      expect(
        results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`),
      ).toEqual([]);
      expect(errors).toEqual([]);
    });
  }

  test('the live demo shows all three patterns and can be finished', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(site);
    // Started from the keyboard: Safari does not focus buttons on click, and focus is restored
    // to whatever had it when the tour started.
    await page.getByRole('button', { name: 'Start the live demo' }).focus();
    await page.keyboard.press('Enter');
    await expect(card(page, 'welcome')).toBeFocused();

    await next(page);
    await expect(card(page, 'kpis')).toBeVisible();
    await expect(page.locator('.tv-indicator[data-step-id="kpis"]')).toHaveText('1');

    await next(page);
    await expect(card(page, 'settings')).toBeVisible();
    const nextPage = page.getByRole('button', { name: 'Next page' });
    await nextPage.click();
    await nextPage.click();
    await expect(page.locator('.tv-card__page-title')).toHaveText('Notifications');
    await expect(page.locator('.tv-card')).toHaveAttribute('data-step-id', 'settings');

    await next(page);
    await expect(card(page, 'notifications')).toBeVisible();
    // The highlighted bell is usable during this step and advances the tour.
    await page.getByRole('button', { name: 'Notifications' }).click();
    await expect(card(page, 'create')).toBeVisible();

    await next(page);
    await expect(card(page, 'chart').locator('.demo-note')).toBeVisible();
    await next(page);
    await expect(card(page, 'done')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Read the docs' })).toBeVisible();
    await page.getByRole('button', { name: 'Done' }).click();
    await expect(page.locator('.tv-root')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Start the live demo' })).toBeFocused();
    expect(errors).toEqual([]);
  });

  test('"See it live" opens the demo at the matching pattern', async ({ page }) => {
    await page.goto(site);
    await page.locator('[data-demo-at="settings"]').click();
    await expect(card(page, 'settings')).toBeVisible();
    await expect(page.locator('[data-demo="settings"]')).toBeInViewport();
    await page.keyboard.press('Escape');
    await page.locator('[data-demo-at="notifications"]').click();
    await expect(card(page, 'notifications')).toBeVisible();
  });

  test('the page tour walks through every section', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(site);
    await page.getByRole('button', { name: 'Tour this page' }).click();
    for (const [id, target] of [
      ['site-install', 'install'],
      ['site-patterns', 'patterns'],
      ['site-features', 'features'],
      ['site-code', 'code'],
      ['site-github', 'github'],
    ]) {
      await expect(card(page, id)).toBeVisible();
      await expect(page.locator(`[data-site-tour="${target}"]`)).toBeInViewport();
      await page
        .getByRole('button', { name: id === 'site-github' ? 'Done' : 'Next', exact: true })
        .click();
    }
    await expect(page.locator('.tv-root')).toHaveCount(0);
  });

  test('the theme toggle persists and tours follow it', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto(site);
    await page.getByRole('button', { name: 'Switch to dark theme' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByRole('button', { name: 'Switch to light theme' })).toBeVisible();
    await page.getByRole('button', { name: 'Start the live demo' }).click();
    await expect(page.locator('.tv-root')).toHaveAttribute('data-theme', 'dark');
  });

  test('code tabs switch with the mouse and the arrow keys', async ({ page }) => {
    await page.goto(site);
    const code = page.locator('#code-panel');
    await expect(code).toContainText("from '@tourvane/core'");
    await page.getByRole('tab', { name: 'React' }).click();
    await expect(code).toContainText('useCreateTour');
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: 'Vue' })).toBeFocused();
    await expect(page.getByRole('tab', { name: 'Vue' })).toHaveAttribute('aria-selected', 'true');
    await expect(code).toContainText('v-tour');
    expect(await code.locator('script, img').count()).toBe(0);
  });

  test('copies the install command', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'clipboard permissions are Chromium only in Playwright');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto(site);
    await page.getByRole('button', { name: 'Copy install command' }).click();
    await expect(page.locator('#copy-status')).toHaveText('Copied to clipboard');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      'npm install @tourvane/core',
    );
  });
});

test.describe('landing page on every screen size', () => {
  for (const width of [320, 375, 768, 1024, 1440]) {
    test(`${width}px: no horizontal overflow and the right navigation`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(site);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      // Content stays inside the page gutters, not just inside the viewport.
      for (const selector of ['#demo-start', '.install', '.app-window']) {
        const box = (await page.locator(selector).boundingBox())!;
        expect(box.x, selector).toBeGreaterThanOrEqual(width <= 760 ? 15 : 23);
        expect(box.x + box.width, selector).toBeLessThanOrEqual(width - (width <= 760 ? 15 : 23));
      }
      const command = await page
        .locator('#install-command')
        .evaluate((el) => el.scrollWidth <= el.clientWidth);
      expect(command, 'install command shown in full').toBe(true);
      const narrow = width <= 900;
      await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible({
        visible: narrow,
      });
      await expect(page.locator('.nav-links')).toBeVisible({ visible: !narrow });
      // The GitHub link keeps its accessible name even when it shows only the icon.
      await expect(page.getByRole('link', { name: 'GitHub' }).first()).toBeVisible();
    });
  }

  for (const width of [320, 390]) {
    test(`${width}px: every control is at least 44px for touch`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(site);
      const small = await page.evaluate(() =>
        Array.from(document.querySelectorAll('a, button, [role="tab"]'))
          .filter((el) => !el.classList.contains('skip-link') && !el.closest('[hidden]'))
          .map((el) => ({ el, r: el.getBoundingClientRect() }))
          .filter(({ r }) => r.width > 0 && (r.width < 44 || r.height < 44))
          .map(
            ({ el, r }) =>
              `${(el.textContent ?? '').trim().slice(0, 20)} ${Math.round(r.width)}x${Math.round(r.height)}`,
          ),
      );
      expect(small).toEqual([]);
    });
  }

  test('the menu opens, closes with Escape or a choice, and starts the page tour', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto(site);
    const toggle = page.getByRole('button', { name: 'Open menu' });
    await toggle.click();
    const menu = page.getByRole('navigation', { name: 'Menu' });
    await expect(menu).toBeVisible();
    await expect(page.getByRole('button', { name: 'Close menu' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(toggle).toBeFocused();

    await toggle.click();
    await menu.getByRole('link', { name: 'Features' }).click();
    await expect(menu).toBeHidden();
    await expect(page).toHaveURL(/#features$/);

    await toggle.click();
    await menu.getByRole('button', { name: 'Tour this page' }).click();
    await expect(menu).toBeHidden();
    await expect(page.locator('.tv-card[data-step-id="site-install"][data-ready]')).toBeVisible();
    await expect(page.locator('.tv-card')).toBeInViewport({ ratio: 1 });
  });
});
