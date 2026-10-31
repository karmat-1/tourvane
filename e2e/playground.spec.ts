import AxeBuilder from '@axe-core/playwright';
import { expect, leaks, nextTo, openTour, rect, test, viewport } from './fixtures';

test.describe('rendering and layering', () => {
  test('the tour root is promoted to the top layer above page stacking contexts', async ({
    page,
  }) => {
    await openTour(page, 'tour=full');
    await expect(page.locator('.tv-root')).toHaveCount(1);
    expect(await page.locator('.tv-root').evaluate((el) => el.matches(':popover-open'))).toBe(true);
    // The playground's control panel has z-index 10; the card still wins hit testing.
    const card = await rect(page, '.tv-card');
    const hit = await page.evaluate(
      ([x, y]) => document.elementFromPoint(x, y)?.closest('.tv-card') !== null,
      [card.x + card.width / 2, card.y + card.height / 2],
    );
    expect(hit).toBe(true);
  });

  test('the welcome step is centered and has no spotlight', async ({ page }) => {
    await openTour(page, 'tour=full');
    const card = await rect(page, '.tv-card');
    const vp = viewport(page);
    expect(Math.abs(card.x + card.width / 2 - vp.width / 2)).toBeLessThan(2);
    expect(Math.abs(card.y + card.height / 2 - vp.height / 2)).toBeLessThan(2);
    await expect(page.locator('.tv-spotlight')).toBeHidden();
  });
});

