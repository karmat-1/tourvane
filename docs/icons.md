# Icons

Icons are optional. Tourvane never requires an icon library, and none of the supported formats
pulls one in.

Icons appear in card headers (`content.icon`), page titles (`pages[].icon`), icon indicators,
custom actions (`actions[].icon`), and the built-in controls (close, previous, next, done, page
arrows).

## Ways to specify an icon

```ts
icon: 'chart'                                   // a registered name
icon: { name: 'chart', label: 'Revenue' }       // a registered name with an accessible label
icon: { nodes: [['path', { d: 'M4 20h16' }]] }  // SVG nodes (Lucide's IconNode format)
icon: { svg: '<svg viewBox="0 0 24 24">…</svg>' } // SVG markup, sanitized
icon: { mount: (el) => { … return cleanup } }   // render it yourself
```

Without a `label` an icon is decorative (`aria-hidden="true"`). With a `label` it gets
`role="img"` and that accessible name. Add a label only when the icon carries meaning that the
surrounding text does not.

## Built-in icons

```ts
import { chart, users, bell } from '@tourvane/core/icons';
// or every built-in icon: import { builtinIcons } from '@tourvane/core/icons';

createTour({ id: 'tour', icons: { chart, users, bell }, steps });
```

`arrowLeft`, `arrowRight`, `bell`, `chart`, `check`, `checkCircle`, `chevronLeft`, `chevronRight`,
`close`, `flag`, `help`, `info`, `lightbulb`, `play`, `pointer`, `sliders`, `sparkle`, `star`,
`users`. Each is a plain data object (24 px grid, 2 px stroke, `currentColor`), so importing one
costs about 100 bytes and the rest are tree-shaken; all of them together are under 1 kB gzipped.

Register icons per tour (`icons`) or for the whole page with `registerIcons({ chart })`. Tour
icons take precedence. An unregistered name logs a development warning and renders nothing.

### Replacing the built-in control icons

The card's own controls use the names `tv-close`, `tv-previous`, `tv-next`, `tv-done`,
`tv-page-previous` and `tv-page-next`. Register icons under those names to replace them:

```ts
createTour({ id: 'tour', steps, icons: { 'tv-next': { nodes: ChevronsRight } } });
```

## Lucide

```ts
import { ChartBar } from 'lucide'; // the framework free package: icons are IconNode arrays
content: {
  icon: {
    nodes: ChartBar;
  }
}
```

With React (`lucide-react`) or Vue (`@lucide/vue`), pass the component or element instead; see
below.

## React components (Lucide, Heroicons, Tabler, your own)

With `@tourvane/react`, an icon can be any React element, and a registry entry can be any
component:

```tsx
import { ChartBarIcon } from '@heroicons/react/24/outline';
import { Bell } from 'lucide-react';

useCreateTour({
  id: 'tour',
  icons: { chart: ChartBarIcon }, // rendered with aria-hidden
  steps: [
    { id: 'a', content: { title: 'Revenue', icon: 'chart' } },
    { id: 'b', content: { title: 'Alerts', icon: <Bell aria-label="Alerts" /> } }, // labeled
  ],
});
```

An element's `aria-label` becomes the icon's accessible label.

## Vue components

With `@tourvane/vue`, an icon or registry entry can be a component:

```ts
import { ChartBar } from '@lucide/vue';
useCreateTour({ id: 'tour', icons: { chart: ChartBar }, steps });
```

## Font Awesome

Using `@fortawesome/fontawesome-svg-core` without its DOM watcher:

```ts
import { icon } from '@fortawesome/fontawesome-svg-core';
import { faRocket } from '@fortawesome/free-solid-svg-icons';

content: {
  icon: {
    svg: icon(faRocket).html[0];
  }
} // as markup
content: {
  icon: {
    mount: (el) => void el.append(icon(faRocket).node[0]);
  }
} // as a node
```

## SVG markup

`{ svg }` strings are parsed with `DOMParser` and rebuilt from an allow list. Kept: `svg`, `g`,
`path`, `circle`, `ellipse`, `line`, `polyline`, `polygon`, `rect`, `defs`, gradients, `stop`,
`clipPath`, `mask`, `title`, `desc`, with geometry and presentation attributes. Dropped: scripts,
event handler attributes, `foreignObject`, `use`, `image`, `style` attributes and elements, and
any `url()` that does not point to a fragment in the same SVG. Markup that is not well formed SVG
renders nothing.

## Sizing and color

Icons render at `1em` and use `currentColor`. Header icons sit in a 36 px tile colored with
`--tv-primary`; adjust them with CSS:

```css
.my-tour .tv-card__icon {
  background: #fef3c7;
  color: #b45309;
}
```
