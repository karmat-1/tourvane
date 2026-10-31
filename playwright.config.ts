import { defineConfig, devices } from '@playwright/test';

/**
 * Browser tests. They run against production builds (the playground and the framework
 * examples), so they exercise the packages exactly as consumers receive them.
 *
 * Set E2E_BROWSER_CHANNEL=msedge (or chrome) to use an installed browser instead of
 * Playwright's bundled Chromium.
 */
const channel = process.env.E2E_BROWSER_CHANNEL;

/**
 * Framework examples are verified against their production builds. They are opt in because
 * each needs its own server: E2E_EXAMPLES=1 runs all of them (after `pnpm examples:build`),
 * E2E_EXAMPLES=react,vue only those whose names end with one of the given words.
 */
const selected = (process.env.E2E_EXAMPLES ?? '').split(',').filter(Boolean);
const exampleServers = [
  { name: '@tourvane/example-vanilla', port: 4301 },
  { name: '@tourvane/example-react', port: 4302 },
  { name: '@tourvane/example-vue', port: 4303 },
  { name: '@tourvane/example-nextjs-app-router', port: 4304 },
  { name: '@tourvane/example-nextjs-pages-router', port: 4305 },
  { name: '@tourvane/example-nuxt', port: 4306 },
  { name: '@tourvane/example-tanstack-router', port: 4307 },
  { name: '@tourvane/example-tanstack-start', port: 4308 },
]
  .filter(({ name }) => selected[0] === '1' || selected.some((word) => name.endsWith(word)))
  .map(({ name, port }) => ({
    command: `pnpm --filter ${name} preview`,
    url: `http://localhost:${port}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  }));
const withExamples = exampleServers.length > 0;

export default defineConfig({
  testDir: './e2e',
  // Multi step journeys in three engines at once can be slow on small machines.
  timeout: 60_000,
  expect: { timeout: 5_000 },
  fullyParallel: true,
  // Three browser engines in parallel are heavy: more workers made timing tests flaky and ran an
  // 8 GB development machine out of memory.
  workers: 2,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure',
    ...(channel ? { channel } : {}),
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
      testIgnore: [/examples[\\/]/, /mobile\.spec\.ts/],
    },
    // Cross browser runs of the playground suite: Gecko and WebKit engines.
    ...(['firefox', 'webkit'] as const).map((browser) => ({
      name: browser,
      use: {
        ...devices[browser === 'firefox' ? 'Desktop Firefox' : 'Desktop Safari'],
        viewport: { width: 1280, height: 800 },
      },
      testIgnore: [/examples[\\/]/, /mobile\.spec\.ts/],
    })),
    {
      name: 'mobile',
      use: { ...devices['Pixel 7'] },
      testMatch: /mobile\.spec\.ts/,
    },
    ...(withExamples
      ? [
          {
            name: 'examples',
            use: { ...devices['Desktop Chrome'] },
            testMatch: /examples[\\/].*\.spec\.ts/,
          },
        ]
      : []),
  ],
  webServer: [
    {
      command: 'pnpm --filter @tourvane/playground preview',
      url: 'http://localhost:4173',
      reuseExistingServer: !process.env.CI,
    },
    {
      command: 'pnpm --filter @tourvane/website preview',
      url: 'http://localhost:4400',
      reuseExistingServer: !process.env.CI,
    },
    ...(withExamples ? exampleServers : []),
  ],
});
