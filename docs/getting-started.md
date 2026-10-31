# Getting started

## Install

| Setup                                   | Install                                      |
| --------------------------------------- | -------------------------------------------- |
| Plain JavaScript or TypeScript          | `npm install @tourvane/core`                 |
| React, Next.js, TanStack Router / Start | `npm install @tourvane/core @tourvane/react` |
| Vue 3, Nuxt                             | `npm install @tourvane/core @tourvane/vue`   |
| No build step                           | Two tags from a CDN (see below)              |

`@tourvane/core` depends on `@floating-ui/dom` and nothing else. The React adapter needs React 18
or newer; the Vue adapter needs Vue 3.3 or newer. Both list `@tourvane/core` as a peer dependency.

## Import the stylesheet once

```ts
import '@tourvane/core/styles.css';
```

Every rule is scoped to the tour's own root element, so the stylesheet cannot restyle your app.
Framework specifics:

- **Next.js**: import it in `app/layout.tsx` (App Router) or `pages/_app.tsx` (Pages Router).
- **Nuxt**: add it to `css` in `nuxt.config.ts`: `css: ['@tourvane/core/styles.css']`.
- **TanStack Start**: `import css from '@tourvane/core/styles.css?url'` and add
  `{ rel: 'stylesheet', href: css }` to the root route's `head().links`.

## Your first tour

```ts
import { createTour } from '@tourvane/core';
import '@tourvane/core/styles.css';

const tour = createTour({
  id: 'first-tour',
  steps: [
    {
      id: 'welcome',
      // No target: a centered card.
      content: { title: 'Welcome', description: 'Let us show you around.' },
    },
    {
      id: 'search',
      target: '#search',
      placement: 'bottom',
      content: { title: 'Search', description: 'Find anything from here.' },
    },
  ],
});

startButton.addEventListener('click', () => tour.start());
```

`createTour()` does not touch the DOM. Nothing is rendered until `start()`, and `start()` resolves
to `true` once the first step is on screen.

Targets can be a CSS selector, an element, a function returning an element, or a named anchor
(`{ anchor: 'search' }`, registered with `registerAnchor()`, React's `useTourAnchor()` or Vue's
`v-tour`). Targets that render later are awaited for up to 3 seconds by default; see
[missing targets](lifecycle-and-events.md#missing-targets).

## Without a build step

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tourvane/core@0.1.0/dist/tourvane.css" />
<script src="https://cdn.jsdelivr.net/npm/@tourvane/core@0.1.0/dist/tourvane.global.js"></script>
<script>
  const tour = Tourvane.createTour({
    id: 'cdn',
    icons: { chart: Tourvane.icons.chart },
    steps: [{ id: 'a', target: '#stats', content: { icon: 'chart', title: 'Hello' } }],
  });
  document.querySelector('#start').addEventListener('click', () => tour.start());
</script>
```

The script build bundles Floating UI and the built-in icons and exposes everything as
`window.Tourvane`. Pin an exact version in production.

## Next steps

- Pick a pattern: [indicators, single cards, multi page cards](patterns.md).
- Wire it into your framework: [React](react.md), [Vue](vue.md), [server rendering](ssr.md).
- Make it yours: [styling](styling.md), [icons](icons.md), [custom content](custom-content.md).