test.describe('positioning', () => {
  test('cards sit on the preferred side, never overlap their target and stay in the viewport', async ({
    page,
  }) => {
    await openTour(page, 'tour=full');
    const vp = viewport(page);
    const expectations: Array<[string, string, (c: DOMRectLike, t: DOMRectLike) => boolean]> = [
      ['analytics', '[data-tour="analytics"]', (c, t) => c.y >= t.y + t.height],
      ['settings', '[data-tour="settings"]', (c, t) => c.x >= t.x + t.width],
      ['notifications', '[data-tour="notifications"]', (c, t) => c.y >= t.y + t.height],
    ];
    for (const [id, target, onSide] of expectations) {
      await nextTo(page, id);
      await page.waitForTimeout(350); // let the spotlight transition settle
      const c = await rect(page, '.tv-card');
      const t = await rect(page, target);
      expect(onSide(c, t), `${id}: card on the preferred side`).toBe(true);
      expect(c.x).toBeGreaterThanOrEqual(0);
      expect(c.y).toBeGreaterThanOrEqual(0);
      expect(c.x + c.width).toBeLessThanOrEqual(vp.width);
      expect(c.y + c.height).toBeLessThanOrEqual(vp.height);
    }
  });

  test('flips to the opposite side when the preferred side has no room', async ({ page }) => {
    // Forcing "top" on every step: the analytics row sits too close to the top edge.
    await openTour(page, 'tour=full&placement=top');
    await nextTo(page, 'analytics');
    await expect(page.locator('.tv-card')).toHaveAttribute('data-placement', /^bottom/);
    await expect(page.locator('.tv-card__arrow')).toHaveAttribute('data-side', 'bottom');
  });

  test('shifts along the edge for targets near the viewport edge and keeps the arrow on target', async ({
    page,
  }) => {
    await openTour(page, 'tour=full');
    for (const id of ['analytics', 'settings', 'notifications']) await nextTo(page, id);
    const card = await rect(page, '.tv-card');
    const target = await rect(page, '[data-tour="notifications"]');
    const arrow = await rect(page, '.tv-card__arrow');
    expect(card.x + card.width).toBeLessThanOrEqual(viewport(page).width - 7);
    const arrowCenter = arrow.x + arrow.width / 2;
    expect(arrowCenter).toBeGreaterThan(target.x);
    expect(arrowCenter).toBeLessThan(target.x + target.width);
  });

  test('scrolls targets into view, including inside nested scroll containers', async ({ page }) => {
    await openTour(page, 'tour=full');
    for (const id of ['analytics', 'settings', 'notifications', 'export', 'activity'])
      await nextTo(page, id);
    // Scrolling is smooth, so wait for it to settle with the item fully inside its list.
    const fullyInsideList = () =>
      page.evaluate(() => {
        const item = document.querySelector('[data-tour="activity-item"]')!.getBoundingClientRect();
        const box = document
          .querySelector('[data-testid="activity-scroller"]')!
          .getBoundingClientRect();
        return item.top >= box.top - 1 && item.bottom <= box.bottom + 1;
      });
    await expect.poll(fullyInsideList).toBe(true);
    expect(
      await page.getByTestId('activity-scroller').evaluate((el) => el.scrollTop),
    ).toBeGreaterThan(0);

    await nextTo(page, 'billing');
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(300);
    await expect(page.locator('[data-tour="billing"]')).toBeInViewport();
  });

  test('the spotlight and card follow the target while the page scrolls', async ({ page }) => {
    await openTour(page, 'tour=full');
    await nextTo(page, 'analytics');
    await page.waitForTimeout(350);
    const before = await rect(page, '[data-tour="analytics"]');
    await page.evaluate(() => window.scrollBy({ top: 60, behavior: 'instant' }));
    await expect
      .poll(async () => (await rect(page, '[data-tour="analytics"]')).y)
      .toBeLessThan(before.y - 50);
    await page.waitForTimeout(100);
    const target = await rect(page, '[data-tour="analytics"]');
    const ring = await rect(page, '.tv-spotlight');
    const card = await rect(page, '.tv-card');
    expect(Math.abs(ring.y - (target.y - 8))).toBeLessThan(2);
    expect(card.y).toBeGreaterThanOrEqual(target.y + target.height);
  });

  test('the spotlight is clipped by scroll containers and hidden when the target scrolls out', async ({
    page,
  }) => {
    await openTour(page, 'tour=full');
    for (const id of ['analytics', 'settings', 'notifications', 'export', 'activity'])
      await nextTo(page, id);
    await page.waitForTimeout(350);
    await page.getByTestId('activity-scroller').evaluate((el) => (el.scrollTop = 0));
    await expect(page.locator('.tv-spotlight')).toBeHidden();
    await expect(page.locator('.tv-card')).toHaveAttribute('data-reference-hidden', '');
    await page
      .locator('[data-tour="activity-item"]')
      .evaluate((el) => el.scrollIntoView({ block: 'nearest' }));
    await expect(page.locator('.tv-spotlight')).toBeVisible();
    const ring = await rect(page, '.tv-spotlight');
    const box = await rect(page, '[data-testid="activity-scroller"]');
    expect(ring.y + ring.height).toBeLessThanOrEqual(box.y + box.height + 8 + 1);
  });

  test('cards reposition when their content changes size', async ({ page }) => {
    await openTour(page, 'tour=single&placement=top');
    await page.locator('.tv-card__next').click();
    await expect(page.locator('.tv-card[data-step-id="s-chart"][data-ready]')).toBeVisible();
    const target = await rect(page, '[data-tour="chart"]');
    const before = await rect(page, '.tv-card');
    expect(before.y + before.height).toBeLessThanOrEqual(target.y + 1); // fits above at first
    await page
      .locator('.tv-card__description')
      .evaluate((el) => (el.textContent = 'Longer text. '.repeat(30)));
    // Too tall for the space above now: it must move below rather than overlap or overflow.
    await expect(page.locator('.tv-card')).toHaveAttribute('data-placement', /^bottom/);
    const card = await rect(page, '.tv-card');
    expect(card.y).toBeGreaterThanOrEqual(target.y + target.height);
    expect(card.y + card.height).toBeLessThanOrEqual(viewport(page).height);
  });
});

