# Accessibility

What the built in renderer does, and what remains your responsibility.

## Semantics

- The card is `role="dialog"`, named by its title (`aria-labelledby`) or by `labels.dialog` when it
  has none, and described by its description and the tour progress (`aria-describedby`).
- Headings: the card title is an `h2`; page titles in multi content cards are `h3`s.
- All controls are native `<button>`s. Icon only controls (close, page arrows) have accessible
  names from `labels`.
- The pager is a labeled group; page progress ("Page 2 of 3") is available as text to screen
  readers, while the dots are decorative.
- Interactive indicators are buttons named "Step N: title" (or `label`); decorative indicators and
  unlabeled icons are hidden from assistive technology.

## Modal and non modal tours

| Mode      | When                                                                                                         | Behavior                                                                                     |
| --------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| Modal     | Default: a blocking overlay                                                                                  | `aria-modal="true"`; Tab and Shift+Tab cycle within the card; focus that escapes is returned |
| Non modal | `overlay: false`, `overlay: { clickThrough: true }`, `modal: false`, or a step with `allowTargetInteraction` | `aria-modal="false"`; no focus trap; the page stays fully usable                             |

Tooltips are never trapped by default: only genuinely modal tours trap focus.

## Focus

- When a step shows, focus moves to its card (or to the indicator of an indicator only step), so
  keyboard and screen reader users land on the new content. Set `autoFocus: false` to opt out.
- Focus moves without scrolling the page.
- When the tour ends, is paused or destroyed, focus returns to the element that had it before the
  tour started (for example the Start tour button), if it still exists (`restoreFocus`).
- Every control has a visible focus outline (`--tv-focus-ring`).

## Keyboard

| Key                | Action                                                                                                |
| ------------------ | ----------------------------------------------------------------------------------------------------- |
| Tab / Shift+Tab    | Move between the card's controls (cycles in modal tours)                                              |
| Enter / Space      | Activate the focused control                                                                          |
| Escape             | Close the tour (`closeOnEscape`, default on)                                                          |
| Right / Left arrow | Next / previous page in a multi content card, otherwise next / previous step (`keyboard`, default on) |

Arrow keys only act while focus is inside the tour (or nowhere), and never while typing in a field,
so they do not interfere with the page. In a multi content card they stop at the first and last
page and never change the step. The tour can always be left without a mouse.

## Announcements

A polite live region announces page changes ("Page 2 of 3") and, when focus does not move into a
card, step changes ("Step 3 of 5: Export your data"). A focused dialog announces its own name and
description, so step changes are not read twice.

## Motion and contrast

`prefers-reduced-motion: reduce` disables all tour animations and transitions and makes target
scrolling instant. Default colors meet WCAG AA contrast for text and controls in the light and dark
themes.

## Verified

The browser suite runs axe-core against the card, pager and indicators in both themes, runs a full
keyboard only journey (start, step, page, Tab cycling, Escape, focus restored), and checks reduced
motion behavior, in Chromium, Firefox and WebKit.

## Your part

- Write meaningful titles and descriptions; they are the dialog's name and description.
- Give images `alt` text and videos a `label` (both are required by validation).
- Label icons that carry meaning; leave decorative ones unlabeled.
- Keep custom content accessible: it is rendered inside the dialog as is.
- If you change colors, keep text and controls at 4.5:1 contrast or better.
- Do not start tours automatically on every visit; use [persistence](lifecycle-and-events.md#persistence)
  to respect users who skipped or finished them.
