# Vue

```sh
npm install @tourvane/core @tourvane/vue
```

Vue 3.3 or newer.

```ts
import { TourvanePlugin } from '@tourvane/vue';
app.use(TourvanePlugin); // optional: registers <TourProvider> and v-tour globally
```

## `useCreateTour(config, options?) → Tour`

Call it in `setup`. The renderer is attached on mount and the tour is destroyed when the component
(or effect scope) is disposed. During server rendering the tour exists but stays idle.

| Option      | Description                                                                  |
| ----------- | ---------------------------------------------------------------------------- |
| `autoStart` | `true` or `StartOptions`: start after mount                                  |
| `renderer`  | `DomRendererOptions`                                                         |
| `watch`     | A watch source; when it changes, `config.steps` is re-applied via `setSteps` |

## `<TourProvider :tour="tour">`

Provides the tour to `useTour()` and teleports Vue content into the tour. Named slots of the
provider can be used as content (`{ slot: 'name' }`) and receive `{ tour, step, pageIndex }`.

## `useTour(tour?) → TourController`

```ts
const {
  state,
  currentStep,
  isActive,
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

`state` is a read only shallow ref of the engine's snapshot; `currentStep` and `isActive` are
computed. The subscription is created only in the browser and released with the component. Without
a provider or argument it throws a descriptive error. `provideTour(tour)` provides a tour from any
component's `setup`.

## `v-tour`

```vue
<section v-tour="'billing'">…</section>
```

Registers the element as the named anchor `billing` (for `target: { anchor: 'billing' }`), follows
value changes, unregisters on unmount, and renders nothing extra on the server. Register it
globally with the plugin or locally (`directives: { tour: vTour }`).

## Vue content

`VueTourConfig` and `VueTourStep` accept, in addition to core content:

| Field                                            | Accepts                                                    |
| ------------------------------------------------ | ---------------------------------------------------------- |
| `content.body`, `pages[].body`                   | A component, `{ component, props }`, or `{ slot: 'name' }` |
| `content.icon`, `pages[].icon`, indicator `icon` | A component, e.g. `ChartBar` from `@lucide/vue`            |
| `indicator: { type: 'custom', content }`         | Same as `body`                                             |
| `icons` registry values                          | Components                                                 |

Components receive `tour`, `step` and `pageIndex` as props. See
[custom content](custom-content.md#vue).

## Example

```vue
<script setup lang="ts">
import { TourProvider, useCreateTour, useTour, type VueTourStep } from '@tourvane/vue';
import PlanPicker from './PlanPicker.vue';

const steps: VueTourStep[] = [
  { id: 'plans', target: { anchor: 'plans' }, content: { title: 'Plans', body: PlanPicker } },
  { id: 'tips', content: { title: 'Tips', body: { slot: 'tips' } } },
];
const tour = useCreateTour({ id: 'onboarding', steps });
const { state, start } = useTour(tour);
</script>

<template>
  <TourProvider :tour="tour">
    <section v-tour="'plans'">…</section>
    <button @click="start()">Take the tour ({{ state.status }})</button>
    <template #tips="{ step }">Tips for {{ step.id }}</template>
  </TourProvider>
</template>
```
