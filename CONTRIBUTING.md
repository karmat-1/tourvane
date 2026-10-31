# Contributing

## Setup

Requirements: Node.js 20 or newer and pnpm 11.

```sh
pnpm install
pnpm build        # builds packages/* (examples and the playground consume the builds)
pnpm playground   # http://localhost:5173
```

Browser tests use Playwright's Chromium, Firefox and WebKit builds:
`npx playwright install chromium firefox webkit` (or set `E2E_BROWSER_CHANNEL=msedge` or `chrome` to
use an installed Chromium based browser for the Chromium projects).

## Layout

```
packages/core      engine, DOM renderer, positioning, icons, stylesheet
packages/react     React adapter
packages/vue       Vue adapter
apps/playground    interactive playground and the main browser test bed
apps/website       the landing page (GitHub Pages, .github/workflows/website.yml)
examples/*         one runnable app per supported framework
e2e/               Playwright suites (playground and examples)
scripts/           release dry run, bundle sizes, screenshots
docs/              documentation
```

Read [docs/architecture.md](docs/architecture.md) before changing the engine or the renderer.

## Checks

| Command             | What it runs                                                                             |
| ------------------- | ---------------------------------------------------------------------------------------- |
| `pnpm check`        | Prettier, ESLint, typecheck, unit and component tests, build, `pack:check`, size         |
| `pnpm e2e`          | Builds the playground and website; browser tests in Chromium, Firefox, WebKit and mobile |
| `pnpm e2e:examples` | Builds all framework examples and tests each one in a browser                            |

Run a subset of examples with `E2E_SUITE=examples E2E_EXAMPLES=nuxt,app-router pnpm exec playwright test`
(after building them).

## Guidelines

- Core stays framework neutral: no React, Vue or other framework imports in `packages/core`
  (enforced by ESLint).
- No DOM access at import time or in `createHeadlessTour`; browser work starts in `start()` or a
  renderer's `attach()`.
- Every listener, observer, timer and subscription needs a matching cleanup, covered by the leak
  tests in `e2e/playground.spec.ts` where it involves the DOM.
- Insert user content as text. New HTML or URL inputs need validation and a test.
- UI changes need a browser test, and accessibility changes need to keep axe clean in both themes.
- Documentation describes tested behavior only. Update the docs and the changelog with your change.
