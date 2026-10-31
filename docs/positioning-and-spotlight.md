# Positioning and spotlight

## Placement

`placement` (tour or step) is the preferred side: `top`, `right`, `bottom`, `left`, optionally with
`-start` or `-end` alignment. Cards are positioned by Floating UI with these rules:

1. **Offset**: `offset` px (default 12) plus the spotlight padding, so the card never covers the
   highlight ring.
2. **Flip**: if the preferred side has no room, the opposite side is tried, then the other axis.
3. **Shift**: the card slides along its side to stay 8 px inside the viewport, and the arrow keeps
   pointing at the target.
4. **Size**: the card's maximum height is the space available on its side, but never less than a
   readable 240 px (or the viewport height on very small screens). When even that does not fit,
   typically a huge target on a phone, the card is allowed to overlap the target instead of
   shrinking to nothing.
5. **Hide**: when the target is scrolled out of view or clipped by a scroll container, the arrow
   disappears and the card stays reachable so the user can continue or leave.

Positions update on scroll (of every scrolling ancestor), resize, layout shifts, and size changes
of both the target and the card, so content that loads late (images, framework content) does not
leave the card misplaced.

Steps without a `target` render a centered card.

### Scrolling into view

Before a step shows, its target is scrolled into view with `scrollIntoView` options (default
`{ block: 'center', inline: 'nearest' }`), only if it is not already fully visible in the
viewport and every scroll container. Targets taller than the viewport are aligned to the top.
Scrolling is smooth unless the user prefers reduced motion. Set `scrollIntoView: false` to manage
scrolling yourself.

## Overlay and spotlight

```ts
createTour({
  id: 'tour',
  steps,
  overlay: { opacity: 0.4, closeOnClick: true },
  spotlight: { padding: 6, radius: 12 },
});
```

| Setting                           | Effect                                                                             |
| --------------------------------- | ---------------------------------------------------------------------------------- |
| `overlay: true` (default)         | Dims the page and blocks pointer events; the tour is modal                         |
| `overlay: { clickThrough: true }` | Dims the page but lets clicks through; non modal                                   |
| `overlay: false`                  | No dimming; non modal                                                              |
| `overlay: { closeOnClick: true }` | Clicking the dimmed area closes the tour (`close` event with `source: 'backdrop'`) |
| `spotlight: true` (default)       | Cuts a rounded hole around the target and draws a focus ring                       |
| `spotlight: false`                | No hole and no ring                                                                |
| `allowTargetInteraction: true`    | The target can be clicked and focused through the hole; the tour becomes non modal |

The overlay is a single SVG path with an even-odd hole. The dimmed area receives pointer events,
the hole does not, and the ring above the hole intercepts clicks unless target interaction is
allowed. Card, spotlight and target interaction are therefore controlled independently.

The spotlight follows the target while it scrolls and resizes, is clipped by the target's scroll
containers (it never highlights the part of a target hidden inside a scrolling list), and hides
when the target is scrolled out of view. Between steps the hole animates to its new position;
during scrolling it follows without delay.

## Layering

The tour's root element is shown in the browser's **top layer** with the Popover API, above every
stacking context, `overflow: hidden` ancestor and z-index on the page, without any z-index arms
race. Where the Popover API is unavailable, the root falls back to `position: fixed` with
`z-index: var(--tv-z-index)` (default `2147483000`).

If the current target is inside an open **modal `<dialog>`**, the root is mounted inside that
dialog (the rest of the page is inert while a modal dialog is open), so the tour stays usable.
For other containers, pass `createTour(config, { renderer: { container } })`.

## Indicators

Indicators are centered on an edge or corner of their target (`placement`, default `top-end`) with
Floating UI, follow it through scrolling and layout changes, and hide when the target is scrolled
out of view. They do not flip or shift: an indicator always marks its own target.

## Custom positioning

Every geometry call goes through the `PositioningAdapter` interface (`anchor`, `observe`,
`getVisibleRect`). Supply your own with `createTour(config, { renderer: { positioning } })`, or wrap
`createFloatingPositioning()` to adjust its behavior.
