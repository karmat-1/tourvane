# @tourvane/core

Accessible, framework agnostic product tours and onboarding overlays: indicators, guide cards and
multi page cards, positioned by [Floating UI](https://floating-ui.com).

```sh
npm install @tourvane/core
```

```ts
import { createTour } from '@tourvane/core';
import '@tourvane/core/styles.css';

const tour = createTour({
  id: 'onboarding',
  steps: [
    { id: 'welcome', content: { title: 'Welcome', description: 'A quick look around.' } },
    {
      id: 'analytics',
      target: '[data-tour="analytics"]',
      indicator: { type: 'number' },
      content: { title: 'Analytics overview', description: 'Monitor your key indicators.' },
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

tour.start();
```

## Entry points

| Import                      | Contents                                                                  |
| --------------------------- | ------------------------------------------------------------------------- |
| `@tourvane/core`            | `createTour`, `createHeadlessTour`, `createDomRenderer`, utilities, types |
| `@tourvane/core/icons`      | Optional built-in icons, each tree-shakable                               |
| `@tourvane/core/styles.css` | The default theme (scoped to the tour's own elements)                     |
| `dist/tourvane.global.js`   | Script tag build exposing `window.Tourvane`                               |

For React and Vue, use [`@tourvane/react`](https://www.npmjs.com/package/@tourvane/react) or
[`@tourvane/vue`](https://www.npmjs.com/package/@tourvane/vue).

## Documentation

Guides and the full API reference live in the
[repository's docs](https://github.com/karmat-1/tourvane/tree/main/docs).

## License

MIT
