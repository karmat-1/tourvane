import {
  createDomRenderer,
  createHeadlessTour,
  type DomRendererOptions,
  type StartOptions,
  type StepInfo,
  type Tour,
  type TourState,
} from '@tourvane/core';
import {
  computed,
  getCurrentScope,
  inject,
  onMounted,
  onScopeDispose,
  shallowReadonly,
  shallowRef,
  watch,
  type ComputedRef,
  type InjectionKey,
  type ShallowRef,
  type WatchSource,
} from 'vue';
import { createTeleportStore, storesByTour, toCoreConfig, toCoreSteps } from './teleports';
import type { VueTourConfig } from './types';

export const TOUR_KEY: InjectionKey<Tour> = Symbol('tourvane');

export interface UseCreateTourOptions {
  /** Start once the component is mounted in the browser. */
  autoStart?: boolean | StartOptions;
  renderer?: DomRendererOptions;
  /** When this source changes, `config.steps` is re-read and applied with `tour.setSteps()`. */
  watch?: WatchSource;
}

/**
 * Creates a tour bound to the current component (or effect scope). The DOM renderer is attached
 * on mount, and the tour is destroyed when the scope is disposed. Nothing touches the DOM
 * during server rendering.
 */
export function useCreateTour(config: VueTourConfig, options: UseCreateTourOptions = {}): Tour {
  const store = createTeleportStore();
  const tour = createHeadlessTour(toCoreConfig(store, config));
  storesByTour.set(tour, store);

  let detach: (() => void) | null = null;
  onMounted(() => {
    detach = createDomRenderer(options.renderer).attach(tour);
    if (options.autoStart)
      void tour.start(options.autoStart === true ? undefined : options.autoStart);
  });
  if (options.watch) {
    watch(options.watch, () => tour.setSteps(toCoreSteps(store, config.steps)));
  }
  if (getCurrentScope()) {
    onScopeDispose(() => {
      detach?.();
      detach = null;
      tour.destroy();
    });
  }
  return tour;
}

export interface TourController {
  tour: Tour;
  /** The engine's state snapshot as a read only shallow ref. */
  state: Readonly<ShallowRef<TourState>>;
  currentStep: ComputedRef<StepInfo | null>;
  isActive: ComputedRef<boolean>;
  start: Tour['start'];
  stop: Tour['stop'];
  next: Tour['next'];
  previous: Tour['previous'];
  goTo: Tour['goTo'];
  nextPage: Tour['nextPage'];
  previousPage: Tour['previousPage'];
  goToPage: Tour['goToPage'];
  complete: Tour['complete'];
  skip: Tour['skip'];
  close: Tour['close'];
  pause: Tour['pause'];
  resume: Tour['resume'];
}

/**
 * Reactive access to a tour: the one provided by the nearest `<TourProvider>` (or
 * `provideTour()`), or the one passed in. The ref mirrors the engine's snapshot; the engine
 * stays the single source of truth.
 */
export function useTour(tour?: Tour): TourController {
  const target = tour ?? inject(TOUR_KEY, null);
  if (!target)
    throw new Error(
      '[tourvane] useTour() needs a <TourProvider>, provideTour(), or a tour argument.',
    );
  const state = shallowRef(target.getState());
  // Subscribing only in the browser keeps server rendering free of listeners.
  if (typeof window !== 'undefined') {
    const unsubscribe = target.subscribe((next) => (state.value = next));
    if (getCurrentScope()) onScopeDispose(unsubscribe);
  }
  return {
    tour: target,
    state: shallowReadonly(state),
    currentStep: computed(() => (state.value.stepIndex >= 0 ? target.getCurrentStep() : null)),
    isActive: computed(() => state.value.status === 'running' || state.value.status === 'paused'),
    start: (o) => target.start(o),
    stop: () => target.stop(),
    next: () => target.next(),
    previous: () => target.previous(),
    goTo: (ref) => target.goTo(ref),
    nextPage: () => target.nextPage(),
    previousPage: () => target.previousPage(),
    goToPage: (index) => target.goToPage(index),
    complete: () => target.complete(),
    skip: () => target.skip(),
    close: (source) => target.close(source),
    pause: () => target.pause(),
    resume: () => target.resume(),
  };
}
