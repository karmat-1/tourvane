# API reference

Everything here is exported from `@tourvane/core` unless noted. All types are exported too
(`import type { TourStep } from '@tourvane/core'`).

## Creating tours

### `createTour(config, options?) → Tour`

Creates a tour with the built in DOM renderer attached. Safe on the server: nothing touches the
DOM until `start()`. `destroy()` also detaches the renderer.

`options.renderer` accepts either a custom `TourRenderer` or `DomRendererOptions`:

| `DomRendererOptions` | Default                       | Description                                                         |
| -------------------- | ----------------------------- | ------------------------------------------------------------------- |
| `container`          | `document.body`               | Element (or function returning one) the overlay root is appended to |
| `positioning`        | `createFloatingPositioning()` | A `PositioningAdapter`                                              |
| `topLayer`           | `true`                        | Use the Popover API top layer when supported                        |

When the current target is inside an open modal `<dialog>`, the root is placed inside that dialog
regardless of `container`, so the tour is not made inert by the dialog.

### `createHeadlessTour(config) → Tour`

The engine without any UI. Use it to build your own renderer, or attach one later with
`createDomRenderer(options).attach(tour)`, which returns a `detach()` function.

### `validateConfig(config)`

Throws one `TourvaneError` with code `INVALID_CONFIG` listing every problem. `createTour()` and
`createHeadlessTour()` call it for you.

## Tour configuration

```ts
interface TourConfig extends TourOptions {
  id: string; // unique per page; also the default persistence key
  steps: TourStep[]; // at least one
}
```

### Tour options

| Option                   | Type                               | Default                                  |
| ------------------------ | ---------------------------------- | ---------------------------------------- |
| `overlay`                | `boolean \| OverlayOptions`        | `true`                                   |
| `spotlight`              | `boolean \| SpotlightOptions`      | `true`                                   |
| `modal`                  | `boolean`                          | `true` when the overlay blocks the page  |
| `allowTargetInteraction` | `boolean`                          | `false`                                  |
| `placement`              | `Placement`                        | `'bottom'`                               |
| `offset`                 | `number` (px)                      | `12`                                     |
| `showProgress`           | `boolean`                          | `true`                                   |
| `showSkip`               | `boolean`                          | `true`                                   |
| `showClose`              | `boolean`                          | `true`                                   |
| `showPrevious`           | `boolean`                          | `true`                                   |
| `closeOnEscape`          | `boolean`                          | `true`                                   |
| `keyboard`               | `boolean` (arrow keys)             | `true`                                   |
| `autoFocus`              | `boolean`                          | `true`                                   |
| `restoreFocus`           | `boolean`                          | `true`                                   |
| `scrollIntoView`         | `boolean \| ScrollIntoViewOptions` | `{ block: 'center', inline: 'nearest' }` |
| `missingTarget`          | `MissingTargetPolicy`              | `{ timeout: 3000, action: 'skip' }`      |
| `indicators`             | `'active' \| 'all'`                | `'active'`                               |
| `arrow`                  | `boolean`                          | `true`                                   |
| `theme`                  | `'light' \| 'dark' \| 'auto'`      | `'light'`                                |
| `className`              | `string`                           | none                                     |
| `labels`                 | `Partial<TourLabels>`              | English defaults                         |
| `icons`                  | `Record<string, IconDefinition>`   | `{}`                                     |
| `persistence`            | `PersistenceOptions`               | off                                      |

- `OverlayOptions`: `opacity` (0 to 1, default `0.55`), `closeOnClick` (default `false`),
  `clickThrough` (default `false`; a click through overlay is never modal).
- `SpotlightOptions`: `padding` (default `8`), `radius` (default `10`).
- `MissingTargetPolicy`: `timeout` in ms, `action`: `'skip' | 'center' | 'error' | 'stop'`.
- `PersistenceOptions`: `storage` (default: a guarded `localStorage` adapter), `key` (default
  `tourvane:<id>`).
- `Placement`: `top`, `right`, `bottom`, `left`, each optionally suffixed with `-start` or `-end`.

`TourLabels` (all strings unless noted): `next` ("Next"), `previous` ("Back"), `done` ("Done"),
`skip` ("Skip tour"), `close` ("Close tour"), `nextPage` ("Next page"), `previousPage`
("Previous page"), `pages` ("Pages", the pager's group label), `dialog` ("Product tour", the card's
name when it has no title), and three functions: `stepProgress(current, total)`,
`pageProgress(current, total)` and `indicator(stepNumber, title)`.

### Steps

