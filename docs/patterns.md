# Patterns

A step can show a **guide card**, an **indicator**, or both. Which one you get follows from the
step's `content` and `indicator` fields.

| Step has                   | Renders                                                  |
| -------------------------- | -------------------------------------------------------- |
| `content` without `target` | A centered card (welcome and summary screens)            |
| `content` with `target`    | A card anchored to the target, with spotlight and arrow  |
| `indicator` with `target`  | Only the indicator; clicking it advances the tour        |
| `content` and `indicator`  | Both; the indicator is decorative while the card is open |

## Pattern A: indicators

```ts
{
  id: 'analytics',
  target: '[data-tour="analytics"]',
  indicator: { type: 'number', value: 1, size: 'md', animation: 'pulse' },
}
```

| Type     | Shows                                  | Extra fields                |
| -------- | -------------------------------------- | --------------------------- |
| `number` | `value`, or the step number by default | `value?: number \| string`  |
| `icon`   | An icon                                | `icon: IconSpec` (required) |
| `dot`    | A small dot                            |                             |
| `custom` | Your own DOM (or React/Vue content)    | `render: ContentRenderer`   |

Shared options:

| Option      | Default                   | Notes                                                     |
| ----------- | ------------------------- | --------------------------------------------------------- |
| `size`      | `'md'`                    | `'sm'` (20px), `'md'` (26px), `'lg'` (34px) or 4 to 96 px |
| `shape`     | `'circle'`                | `'circle'`, `'rounded'`, `'square'`                       |
| `color`     | theme primary             | Any CSS color                                             |
| `border`    | `2px solid` surface color | CSS border shorthand                                      |
| `animation` | `'pulse'`                 | `'pulse'`, `'ripple'`, `'none'`; off with reduced motion  |
| `placement` | `'top-end'`               | Edge or corner of the target the marker is centered on    |
| `offset`    | none                      | `{ x, y }` in px, applied after placement                 |
| `label`     | `"Step N: <title>"`       | Accessible name of interactive indicators                 |
| `onClick`   | see below                 | `'next'`, `'activate'` or `'none'`                        |
| `className` | none                      | Added to the indicator element                            |

Clicking an indicator: on an indicator only step it advances the tour (`'next'`); an inactive
indicator shown with `indicators: 'all'` jumps to its step (`'activate'`); the indicator of a step
whose card is open does nothing (`'none'`) and is hidden from assistive technology, because the card
carries the same information. Interactive indicators are `<button>`s with an accessible name.

`indicators: 'all'` (a tour option) shows the indicators of every step whose target is on screen,
not just the current one, so users can jump around. They follow their targets through scrolling
and DOM changes and disappear when a target is removed or hidden.

## Pattern B: single content guide card

```ts
{
  id: 'analytics',
  target: '[data-tour="analytics"]',
  placement: 'bottom',
  content: {
    icon: 'chart',
    category: 'Analytics',
    title: 'Analytics overview',
    description: 'Monitor your key performance indicators.',
    media: { type: 'image', src: '/img/analytics.png', alt: 'The analytics panel' },
    actions: [{ label: 'Open docs', onClick: () => window.open('/docs') }],
  },
}
```

Every field is optional, and sections without content are not rendered at all: a card with only a
title and description is just a title and a description, plus the tour controls.

The card's chrome:

- **Header**: icon and category (only if set), and a close button (`showClose`).
- **Footer**: tour progress (`Step 2 of 4`, `showProgress`), Skip (`showSkip`, hidden on the last
  step), Back (`showPrevious`, hidden on the first step), and Next, which reads Done on the last
  step. A thin progress bar along the top edge mirrors the tour progress.

## Pattern C: multi content card

```ts
{
  id: 'settings',
  target: '[data-tour="settings"]',
  content: {
    title: 'Workspace settings',
    pages: [
      { id: 'general', title: 'General', description: 'Manage workspace preferences.' },
      { id: 'members', title: 'Members', icon: 'users', description: 'Manage workspace access.' },
      { id: 'notifications', title: 'Notifications', description: 'Configure update preferences.' },
    ],
  },
}
```

Each page supports the same fields as a single content card (`title`, `description`, `icon`,
`media`, `render`, `actions`). The card's own `title` names the dialog; page titles render as
subheadings.

### Pages and steps are separate

The card shows two kinds of progress so they are never confused:

- **Page progress**: the pager inside the card (previous and next page buttons and dots).
- **Tour progress**: "Step 2 of 4" and the bar at the top of the card.

| Action                                 | Effect                                                    |
| -------------------------------------- | --------------------------------------------------------- |
| Pager next / `tour.nextPage()`         | Next page; on the last page nothing happens               |
| Pager previous / `tour.previousPage()` | Previous page; on the first page nothing happens          |
| Right / Left arrow key                 | Same as the pager while the step has pages                |
| Footer Next / `tour.next()`            | Next **step**, from any page                              |
| Footer Back / `tour.previous()`        | Previous **step**, from any page                          |
| Entering a step (either direction)     | Starts on its first page                                  |
| `tour.goToPage(i)`                     | Jumps to page `i`; ignored while a step change is pending |

So a user can read all three pages of step 2 without ever advancing to step 3, and reaching the
last page never advances the tour by itself. To move on from the last page with one click, add an
explicit action to that page:

```ts
pages: [
  { title: 'General' },
  { title: 'Members', actions: [{ label: 'Continue', action: 'next', variant: 'primary' }] },
];
```

The engine reports pages in `state.pageIndex` and `state.pageCount` (1 for single content cards)
and emits `pageChange` events.
