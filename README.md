<p align="center">
  <img src="docs/assets/logo.png" alt="" width="120" height="120" />
</p>

<h1 align="center">Tourvane</h1>

<p align="center">
  Accessible, framework agnostic product tours and onboarding overlays for the web.<br />
  Indicators, guide cards and multi page cards, positioned by Floating UI.
</p>

<p align="center">
  <a href="https://karmat-1.github.io/tourvane/"><strong>Website and live demo</strong></a> ·
  <a href="docs/getting-started.md">Getting started</a> ·
  <a href="docs/api.md">API</a> ·
  <a href="examples">Examples</a>
</p>

---

- **Three patterns:** numbered, icon, dot and custom **indicators** pinned to elements;
  **single content guide cards**; and **multi content cards** whose pages have their own
  navigation, independent from the tour's steps.
- **Framework agnostic core** with first class **React** and **Vue 3** bindings, verified with
  Next.js (App Router and Pages Router), Nuxt, TanStack Router and TanStack Start.
- **Positions like it should:** flips, shifts, follows scrolling and resizing, scrolls targets into
  view (including inside nested scroll containers), waits for targets that render late, and
  recovers when they are replaced by a route change or re-render.
- **Accessible:** real dialogs with labels and descriptions, focus moved in and restored, a focus
  trap only for modal tours, keyboard navigation, live announcements, `prefers-reduced-motion`,
  WCAG AA contrast, and axe-clean in light and dark themes.
- **Safe to server render** and clean to tear down: no DOM access until `start()`, no hydration
  mismatches, and `destroy()` releases every listener, observer and node.
- **Small and optional:** about 21 kB gzipped with Floating UI, about 7 kB for the headless engine.
  Icons are optional and tree-shake one by one; bring Lucide, Heroicons, Tabler, Font Awesome or
  your own SVGs.

## Quick start

```sh
npm install @tourvane/core
```

```ts
import { createTour } from '@tourvane/core';
import '@tourvane/core/styles.css';

const tour = createTour({
  id: 'dashboard-onboarding',
  steps: [
    {
      id: 'welcome',
      content: { title: 'Welcome to your dashboard', description: 'A quick look around.' },
    },
    {
      id: 'analytics',
      target: '[data-tour="analytics"]',
      indicator: { type: 'number' },
      content: { title: 'Analytics overview', description: 'Monitor your key indicators.' },
      placement: 'bottom',
    },
    {
      id: 'settings',
      target: '[data-tour="settings"]',
      placement: 'right',
      content: {
        title: 'Workspace settings',
        pages: [
          { title: 'General', description: 'Manage workspace preferences.' },
          { title: 'Members', description: 'Manage workspace access.' },
        ],
      },
    },
  ],
});

document.querySelector('#start-tour')?.addEventListener('click', () => tour.start());
```

### React

```sh
npm install @tourvane/core @tourvane/react
```

```tsx
import { TourProvider, useCreateTour, useTour } from '@tourvane/react';
import '@tourvane/core/styles.css';

export function App() {
  const tour = useCreateTour({ id: 'onboarding', steps });
  return (
    <TourProvider tour={tour}>
      <Dashboard />
    </TourProvider>
  );
}

function Dashboard() {
  const { state, start } = useTour();
  return <button onClick={() => start()}>Start tour ({state.status})</button>;
}
```

### Vue

```sh
npm install @tourvane/core @tourvane/vue
```

```vue
<script setup lang="ts">
import { TourProvider, useCreateTour, useTour } from '@tourvane/vue';
import '@tourvane/core/styles.css';

const tour = useCreateTour({ id: 'onboarding', steps });
const { state, start } = useTour(tour);
</script>

<template>
  <TourProvider :tour="tour">
    <button @click="start()">Start tour ({{ state.status }})</button>
  </TourProvider>
</template>
```

## Documentation

| Guide                                                          | What it covers                                                     |
| -------------------------------------------------------------- | ------------------------------------------------------------------ |
| [Getting started](docs/getting-started.md)                     | Installation for each setup, the stylesheet, a first tour          |
| [Patterns](docs/patterns.md)                                   | Indicators, single and multi content cards, page versus step logic |
| [API reference](docs/api.md)                                   | Every option, method, state field, event and error code            |
| [Lifecycle and events](docs/lifecycle-and-events.md)           | Statuses, event order, hooks, missing targets, persistence         |
| [Positioning and spotlight](docs/positioning-and-spotlight.md) | Placement, overlay, spotlight, target interaction, layering        |
| [Custom content](docs/custom-content.md)                       | DOM, React and Vue content, media, actions, trust boundaries       |
| [Icons](docs/icons.md)                                         | Built-in icons, Lucide, Heroicons, Font Awesome, SVG markup        |
| [Styling and theming](docs/styling.md)                         | CSS variables, dark mode, overrides                                |
| [Accessibility](docs/accessibility.md)                         | Keyboard, focus, screen readers, motion                            |
| [React](docs/react.md) and [Vue](docs/vue.md)                  | Adapter APIs                                                       |
| [Server rendering and frameworks](docs/ssr.md)                 | Next.js, Nuxt, TanStack Router and Start, troubleshooting          |
| [Architecture](docs/architecture.md)                           | Design decisions                                                   |
| [Releasing and versioning](docs/releasing.md)                  | Semantic versioning, the release checklist                         |

Runnable examples for every supported setup live in [`examples/`](examples), and the
[playground](apps/playground) lets you try every pattern, placement and theme. The
[landing page](apps/website) is itself built with Tourvane:

```sh
pnpm install
pnpm build
pnpm playground     # http://localhost:5173
pnpm website        # http://localhost:5174
```

## Packages

| Package                             | Description                                                     |
| ----------------------------------- | --------------------------------------------------------------- |
| [`@tourvane/core`](packages/core)   | Engine, DOM renderer, positioning, icons (`/icons`), stylesheet |
| [`@tourvane/react`](packages/react) | React 18 and 19 hooks and provider                              |
| [`@tourvane/vue`](packages/vue)     | Vue 3.3+ composables, provider, `v-tour` directive              |

## Browser support

Evergreen browsers. Every release is tested in Chromium (desktop and Pixel 7 emulation), Firefox
and WebKit with Playwright. The overlay uses the Popover API's top layer where available (Chrome and
Edge 114+, Firefox 125+, Safari 17+) and falls back to a fixed, high z-index layer elsewhere.

## Development

```sh
pnpm install
pnpm check          # format, lint, typecheck, unit tests, build, package dry run, sizes
pnpm e2e            # playground and website: Chromium, Firefox, WebKit, mobile
pnpm e2e:examples   # builds every framework example and tests it in a browser
```

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