test.describe('interaction', () => {
  test('the backdrop and the target block clicks unless allowed', async ({ page }) => {
    await openTour(page, 'tour=full');
    await nextTo(page, 'analytics');
    await page.mouse.click(30, 700); // backdrop
    await expect(page.locator('.tv-card')).toBeVisible(); // closeOnClick is off by default
    const t = await rect(page, '[data-tour="analytics"]');
    const blocked = await page.evaluate(
      ([x, y]) => document.elementFromPoint(x, y)?.className,
      [t.x + 20, t.y + 20],
    );
    expect(blocked).toContain('tv-spotlight');

    // The export step allows interaction: the hole lets clicks reach the menu item.
    for (const id of ['settings', 'notifications', 'export']) await nextTo(page, id);
    const e = await rect(page, '[data-tour="export"]');
    const reached = await page.evaluate(
      ([x, y]) => document.elementFromPoint(x, y)?.getAttribute('data-tour'),
      [e.x + e.width / 2, e.y + e.height / 2],
    );
    expect(reached).toBe('export');
  });

  test('async targets: a step can open a menu and wait for it to render', async ({ page }) => {
    await openTour(page, 'tour=full');
    for (const id of ['analytics', 'settings', 'notifications', 'export']) await nextTo(page, id);
    await expect(page.locator('#more-menu')).toBeVisible();
    await nextTo(page, 'activity');
    await expect(page.locator('#more-menu')).toBeHidden(); // afterLeave closed it
  });

  test('multi content pages never advance the tour', async ({ page }) => {
    await openTour(page, 'tour=multi');
    const nextPage = page.getByRole('button', { name: 'Next page' });
    await nextPage.click();
    await nextPage.click();
    await expect(nextPage).toHaveAttribute('aria-disabled', 'true');
    await nextPage.dispatchEvent('click'); // last page: no effect
    await expect(page.locator('.tv-card__page-title')).toHaveText('Notifications');
    await expect(page.locator('.tv-card__progress')).toHaveText('Step 1 of 2');
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(page.locator('.tv-card[data-step-id="m-billing"]')).toBeVisible();
  });
});

test('targets inside a modal <dialog> stay interactive: the tour mounts inside the dialog', async ({
  page,
}) => {
  await page.goto('/?tour=full');
  await page.evaluate(() => {
    const dialog = document.createElement('dialog');
    dialog.innerHTML = '<p>Invite people</p><button id="invite">Send invite</button>';
    document.body.append(dialog);
    const tour = window.playground.createTour({
      id: 'dialog-tour',
      steps: [
        {
          id: 'invite',
          target: '#invite',
          beforeEnter: () => dialog.showModal(),
          content: { title: 'Send an invite', description: 'Inside a modal dialog.' },
        },
        { id: 'after', content: { title: 'Done' } },
      ],
    });
    void tour.start();
  });
  await expect(page.locator('.tv-card[data-ready]')).toBeVisible();
  expect(await page.locator('.tv-root').evaluate((el) => el.parentElement?.tagName)).toBe('DIALOG');
  // Not inert: the card's own button responds even though the dialog is modal.
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.locator('.tv-card[data-step-id="after"]')).toBeVisible();
});

test.describe('keyboard and focus', () => {
  test('a keyboard user can run, page through and leave a tour; focus returns to the trigger', async ({
    page,
  }) => {
    await page.goto('/?tour=full');
    const start = page.locator('#start-button');
    await start.focus();
    await page.keyboard.press('Enter');
    const card = page.locator('.tv-card[data-ready]');
    await expect(card).toBeFocused();
    await expect(card).toHaveAccessibleName('Welcome to Northwind');

    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.tv-card[data-step-id="analytics"]')).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.tv-card[data-step-id="settings"]')).toBeFocused();
    // Arrow keys page through the multi content card and stop at its last page.
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
    await expect(page.locator('.tv-card__page-title')).toHaveText('Notifications');
    await expect(page.locator('.tv-card')).toHaveAttribute('data-step-id', 'settings');
    await expect(page.locator('.tv-root [role="status"]')).toHaveText('Page 3 of 3');

    // Tab stays inside the modal card.
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => !!document.activeElement?.closest('.tv-card'))).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(page.locator('.tv-root')).toHaveCount(0);
    await expect(start).toBeFocused();
  });

  test('focus indicators are visible on card controls', async ({ page }) => {
    await openTour(page, 'tour=full');
    await page.keyboard.press('Tab');
    const outline = await page.evaluate(
      () => getComputedStyle(document.activeElement as Element).outlineStyle,
    );
    expect(outline).toBe('solid');
  });
});

