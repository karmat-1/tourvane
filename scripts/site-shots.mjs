// Screenshots of the landing page for visual review: node scripts/site-shots.mjs <outDir> [baseUrl]
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const out = process.argv[2] ?? 'site-shots';
const base = process.argv[3] ?? 'http://localhost:4400';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();

const open = async (viewport, colorScheme = 'light') => {
  const page = await browser.newPage({ viewport, colorScheme });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  page.on('console', (m) => m.type() === 'error' && console.log('console', m.text()));
  await page.goto(base);
  await page.waitForLoadState('networkidle');
  return page;
};

const desktop = { width: 1440, height: 900 };
let page = await open(desktop);
await page.screenshot({ path: `${out}/desktop-full.png`, fullPage: true });
await page.click('#demo-start');
await page.waitForSelector('.tv-card[data-ready]');
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/demo-1-welcome.png` });
for (const [i, name] of [
  [2, 'kpis'],
  [3, 'settings'],
]) {
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.waitForSelector(`.tv-card[data-step-id="${name}"][data-ready]`);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/demo-${i}-${name}.png` });
}
await page.getByRole('button', { name: 'Next', exact: true }).click();
await page.waitForTimeout(700);
await page.screenshot({ path: `${out}/demo-4-notifications.png` });
await page.close();

page = await open(desktop, 'dark');
await page.screenshot({ path: `${out}/desktop-dark.png` });
await page.click('#site-tour-button');
await page.waitForSelector('.tv-card[data-ready]');
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/site-tour-dark.png` });
await page.close();

page = await open({ width: 390, height: 844 });
await page.screenshot({ path: `${out}/mobile-full.png`, fullPage: true });
await page.click('#demo-start');
await page.getByRole('button', { name: 'Next', exact: true }).click();
await page.waitForSelector('.tv-card[data-step-id="kpis"][data-ready]');
await page.waitForTimeout(700);
await page.screenshot({ path: `${out}/mobile-demo.png` });
await browser.close();
