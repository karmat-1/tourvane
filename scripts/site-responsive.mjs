// Responsive audit of the landing page: node scripts/site-responsive.mjs <outDir> [baseUrl]
// For each width: page overflow, elements sticking out of the viewport, small tap targets,
// and a full page screenshot.
import { chromium, devices } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const out = process.argv[2] ?? 'site-responsive';
const base = process.argv[3] ?? 'http://localhost:4400';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();

for (const width of [320, 360, 390, 414, 600, 768, 1024, 1280]) {
  const mobile = width < 768;
  const context = await browser.newContext({
    ...(mobile ? devices['Pixel 7'] : {}),
    viewport: { width, height: mobile ? 800 : 900 },
  });
  const page = await context.newPage();
  await page.goto(base);
  await page.waitForLoadState('networkidle');
  const report = await page.evaluate((isMobile) => {
    const vw = document.documentElement.clientWidth;
    const overflow = document.documentElement.scrollWidth - vw;
    const sticking = [];
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || el.closest('svg') || el.closest('.mock-sidebar') || el.closest('pre'))
        continue;
      if (r.right > vw + 1 || r.left < -1)
        sticking.push(`${el.tagName.toLowerCase()}.${el.className}`.slice(0, 60));
    }
    const small = [];
    if (isMobile) {
      for (const el of document.querySelectorAll('a, button, [role="tab"]')) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || el.classList.contains('skip-link')) continue;
        if (r.height < 40 || r.width < 40)
          small.push(
            `${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 24)} ${Math.round(r.width)}x${Math.round(r.height)}`,
          );
      }
    }
    return { overflow, sticking: sticking.slice(0, 8), small };
  }, mobile);
  console.log(width, JSON.stringify(report));
  await page.screenshot({ path: `${out}/w${width}.png`, fullPage: true });
  await context.close();
}
await browser.close();
