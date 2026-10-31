# React

```sh
npm install @tourvane/core @tourvane/react
```

React 18 and 19 are supported. The package is marked `'use client'`, so in the Next.js App Router
it can be imported from client components (see [server rendering](ssr.md)).

## `useCreateTour(config, options?) → Tour`

Creates one tour for the lifetime of the component and attaches the DOM renderer after mount.

```tsx
const tour = useCreateTour({ id: 'onboarding', steps }, { autoStart: false, deps: [user.plan] });
```

| Option      | Description                                                                          |
| ----------- | ------------------------------------------------------------------------------------ |
| `autoStart` | `true` or `StartOptions`: start once mounted in the browser                          |
| `renderer`  | `DomRendererOptions` (`container`, `positioning`, `topLayer`)                        |
| `deps`      | When any value changes, `config.steps` is re-read and applied with `tour.setSteps()` |

- The instance is **never recreated on re-render**; the configuration is read once. Use `deps` to
  apply new steps, or call `tour.setSteps()` yourself.
- It is destroyed on unmount. Under StrictMode, React's development unmount and remount is absorbed
  (destruction is deferred by one task and cancelled by the remount), so there is exactly one tour
  and one overlay.
- On the server it creates an idle tour and touches nothing.

`config` accepts everything `createTour()` does, plus React content (below).

## `<TourProvider tour={tour}>`

Provides the tour to `useTour()` and renders React content into the tour through portals. Place it
around the part of the tree that controls or contains the tour; content rendered through it can use
every context above the provider.

## `useTour(tour?) → TourController`

```tsx
const {
  state,
  currentStep,
  start,
  next,
  previous,
  goTo,
  nextPage,
  previousPage,
  goToPage,
  skip,
  close,
  complete,
  stop,
  pause,
  resume,
  tour,
} = useTour();
```

Reads the tour from the nearest provider (or the argument). `state` is the engine's snapshot via
`useSyncExternalStore`: there is no second copy of the state, and server and client render the
same initial value. Methods are stable across renders. Throws a descriptive error outside a
provider when no tour is passed.

## `useTourState(tour) → TourState`

Just the state, for components that do not need the methods.

## `useTourEvent(tour, event, handler)`

Subscribes for the component's lifetime. The handler can change on every render without
resubscribing.

```tsx
useTourEvent(tour, 'complete', () => analytics.track('onboarding_completed'));
```

## `useTourAnchor(name) → ref callback`

Registers an element as a named target, for steps with `target: { anchor: name }`. Survives
re-renders and unregisters on unmount, so a tour waiting for the element picks it up as soon as it
mounts.

```tsx
const ref = useTourAnchor('billing');
return <section ref={ref}>…</section>;
```

## React content

Anywhere core accepts content, React flavored configuration (`ReactTourConfig`, `ReactTourStep`)
also accepts:

| Field                                            | Accepts                                                                   |
| ------------------------------------------------ | ------------------------------------------------------------------------- |
| `content.body`, `pages[].body`                   | A node, or `({ tour, step, pageIndex }) => node`                          |
| `content.icon`, `pages[].icon`, indicator `icon` | An element, e.g. `<ChartBar />` (its `aria-label` becomes the icon label) |
| `indicator: { type: 'custom', content }`         | A node or render function                                                 |
| `icons` registry values                          | Components, e.g. `{ chart: ChartBarIcon }`                                |

See [custom content](custom-content.md#react).

## Recipes

**Start once per user**

```tsx
useEffect(() => {
  void tour.loadProgress().then((progress) => {
    if (!progress) void tour.start();
  });
}, [tour]);
```

**A tour across routes**: create it in a layout that stays mounted and navigate in `beforeEnter`;
see the Next.js and TanStack examples in [server rendering](ssr.md).

**A tour for one page**: create it in that page's component; leaving the page destroys it and
removes its UI.
