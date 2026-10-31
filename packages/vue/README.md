# @tourvane/vue

Vue 3 bindings for [Tourvane](https://github.com/karmat-1/tourvane) product tours. Vue 3.3+;
works with Nuxt.

```sh
npm install @tourvane/core @tourvane/vue
```

```vue
<script setup lang="ts">
import { TourProvider, useCreateTour, useTour, type VueTourStep } from '@tourvane/vue';
import '@tourvane/core/styles.css';
import RevenueSparkline from './RevenueSparkline.vue';

const steps: VueTourStep[] = [
  {
    id: 'stats',
    target: { anchor: 'stats' },
    content: { title: 'Your numbers', body: RevenueSparkline },
  },
  { id: 'tips', content: { title: 'Tips', body: { slot: 'tips' } } },
];
const tour = useCreateTour({ id: 'onboarding', steps });
const { state, start } = useTour(tour);
</script>

<template>
  <TourProvider :tour="tour">
    <section v-tour="'stats'">…</section>
    <button @click="start()">Take the tour ({{ state.status }})</button>
    <template #tips="{ step }">Tips for {{ step.id }}</template>
  </TourProvider>
</template>
```

Register `v-tour` and `<TourProvider>` globally with `app.use(TourvanePlugin)`, or import them
locally. See the [Vue guide](https://github.com/karmat-1/tourvane/blob/main/docs/vue.md).

## License

MIT
