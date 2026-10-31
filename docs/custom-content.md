# Custom content

Tour content is plain text by default. Everything richer goes through explicit extension points,
so the trust decision is always yours and visible in code.

## What is safe by default

- `title`, `description`, `category`, labels and action labels are inserted as **text**. A title of
  `<img onerror=...>` shows those characters; it never becomes markup.
- `media` URLs must be http(s), relative, `blob:`, or `data:image/` / `data:video/` URLs; anything
  else (for example `javascript:`) is rejected by validation and again at render time.
- SVG markup icons are sanitized (see [icons](icons.md#svg-markup)).

## Media

```ts
content: {
  title: 'Weekly report',
  media: { type: 'image', src: '/img/report.png', alt: 'The weekly report', width: 640, height: 360 },
}
```

Images need `alt` (use `''` for decorative images) and load lazily. Videos need a `label`, show
native controls, and `autoplay` (which implies muted) is ignored for users who prefer reduced
motion.

## Actions

```ts
content: {
  title: 'Invite your team',
  actions: [
    { label: 'Invite now', variant: 'primary', onClick: ({ tour }) => openInviteDialog().then(() => tour.next()) },
    { label: 'Later', variant: 'ghost', action: 'skip' },
  ],
}
```

Built in `action`s: `next`, `previous`, `complete`, `skip`, `close`, `nextPage`, `previousPage`.
`onClick` receives `{ tour, step, pageIndex }`; a thrown error or rejected promise is logged and
does not affect the tour. Variants: `primary`, `secondary` (default), `ghost`.

## Vanilla: DOM content

`render` mounts anything into a container Tourvane owns and removes:

```ts
content: {
  title: 'Usage this month',
  render: ({ container, step, pageIndex }) => {
    const chart = mountChart(container, { compact: true });
    return () => chart.destroy(); // runs when the page or step changes, or the tour ends
  },
}
```

The container is inside the card, so focus trapping, positioning (the card resizes around your
content) and keyboard handling keep working. If you insert HTML yourself (`innerHTML`), sanitizing
it is your responsibility.

## React

With `@tourvane/react`, any content, page, icon or custom indicator can be React:

```tsx
const steps: ReactTourStep[] = [
  {
    id: 'billing',
    target: '#billing',
    content: {
      title: 'Billing',
      icon: <CreditCard />, // any element, e.g. from lucide-react
      body: <PlanPicker />, // or ({ step, pageIndex }) => <PlanPicker page={pageIndex} />
    },
    indicator: { type: 'custom', content: <NewBadge /> },
  },
];
```

React content is rendered with portals by `<TourProvider>`, so it is part of your component tree:
context providers, state libraries, routers and suspense all work, and hooks run normally. Pages of
multi content cards accept `body` too. Wrap the area that uses the tour in
`<TourProvider tour={tour}>`; without it, React content cannot render and a warning is logged.

## Vue

With `@tourvane/vue`, `body`, `icon` and custom indicator `content` accept a component, a component
with props, or a named slot of `<TourProvider>`:

```ts
const steps: VueTourStep[] = [
  { id: 'a', content: { title: 'Plans', body: PlanPicker } },
  { id: 'b', content: { title: 'Team', body: { component: TeamList, props: { compact: true } } } },
  {
    id: 'c',
    content: { title: 'Tip', body: { slot: 'tip' } },
    indicator: { type: 'custom', content: { slot: 'badge' } },
  },
];
```

```vue
<TourProvider :tour="tour">
  <App />
  <template #tip="{ step, pageIndex }">
    <p>Slot content for {{ step.id }}, page {{ pageIndex + 1 }}</p>
  </template>
</TourProvider>
```

Components receive `tour`, `step` and `pageIndex` as props (plus your `props`); slots receive them
as slot props. Content is teleported, so `inject`, plugins, the router and reactivity work as
usual.

## Building your own card

For complete control, use `createHeadlessTour()` and render from `tour.getState()` and
`tour.getCurrentStep()` yourself, positioning your element with `createFloatingPositioning().anchor()`.
You then own focus management, keyboard handling and ARIA, which the built in renderer otherwise
provides.
