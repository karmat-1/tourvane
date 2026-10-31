# Changelog

All notable changes to `@tourvane/core`, `@tourvane/react` and `@tourvane/vue`. The packages are
versioned together; see [docs/releasing.md](docs/releasing.md).

## Unreleased

## 0.1.0

Initial release.

- Framework agnostic engine (`createHeadlessTour`) with lifecycle (`start`, `stop`, `pause`,
  `resume`, `complete`, `skip`, `close`, `destroy`), tour navigation and independent card page
  navigation, typed events with a documented order, bounded target resolution with `skip`,
  `center`, `error` and `stop` policies, `beforeEnter`/`afterLeave` hooks with abort signals, and
  opt in persistence with pluggable storage.
- DOM renderer (`createTour`, `createDomRenderer`): indicators (number, icon, dot, custom), single
  and multi content guide cards, spotlight overlay, top layer rendering, focus management, keyboard
  navigation, live announcements, light, dark and auto themes, and reduced motion support.
- Floating UI based positioning behind the `PositioningAdapter` interface.
- Optional, tree-shakable built-in icons (`@tourvane/core/icons`) and support for Lucide,
  Heroicons, Font Awesome, React and Vue components, SVG nodes, sanitized SVG markup and custom
  mount functions.
- `@tourvane/react`: `useCreateTour`, `useTour`, `useTourState`, `useTourEvent`, `useTourAnchor`,
  `<TourProvider>`, React content through portals; StrictMode and server rendering safe.
- `@tourvane/vue`: `useCreateTour`, `useTour`, `provideTour`, `<TourProvider>` with slots, the
  `v-tour` directive and `TourvanePlugin`; server rendering safe.
- Script tag build (`dist/tourvane.global.js`, `window.Tourvane`).