test.describe('accessibility', () => {
  for (const theme of ['light', 'dark']) {
    test(`axe finds no violations in the ${theme} card, pager and indicators`, async ({ page }) => {
      await openTour(page, `tour=full&theme=${theme}&indicators=all`);
      await nextTo(page, 'analytics');
      await nextTo(page, 'settings');
      await page.waitForTimeout(300);
      const results = await new AxeBuilder({ page }).include('.tv-root').analyze();
      expect(
        results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`),
      ).toEqual([]);
    });
  }

  test('respects prefers-reduced-motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    // Record how targets are scrolled into view.
    await page.addInitScript(() => {
      const calls: unknown[] = [];
      (window as unknown as { __scrolls: unknown[] }).__scrolls = calls;
      const original = Element.prototype.scrollIntoView;
      Element.prototype.scrollIntoView = function (arg?: boolean | ScrollIntoViewOptions) {
        calls.push(arg);
        return original.call(this, arg);
      };
    });
    await openTour(page, 'tour=full&indicators=all');
    await nextTo(page, 'analytics');
    const motion = await page.evaluate(() => {
      const card = getComputedStyle(document.querySelector('.tv-card')!);
      const pulse = getComputedStyle(
        document.querySelector('.tv-indicator[data-active="true"]')!,
        '::after',
      );
      return { transition: card.transitionDuration, animation: pulse.animationName };
    });
    expect(motion.transition).toBe('0s');
    expect(motion.animation).toBe('none');
    // Scrolling to a far target is instant rather than smooth.
    for (const id of ['settings', 'notifications', 'export', 'activity', 'billing'])
      await nextTo(page, id);
    const scrolls = await page.evaluate(
      () => (window as unknown as { __scrolls: unknown[] }).__scrolls,
    );
    expect(scrolls.length).toBeGreaterThan(0);
    for (const options of scrolls) expect(options).toMatchObject({ behavior: 'auto' });
    await expect(page.locator('[data-tour="billing"]')).toBeInViewport();
  });

  test('without reduced motion, targets scroll smoothly', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.addInitScript(() => {
      const calls: unknown[] = [];
      (window as unknown as { __scrolls: unknown[] }).__scrolls = calls;
      const original = Element.prototype.scrollIntoView;
      Element.prototype.scrollIntoView = function (arg?: boolean | ScrollIntoViewOptions) {
        calls.push(arg);
        return original.call(this, arg);
      };
    });
    await openTour(page, 'tour=full');
    for (const id of ['analytics', 'settings', 'notifications', 'export', 'activity', 'billing'])
      await nextTo(page, id);
    const scrolls = await page.evaluate(
      () => (window as unknown as { __scrolls: unknown[] }).__scrolls,
    );
    for (const options of scrolls) expect(options).toMatchObject({ behavior: 'smooth' });
  });
});

test.describe('cleanup', () => {
  test('destroy releases every listener and observer and removes all nodes', async ({
    instrumented: page,
  }) => {
    await page.goto('/?tour=full&indicators=all');
    const baseline = await leaks(page);
    const nodes = await page.evaluate(
      () => document.querySelectorAll('*:not(#event-log *)').length,
    );
    for (let i = 0; i < 5; i++) {
      await page.evaluate(() => window.playground.build().start());
      await expect(page.locator('.tv-card[data-ready]')).toBeVisible();
      await nextTo(page, 'analytics');
      await nextTo(page, 'settings');
      const during = await leaks(page);
      expect(during.observers.ResizeObserver).toBeGreaterThan(
        baseline.observers.ResizeObserver ?? 0,
      );
      await page.evaluate(() => window.playground.current()?.destroy());
      await expect(page.locator('.tv-root')).toHaveCount(0);
    }
    await page.waitForTimeout(100);
    expect(await leaks(page)).toEqual(baseline);
    expect(await page.evaluate(() => document.querySelectorAll('*:not(#event-log *)').length)).toBe(
      nodes,
    );
  });

  test('ending a tour in each way leaves nothing behind', async ({ instrumented: page }) => {
    await page.goto('/?tour=full');
    const baseline = await leaks(page);
    const endings = [
      () => page.keyboard.press('Escape'),
      () => page.getByRole('button', { name: 'Skip tour' }).click(),
      () => page.getByRole('button', { name: 'Close tour' }).click(),
      () => page.evaluate(() => window.playground.current()?.stop()),
      () => page.evaluate(() => window.playground.current()?.pause()),
    ];
    for (const end of endings) {
      await page.evaluate(() => window.playground.build().start());
      await nextTo(page, 'analytics');
      await end();
      await expect(page.locator('.tv-root')).toHaveCount(0);
      await page.evaluate(() => window.playground.current()?.destroy());
      expect(await leaks(page)).toEqual(baseline);
    }
  });
});

interface DOMRectLike {
  x: number;
  y: number;
  width: number;
  height: number;
}
