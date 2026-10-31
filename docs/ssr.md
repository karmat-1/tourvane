# Server rendering and frameworks

## The rules Tourvane follows

- Importing any package touches no browser API.
- Creating a tour touches no browser API; on the server it is an idle tour.
- Nothing renders until `start()`, which only runs in the browser (on the server it resolves
  `false` with a `NOT_IN_BROWSER` error).
- Server output contains no tour markup, and the first client render reports the same
  `status: 'idle'`, so hydration never mismatches.
- One overlay per tour instance; a second instance started with the same `id` (hot reload, a
  remount) stops the first.

Each of the following is a runnable app in [`examples/`](../examples) and is tested in a browser
against its production build: server output, hydration without console errors, a tour spanning two
routes in both directions, a page level tour removed by navigation, and the browser Back button in
the middle of a step.

## Next.js App Router

The tour lives in a client component rendered by the root layout, so it survives navigation:

```tsx
// app/layout.tsx (server component)
import '@tourvane/core/styles.css';
import { TourShell } from './tour-shell';

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <TourShell>{children}</TourShell>
      </body>
    </html>
  );
}
```

```tsx
// app/tour-shell.tsx
'use client';
import { TourProvider, useCreateTour } from '@tourvane/react';
import { useRouter } from 'next/navigation';
import { useRef } from 'react';

export function TourShell({ children }) {
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;
  const go = (path: string) => () => {
    if (window.location.pathname !== path) routerRef.current.push(path);
  };
  const tour = useCreateTour({
    id: 'onboarding',
    missingTarget: { timeout: 5000 },
    steps: [
      {
        id: 'stats',
        target: '[data-tour="stats"]',
        beforeEnter: go('/'),
        content: { title: 'Stats' },
      },
      {
        id: 'settings',
        target: '[data-tour="settings-form"]',
        beforeEnter: go('/settings'),
        content: { title: 'Settings' },
      },
    ],
  });
  return <TourProvider tour={tour}>{children}</TourProvider>;
}
```

Targets can be plain markup in server components (`data-tour="…"`). `beforeEnter` changes route;
the step then waits for its target on the new page. Give cross route steps a generous
`missingTarget.timeout`.

## Next.js Pages Router

Create the tour in `pages/_app.tsx`, which persists across pages, and navigate with
`useRouter()` from `next/router` (`await router.push(path)` in `beforeEnter`). Import the
stylesheet in `_app.tsx` as well. Pages with `getServerSideProps` work the same way.

## Nuxt

```ts
// nuxt.config.ts
export default defineNuxtConfig({ css: ['@tourvane/core/styles.css'] });
```

```ts
// plugins/tourvane.ts
import { TourvanePlugin } from '@tourvane/vue';
export default defineNuxtPlugin((nuxtApp) => nuxtApp.vueApp.use(TourvanePlugin));
```

Create the tour in `app.vue` (around `<NuxtPage />`) for tours that span pages, or in a page for
page tours. Navigate with `useRouter().push()` in `beforeEnter`. No `<ClientOnly>` is needed.

## TanStack Router

Use `@tourvane/react`. Create the tour in the root route's component (around `<Outlet />`) and
navigate with `router.navigate({ to })` in `beforeEnter`. Routes with slow loaders are fine: the
step waits for its target to render.

## TanStack Start

Same as TanStack Router, in `src/routes/__root.tsx`. Load the stylesheet through the root route's
`head`:

```tsx
import tourvaneCss from '@tourvane/core/styles.css?url';

export const Route = createRootRoute({
  head: () => ({ links: [{ rel: 'stylesheet', href: tourvaneCss }] }),
  component: RootComponent,
});
```

The root component renders on the server; the tour stays idle there and starts in the browser.

## Troubleshooting

| Symptom                                              | Cause and fix                                                                                                                                        |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `useCreateTour` errors in a Next.js server component | Hooks need a client component: put the tour in a file starting with `'use client'`.                                                                  |
| `start()` resolves `false` with `NOT_IN_BROWSER`     | It ran on the server. Call it from an event handler, an effect, or `autoStart`.                                                                      |
| The tour skips a step on another route               | The target did not appear within `missingTarget.timeout` (default 3 s); raise it for slow routes.                                                    |
| Two overlays in development                          | Two different `id`s started at once, or a tour created outside React/Vue lifecycle without `destroy()`. Tours with the same `id` replace each other. |
| Unstyled card                                        | The stylesheet is not imported; see each framework above.                                                                                            |
| React content in the card does not render            | The tour is not inside `<TourProvider tour={tour}>` (a warning is logged).                                                                           |
| Vue slot content does not render                     | The slot must be defined on the `<TourProvider>` that receives the tour.                                                                             |
