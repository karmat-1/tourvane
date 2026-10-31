# Styling and theming

Import the stylesheet once:

```ts
import '@tourvane/core/styles.css';
```

It does not reset or theme your application: every selector is scoped to `.tv-root`, the tour's
own root element, and its `tv-` prefixed descendants. The card inherits your page's font by
default.

## Themes

```ts
createTour({ id: 'tour', steps, theme: 'dark' }); // 'light' (default), 'dark' or 'auto'
```

`auto` follows `prefers-color-scheme`. If your app has its own theme switch, pass its current
value and recreate (or `setSteps`) as needed, or override the variables under your own selector.

## CSS variables

Set them on `.tv-root`, or on a class you pass as `className` to scope them to one tour.

| Variable                | Light default          | Purpose                                           |
| ----------------------- | ---------------------- | ------------------------------------------------- |
| `--tv-primary`          | `#2450f0`              | Primary buttons, accents, active page dot         |
| `--tv-primary-hover`    | `#1b3fd0`              |                                                   |
| `--tv-on-primary`       | `#ffffff`              | Text on primary                                   |
| `--tv-accent`           | `#12b8e8`              | End of the progress bar gradient                  |
| `--tv-surface`          | `#ffffff`              | Card background                                   |
| `--tv-surface-muted`    | `#f3f6fc`              | Icon tiles, pager, hover                          |
| `--tv-text`             | `#0f172a`              |                                                   |
| `--tv-text-muted`       | `#475569`              | Descriptions, progress                            |
| `--tv-border`           | `rgba(15,23,42,.1)`    |                                                   |
| `--tv-focus-ring`       | `#2450f0`              | Focus outlines                                    |
| `--tv-radius`           | `14px`                 | Card corners                                      |
| `--tv-radius-sm`        | `8px`                  | Buttons, media                                    |
| `--tv-shadow`           | layered shadow         | Card shadow                                       |
| `--tv-card-width`       | `340px`                | Anchored card width (centered cards +60px)        |
| `--tv-card-padding`     | `18px`                 |                                                   |
| `--tv-gap`              | `12px`                 | Spacing between sections                          |
| `--tv-font-family`      | `inherit`              |                                                   |
| `--tv-font-size`        | `14px`                 |                                                   |
| `--tv-title-size`       | `16px`                 |                                                   |
| `--tv-line-height`      | `1.5`                  |                                                   |
| `--tv-overlay-color`    | `15, 23, 42`           | RGB triplet; opacity comes from `overlay.opacity` |
| `--tv-spotlight-ring`   | `rgba(36,80,240,.55)`  | Ring around the target                            |
| `--tv-indicator-bg`     | `var(--tv-primary)`    | Indicator fill (per indicator: `color`)           |
| `--tv-indicator-fg`     | `var(--tv-on-primary)` |                                                   |
| `--tv-indicator-border` | `2px solid #fff`       | (per indicator: `border`)                         |
| `--tv-duration`         | `180ms`                | Transition length                                 |
| `--tv-easing`           | ease out curve         |                                                   |
| `--tv-z-index`          | `2147483000`           | Only without Popover API support                  |

The dark theme overrides the color variables. Text and controls meet WCAG AA contrast in both
themes; keep that in mind when you change colors.

```css
/* Brand the tour */
.tv-root {
  --tv-primary: #7c3aed;
  --tv-primary-hover: #6d28d9;
  --tv-focus-ring: #7c3aed;
  --tv-radius: 8px;
  --tv-font-family: 'Inter', sans-serif;
}
```

## Classes

Tour level `className` goes on the root; step level `className` on that step's card; indicator
`className` on the indicator. Useful selectors:

| Selector                                               | Element                                 |
| ------------------------------------------------------ | --------------------------------------- |
| `.tv-root[data-tourvane="<id>"]`                       | A specific tour's root                  |
| `.tv-card`, `.tv-card--centered`                       | The card; centered cards                |
| `.tv-card[data-step-id="<id>"]`                        | The card for a step                     |
| `.tv-card[data-placement^="top"]`                      | Card position, set after positioning    |
| `.tv-card__header`, `__icon`, `__category`             | Header parts                            |
| `.tv-card__title`, `__description`                     | Text                                    |
| `.tv-card__page`, `__page-title`                       | The page section of multi content cards |
| `.tv-card__media`, `__custom`, `__actions`             | Optional sections                       |
| `.tv-pager`, `.tv-pager__dot[data-active]`             | Page navigation                         |
| `.tv-card__footer`, `__progress`, `__nav`              | Tour navigation                         |
| `.tv-btn--primary`, `--secondary`, `--ghost`, `--icon` | Buttons                                 |
| `.tv-card__arrow[data-side]`                           | The arrow                               |
| `.tv-overlay`, `.tv-spotlight`                         | Backdrop and ring                       |
| `.tv-indicator[data-type][data-active]`                | Indicators                              |

Classes and data attributes listed here are part of the public API and follow semantic
versioning; other internal markup may change in minor releases.

## Motion

Cards fade and rise in, the spotlight glides between steps, active indicators pulse. With
`prefers-reduced-motion: reduce`, every animation and transition inside the tour is disabled and
scrolling to targets is instant.
