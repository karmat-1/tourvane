// Takes screenshots of the playground for visual review: node scripts/shots.mjs <outDir> [baseUrl]
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const out = process.argv[2] ?? 'shots';
const base = process.argv[3] ?? 'http://localhost:4173';
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const shoot = async (
  name,
  query,
  actions = async () => {},
  viewport = { width: 1280, height: 800 },
) => {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${base}/?${query}`);
  await page.waitForSelector('.tv-card[data-ready], .tv-indicator[data-ready]');
  await actions(page);
  await page.waitForTimeout(450);
  await page.screenshot({ path: `${out}/${name}.png` });
  if (errors.length) console.log(name, 'ERRORS', errors);
  await page.close();
};

const next = async (page, times = 1) => {
  for (let i = 0; i < times; i++) {
    await page.click('.tv-card__next');
    await page.waitForTimeout(500);
  }
};

await shoot('01-welcome', 'tour=full&autostart=1');
await shoot('02-analytics', 'tour=full&autostart=1', (p) => next(p, 1));
await shoot('03-multipage', 'tour=full&autostart=1', async (p) => {
  await next(p, 2);
  await p.click('.tv-pager__btn >> nth=1');
});
await shoot('04-notifications-edge', 'tour=full&autostart=1', (p) => next(p, 3));
await shoot('05-export-async', 'tour=full&autostart=1', async (p) => {
  await next(p, 4);
  await p.waitForTimeout(600);
});
await shoot('06-nested-scroll', 'tour=full&autostart=1', (p) => next(p, 5));
await shoot('07-below-fold', 'tour=full&autostart=1', async (p) => {
  await next(p, 6);
  await p.waitForTimeout(800);
});
await shoot('08-dark', 'tour=full&autostart=1&theme=dark', (p) => next(p, 2));
await shoot('09-indicators-all', 'tour=indicators&autostart=1&indicators=all');
await shoot('10-mobile', 'tour=full&autostart=1', (p) => next(p, 1), { width: 390, height: 780 });
await browser.close();
