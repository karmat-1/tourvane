import {
  createDomRenderer,
  createHeadlessTour,
  registerAnchor,
  type DomRendererOptions,
  type StartOptions,
  type StepInfo,
  type Tour,
  type TourEventHandler,
  type TourEventName,
  type TourState,
} from '@tourvane/core';
import {
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { toCoreConfig, toCoreSteps } from './convert';
import { TourContext } from './context';
import { createPortalStore, storesByTour } from './portals';
import type { ReactTourConfig } from './types';

// useLayoutEffect warns during server rendering; effects never run there anyway.
const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export interface UseCreateTourOptions {
  /** Start the tour once it is mounted in the browser. */
  autoStart?: boolean | StartOptions;
  /** Options for the built in DOM renderer. */
  renderer?: DomRendererOptions;
  /**
   * The configuration is read once. When any value in `deps` changes, the steps are re-read
   * and applied with `tour.setSteps()` (a running tour stays on the same step id).
   */
  deps?: readonly unknown[];
}

/**
 * Creates one tour for the lifetime of the component and attaches the DOM renderer in the
 * browser. The instance is never recreated on re-render. It is destroyed on unmount; React
 * StrictMode's development remount is absorbed so the same instance survives it.
 * Safe during server rendering: nothing touches the DOM until effects run.
 */
export function useCreateTour(config: ReactTourConfig, options: UseCreateTourOptions = {}): Tour {
  const [{ tour, store }] = useState(() => {
    const portalStore = createPortalStore();
    const instance = createHeadlessTour(toCoreConfig(portalStore, config));
    storesByTour.set(instance, portalStore);
    return { tour: instance, store: portalStore };
  });

  const latest = useRef({ config, options });
  latest.current = { config, options };
  const destroyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const autoStarted = useRef(false);

  useEffect(() => {
    clearTimeout(destroyTimer.current);
    const detach = createDomRenderer(latest.current.options.renderer).attach(tour);
    const autoStart = latest.current.options.autoStart;
    if (autoStart && !autoStarted.current) {
      autoStarted.current = true;
      void tour.start(autoStart === true ? undefined : autoStart);
    }
    return () => {
      detach();
      // Deferred so StrictMode's immediate remount (same instance) cancels it.
      destroyTimer.current = setTimeout(() => tour.destroy(), 0);
    };
  }, [tour]);

  const deps = options.deps;
  const firstDeps = useRef(true);
  useEffect(() => {
    if (firstDeps.current) {
      firstDeps.current = false;
      return;
    }
    tour.setSteps(toCoreSteps(store, latest.current.config.steps));
  }, deps ?? []);

  return tour;
}

const serverSnapshot = (tour: Tour) => tour.getState();

/** Subscribes to a tour's state. Server and first client render agree, so hydration is stable. */
export function useTourState(tour: Tour): TourState {
  const subscribe = useCallback((listener: () => void) => tour.subscribe(listener), [tour]);
  const get = useCallback(() => tour.getState(), [tour]);
  return useSyncExternalStore(subscribe, get, () => serverSnapshot(tour));
}

/** Subscribes to a tour event for the lifetime of the component; the handler may change freely. */
export function useTourEvent<E extends TourEventName>(
  tour: Tour,
  event: E,
  handler: TourEventHandler<E>,
): void {
  const ref = useRef(handler);
  useIsomorphicLayoutEffect(() => {
    ref.current = handler;
  });
  useEffect(() => tour.on(event, (payload) => ref.current(payload)), [tour, event]);
}

export interface TourController {
  tour: Tour;
  state: TourState;
  currentStep: StepInfo | null;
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
 * Reactive access to a tour: the one from the nearest `<TourProvider>`, or the one passed in.
 * The state is the engine's own snapshot; there is no second copy that could drift.
 */
export function useTour(tour?: Tour): TourController {
  const contextTour = useContext(TourContext);
  const target = tour ?? contextTour;
  if (!target) throw new Error('[tourvane] useTour() needs a <TourProvider> or a tour argument.');
  const state = useTourState(target);
  const methods = useMemo(
    () => ({
      start: (o?: StartOptions) => target.start(o),
      stop: () => target.stop(),
      next: () => target.next(),
      previous: () => target.previous(),
      goTo: (ref: string | number) => target.goTo(ref),
      nextPage: () => target.nextPage(),
      previousPage: () => target.previousPage(),
      goToPage: (index: number) => target.goToPage(index),
      complete: () => target.complete(),
      skip: () => target.skip(),
      close: (source?: Parameters<Tour['close']>[0]) => target.close(source),
      pause: () => target.pause(),
      resume: () => target.resume(),
    }),
    [target],
  );
  return { tour: target, state, currentStep: target.getCurrentStep(), ...methods };
}

/**
 * Registers an element as a named anchor for steps with `target: { anchor: name }`.
 * Use the returned callback as the element's `ref`.
 */
export function useTourAnchor<T extends Element = HTMLElement>(
  name: string,
): (element: T | null) => void {
  const unregister = useRef<(() => void) | null>(null);
  useEffect(() => () => unregister.current?.(), []);
  return useCallback(
    (element: T | null) => {
      unregister.current?.();
      unregister.current = element ? registerAnchor(name, element) : null;
    },
    [name],
  );
}
