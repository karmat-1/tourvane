# Architecture

This document records how Tourvane is put together and why. It is written for contributors and
for anyone evaluating whether Tourvane fits their stack.

## Packages

| Package           | Responsibility                                                                                                                                                                        |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@tourvane/core`  | Headless engine, target resolution, persistence, positioning adapter (Floating UI), the framework neutral DOM renderer, optional icons (`/icons`) and the stylesheet (`/styles.css`). |
| `@tourvane/react` | Hooks (`useCreateTour`, `useTour`, `useTourAnchor`, `useTourEvent`), `<TourProvider>`, React content through portals.                                                                 |
| `@tourvane/vue`   | Composables (`useCreateTour`, `useTour`), `<TourProvider>` with slots, the `v-tour` directive, a plugin.                                                                              |

There is no separate vanilla package: plain JavaScript uses `@tourvane/core` directly, and the
script tag build (`dist/tourvane.global.js`) exposes the same API as `window.Tourvane`. There is no
icons package either: the built-in set is about 2 kB in total and lives behind the
`@tourvane/core/icons` entry point, where every icon tree-shakes independently.

TanStack Router and TanStack Start use `@tourvane/react`; they are routers and a meta framework,
not rendering frameworks, so they need examples rather than an adapter.

## Layers

```
┌────────────────────────────────────────────────────────────────────────────┐
│  React adapter / Vue adapter        (framework content via portals/teleport) │
├────────────────────────────────────────────────────────────────────────────┤
│  DOM renderer        card · indicators · overlay · focus · keyboard · a11y   │
├──────────────────────────────┬─────────────────────────────────────────────┤
│  Positioning adapter         │  Engine                                      │
│  (Floating UI by default)    │  lifecycle · tour steps · card pages ·       │
│                              │  targets · events · persistence              │
└──────────────────────────────┴─────────────────────────────────────────────┘
```

- **Engine** (`createHeadlessTour`): owns all behavior. It never touches the DOM until `start()`,
  so creating a tour during server rendering is safe. It exposes an immutable state snapshot via
  `subscribe()`/`getState()` and typed events via `on()`.
- **Renderer** (`TourRenderer.attach(tour) → detach`): anything that draws a tour. The built in
  `createDomRenderer()` subscribes to the engine and reconciles plain DOM. It holds no tour state
  of its own.
- **Positioning adapter** (`PositioningAdapter`): `anchor()`, `observe()` and `getVisibleRect()`.
  The default implementation is a thin layer over Floating UI's `computePosition`, `autoUpdate`
  and middleware.

## Decisions

### 1. One accessible renderer, framework content projected into it

The React and Vue adapters do not reimplement the card. They attach the same DOM renderer and
translate framework content (React nodes, Vue components and slots) into the core's neutral
`ContentRenderer` contract: `(ctx: { container, tour, step, pageIndex }) => cleanup`. The adapter's
provider then renders the content with `createPortal` (React) or `<Teleport>` (Vue) into that
container.

Why: focus management, keyboard handling, ARIA wiring, positioning and cleanup are the hard parts
of a tour library. Implementing them once means each fix lands everywhere. Portals keep framework
content inside the app's component tree, so it sees context, stores, routers and reactivity as if
it were rendered in place. No React elements or VNodes ever cross into core types.

Trade-off: the card's markup is fixed. Deep customization goes through CSS variables, class
names, custom content, and custom actions. A fully custom card can still be built on the headless
engine plus the positioning adapter.

### 2. Floating UI computes geometry; Tourvane decides what to anchor

Cards use `offset`, `flip`, `size`, `shift`, `arrow` and `hide` middleware; indicators use
`offset` with an alignment offset to sit on a target's corner; the spotlight uses `autoUpdate` to
follow its target and Floating UI's `getOverflowAncestors` to clip itself to scroll containers.
Tourvane adds two policies on top: a minimum readable card height (below it the card is allowed
to overlap a huge target instead of shrinking to nothing), and cross axis shifting only for cards.

### 3. Two independent navigation state machines

`state.stepIndex` (tour) and `state.pageIndex` (card pages) are separate. Page navigation is
clamped to the card: the pager and the arrow keys stop at the first and last page and never change
the step. Only tour level actions (`next()`, the footer's Next/Done, `goTo()`) change steps. A step
is always entered on its first page, including when navigating back to it.

### 4. The engine is the single source of truth

Adapters read `tour.getState()` (React via `useSyncExternalStore`, Vue via a shallow ref updated
from `subscribe`). Snapshots are frozen and only replaced when something changed, so they are
safe as external store snapshots and hydrate identically on server and client (`status: 'idle'`).

### 5. Navigation: the latest request wins

Every navigation increments a token and aborts the previous navigation's `AbortSignal` (passed to
`beforeEnter`/`afterLeave`). Stale navigations never emit `stepChange`. While a navigation is
pending, the previous step stays on screen; if its target disappears (often because the next
step's `beforeEnter` changed route), the card hides instead of competing with the navigation.

### 6. Bounded target resolution

`waitForTarget` resolves when the target exists and is visible, and always settles: by a match,
the configured timeout (default 3 s), or an abort. It combines a `MutationObserver`, the anchor
registry and a 200 ms poll (for changes no observer reports, such as stylesheet driven visibility).
What happens on timeout is a per step policy: `skip`, `center`, `error` or `stop`.

### 7. The top layer instead of z-index

The overlay root is a `popover="manual"` element shown with `showPopover()`, which places it in
the browser's top layer above every stacking context, `overflow: hidden` ancestor and z-index in
the page. Browsers without the Popover API fall back to `position: fixed` with a configurable
`--tv-z-index`. When the target is inside an open modal `<dialog>`, the root is mounted inside that
dialog so the tour stays interactive above it.

### 8. Light DOM with scoped classes, not Shadow DOM

Every rule in the stylesheet is scoped to `.tv-root` and its `tv-` prefixed descendants, and the
root neutralizes user agent popover styles. Shadow DOM would isolate styles more strongly but
would also cut framework content off from the host's CSS and design system, which defeats the
point of custom content.

### 9. Modal versus non modal

A blocking overlay makes the tour modal: `aria-modal="true"`, focus trapped in the card, Escape
closes. A click through overlay (`overlay: { clickThrough: true }`), `overlay: false`, or a step
with `allowTargetInteraction` is non modal: no focus trap, `aria-modal="false"`, and arrow keys
only act while focus is inside the tour so the page keeps its own keyboard behavior.

### 10. Persistence stores progress, not content

Persisted records contain only `{ version, status, stepId, updatedAt }`. Storage failures (private
modes, quotas, sandboxed frames, custom adapters) are reported as recoverable `STORAGE_FAILED`
errors and never break a tour. Writes are serialized so asynchronous adapters see them in order.

### 11. Security boundaries

- Titles, descriptions and labels are always inserted as text, never HTML.
- SVG markup icons are parsed and rebuilt from an allow list of elements and attributes; scripts,
  event handlers, `foreignObject`, styles and external references are dropped.
- Media URLs are limited to http(s), relative, `blob:` and `data:image/`/`data:video/` URLs, at
  validation time and again at render time.
- Arbitrary HTML is only possible through custom content, where the consumer owns the trust
  decision.

## Lifecycle guarantees

- `destroy()` is idempotent. It ends an active tour through `stop()` (persisted progress is kept),
  aborts pending navigations, disconnects observers, removes listeners and the overlay, and clears
  event handlers and subscribers.
- Each renderer owns exactly one root; detaching is idempotent.
- Starting a tour whose `id` matches a running instance stops the older instance first, which
  removes duplicate overlays caused by hot module replacement or remounts.
- The React adapter defers `destroy()` by one task on unmount so StrictMode's development remount
  reuses the same instance; the Vue adapter destroys on scope disposal.

These guarantees are covered by unit tests (`packages/*/tests`) and by browser tests that count
live listeners and observers before and after (`e2e/playground.spec.ts`).
