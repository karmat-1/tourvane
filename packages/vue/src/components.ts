import { registerAnchor, type Tour } from '@tourvane/core';
import {
  defineComponent,
  h,
  onBeforeUnmount,
  onMounted,
  provide,
  Teleport,
  type ObjectDirective,
  type PropType,
  type Plugin,
} from 'vue';
import { TOUR_KEY } from './composables';
import { storesByTour } from './teleports';

/**
 * Provides `tour` to descendants and teleports Vue content (components and named slots) into
 * the tour's cards and indicators. Slots receive `{ tour, step, pageIndex }`.
 */
export const TourProvider = defineComponent({
  name: 'TourProvider',
  props: {
    tour: { type: Object as PropType<Tour>, required: true },
  },
  setup(props, { slots }) {
    provide(TOUR_KEY, props.tour);
    const store = storesByTour.get(props.tour);
    onMounted(() => {
      if (store) store.hosts += 1;
    });
    onBeforeUnmount(() => {
      if (store) store.hosts -= 1;
    });
    return () => [
      slots.default?.(),
      ...(store?.entries.value ?? []).map((entry) => {
        const ctx = entry.ctx ?? {};
        const child =
          entry.content.kind === 'slot'
            ? slots[entry.content.name]?.(ctx)
            : h(entry.content.component, { ...ctx, ...entry.content.props });
        return h(Teleport, { key: entry.key, to: entry.container }, child ? [child].flat() : []);
      }),
    ];
  },
});

/** Imperatively provide a tour to descendants of the current component. */
export function provideTour(tour: Tour): void {
  provide(TOUR_KEY, tour);
}

type AnchorEl = HTMLElement & { __tourvaneAnchor?: () => void };

/**
 * `v-tour="'reports'"` registers the element as the anchor `reports`, for steps with
 * `target: { anchor: 'reports' }`. It follows value changes and unregisters on unmount.
 */
export const vTour: ObjectDirective<AnchorEl, string> = {
  mounted(el, binding) {
    if (binding.value) el.__tourvaneAnchor = registerAnchor(binding.value, el);
  },
  updated(el, binding) {
    if (binding.value === binding.oldValue) return;
    el.__tourvaneAnchor?.();
    el.__tourvaneAnchor = binding.value ? registerAnchor(binding.value, el) : undefined;
  },
  beforeUnmount(el) {
    el.__tourvaneAnchor?.();
    el.__tourvaneAnchor = undefined;
  },
  // On the server the directive renders nothing extra.
  getSSRProps: () => ({}),
};

/** `app.use(Tourvane)` registers `<TourProvider>` and `v-tour` globally. */
export const TourvanePlugin: Plugin = {
  install(app) {
    app.component('TourProvider', TourProvider);
    app.directive('tour', vTour);
  },
};