| Field                    | Type                                    | Notes                                            |
| ------------------------ | --------------------------------------- | ------------------------------------------------ |
| `id`                     | `string`                                | Required, unique                                 |
| `target`                 | `StepTarget`                            | Omit for a centered card                         |
| `content`                | `SingleContent \| MultiContent`         | See [patterns](patterns.md)                      |
| `indicator`              | `IndicatorSpec`                         | See [patterns](patterns.md#pattern-a-indicators) |
| `placement`              | `Placement`                             | Overrides the tour option                        |
| `offset`                 | `number`                                | Overrides the tour option                        |
| `spotlight`              | `boolean \| SpotlightOptions`           | Overrides the tour option                        |
| `allowTargetInteraction` | `boolean`                               | Overrides the tour option                        |
| `scrollIntoView`         | `boolean \| ScrollIntoViewOptions`      | Overrides the tour option                        |
| `missingTarget`          | `MissingTargetPolicy`                   | Merged over the tour option                      |
| `beforeEnter`            | `(ctx) => void \| PromiseLike<unknown>` | Awaited before the target is resolved            |
| `afterLeave`             | `(ctx) => void \| PromiseLike<unknown>` | Awaited once leaving the step is certain         |
| `className`              | `string`                                | Added to the card                                |
| `data`                   | `Record<string, unknown>`               | Free form; never persisted                       |

A step needs `content`, `indicator`, or both; an indicator only step needs a `target`.

`StepTarget` is `string` (CSS selector) `| Element | (() => Element | null | undefined) | { anchor: string }`.

Hook context: `{ tour, step: StepInfo, signal: AbortSignal }`. The signal aborts when the
navigation is superseded, the tour ends, or it is destroyed.

### Content

`SingleContent`: `title`, `description`, `category`, `icon`, `media`, `render`, `actions`.
`MultiContent`: `title`, `category`, `icon`, `pages: ContentPage[]` (at least one); each page has
`id`, `title`, `description`, `icon`, `media`, `render`, `actions`.

- `media`: `{ type: 'image', src, alt, width?, height? }` or
  `{ type: 'video', src, label, poster?, autoplay?, loop? }`.
- `render`: `(ctx: { container, tour, step, pageIndex }) => void | (() => void)`.
- `actions`: `{ label, variant?, icon?, id? }` plus either `action` (one of `'next'`,
  `'previous'`, `'complete'`, `'skip'`, `'close'`, `'nextPage'`, `'previousPage'`) or
  `onClick(ctx)`.

## The `Tour` instance

| Member                | Returns                              | Description                                                                                                                                    |
| --------------------- | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                  | `string`                             |                                                                                                                                                |
| `options`             | `ResolvedTourOptions`                | Options with defaults applied                                                                                                                  |
| `start(options?)`     | `Promise<boolean>`                   | Shows the first step (or `options.at`, or persisted progress). False if already active, destroyed, not in a browser, or no step could be shown |
| `stop()`              | `void`                               | Hides the tour without completing or dismissing it; a later `start()` resumes the same step                                                    |
| `next()`              | `Promise<boolean>`                   | Next step; on the last step completes the tour                                                                                                 |
| `previous()`          | `Promise<boolean>`                   | Previous step; false on the first step                                                                                                         |
| `goTo(step)`          | `Promise<boolean>`                   | By id or index                                                                                                                                 |
| `nextPage()`          | `boolean`                            | Next card page; never changes the step                                                                                                         |
| `previousPage()`      | `boolean`                            | Previous card page                                                                                                                             |
| `goToPage(index)`     | `boolean`                            |                                                                                                                                                |
| `complete()`          | `void`                               | Ends as completed                                                                                                                              |
| `skip()`              | `void`                               | Ends as dismissed (skipped)                                                                                                                    |
| `close(source?)`      | `void`                               | Ends as dismissed (closed); `source` is `'button' \| 'escape' \| 'backdrop' \| 'api'`                                                          |
| `pause()`             | `void`                               | Hides the UI and keeps the step                                                                                                                |
| `resume()`            | `Promise<boolean>`                   | Shows the paused step again, on the same page                                                                                                  |
| `destroy()`           | `void`                               | Releases everything; idempotent                                                                                                                |
| `getState()`          | `TourState`                          | Immutable snapshot; same object until something changes                                                                                        |
| `getCurrentStep()`    | `StepInfo \| null`                   | `{ id, index, config }`                                                                                                                        |
| `getStep(ref)`        | `StepInfo \| null`                   |                                                                                                                                                |
| `getSteps()`          | `StepInfo[]`                         |                                                                                                                                                |
| `setSteps(steps)`     | `void`                               | Replaces steps; a running tour stays on the same step id if it still exists, otherwise moves to the step now at its index                      |
| `subscribe(listener)` | `() => void`                         | Called after every state change                                                                                                                |
| `on(event, handler)`  | `() => void`                         | Typed event subscription; returns an unsubscribe function                                                                                      |
| `off(event, handler)` | `void`                               |                                                                                                                                                |
| `loadProgress()`      | `Promise<PersistedProgress \| null>` |                                                                                                                                                |
| `clearProgress()`     | `Promise<void>`                      |                                                                                                                                                |

Navigation methods resolve to `false` (and do nothing) when the tour is not running.

### `TourState`

| Field       | Description                                                                    |
| ----------- | ------------------------------------------------------------------------------ |
| `status`    | `'idle' \| 'running' \| 'paused' \| 'completed' \| 'dismissed' \| 'destroyed'` |
| `stepIndex` | Index of the visible step, `-1` when none                                      |
| `stepId`    | Id of the visible step or `null`                                               |
| `stepCount` | Number of steps                                                                |
| `pageIndex` | Visible page of the current card                                               |
| `pageCount` | Pages in the current card (1 for single content)                               |
| `target`    | Resolved target element, `null` for centered steps or while re-resolving       |
| `pending`   | A navigation is running hooks or waiting for a target                          |
| `endReason` | `'complete' \| 'skip' \| 'close' \| 'stop' \| 'error' \| null`                 |

## Events

See [lifecycle and events](lifecycle-and-events.md) for ordering guarantees.

| Event        | Payload                                     |
| ------------ | ------------------------------------------- |
| `start`      | `{ tour }`                                  |
| `beforeStep` | `{ from: StepInfo \| null, to, direction }` |
| `stepChange` | `{ from: StepInfo \| null, to, direction }` |
| `afterStep`  | `{ step }`                                  |
| `pageChange` | `{ step, from, to }`                        |
| `complete`   | `{ tour }`                                  |
| `skip`       | `{ step \| null }`                          |
| `close`      | `{ step \| null, source }`                  |
| `stop`       | `{ reason: 'api' \| 'error' }`              |
| `pause`      | `{ step \| null }`                          |
| `resume`     | `{ step \| null }`                          |
| `error`      | `{ error: TourvaneError }`                  |
| `destroy`    | `{ tour }`                                  |

Handlers run synchronously. A throwing handler is logged and never stops other handlers or the
tour. Errors thrown by custom content, icons or action handlers are logged by the renderer and do
not affect the tour either. Without an `error` handler, errors are logged with `console.warn` (development builds).

## Errors

`TourvaneError` has `code`, `recoverable`, `stepId` and `cause`.

| Code               | When                                                       | Recoverable |
| ------------------ | ---------------------------------------------------------- | ----------- |
| `INVALID_CONFIG`   | Thrown by `createTour`, `createHeadlessTour`, `setSteps`   | No          |
| `UNKNOWN_STEP`     | `goTo()` or `start({ at })` with an unknown step           | Yes         |
| `TARGET_NOT_FOUND` | A step's target did not appear in time                     | Yes         |
| `TARGET_REMOVED`   | The current target was removed and no replacement appeared | Yes         |
| `HOOK_FAILED`      | `beforeEnter` or `afterLeave` threw or rejected            | Yes         |
| `STORAGE_FAILED`   | Reading or writing persisted progress failed               | Yes         |
| `NOT_IN_BROWSER`   | `start()` called without a DOM                             | No          |

## Utilities

| Export                                        | Description                                                         |
| --------------------------------------------- | ------------------------------------------------------------------- |
| `registerAnchor(name, element)`               | Registers a named target; returns an idempotent unregister function |
| `resolveTargetNow(target)`                    | Resolves a `StepTarget` without waiting                             |
| `waitForTarget(target, { timeout, signal? })` | Resolves the element once present and visible, or `null`            |
| `isElementVisible(element)`                   | Connected, rendered and laid out                                    |
| `registerIcons(icons)`                        | Registers icons for every tour on the page                          |
| `renderIcon(document, spec, registry)`        | Renders an icon (used by custom renderers)                          |
| `sanitizeSvgMarkup(document, markup)`         | The SVG sanitizer used for markup icons                             |
| `localStorageAdapter()`                       | The default, exception safe storage adapter                         |
| `memoryStorageAdapter()`                      | An in memory adapter (`.data` is a `Map`)                           |
| `createFloatingPositioning()`                 | The default positioning adapter                                     |
| `DEFAULT_LABELS`                              | The English labels                                                  |
| `resolveStepSettings(step, options)`          | A step's effective placement, offset, spotlight and policies        |

## Extension interfaces

```ts
interface TourRenderer {
  attach(tour: Tour): () => void; // returns detach
}

interface PositioningAdapter {
  anchor(reference, floating, options: AnchorOptions, onPosition?): () => void;
  observe(reference, floating, onChange: () => void): () => void;
  getVisibleRect(element): Rect | null;
}

interface StorageAdapter {
  getItem(key): string | null | Promise<string | null>;
  setItem(key, value): void | Promise<void>;
  removeItem(key): void | Promise<void>;
}
```

`AnchorOptions`: `placement`, `offset`, `alignmentOffset?`, `arrow?`, `padding?` (default 8),
`flip?` (default true), `shift?` (default true), `fitViewport?` (default false).
