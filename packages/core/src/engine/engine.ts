import { isBrowser, warn } from '../env';
import { TourvaneError, type TourvaneErrorCode } from '../errors';
import { Emitter } from '../events/emitter';
import { parseProgress } from '../persistence/storage';
import { scrollIntoViewIfNeeded, waitForTarget, watchRemoval } from '../targets/resolve';
import type {
  CloseSource,
  Direction,
  EndReason,
  PersistedProgress,
  StartOptions,
  StepInfo,
  StepRef,
  Tour,
  TourConfig,
  TourEventMap,
  TourState,
  TourStep,
} from '../types';
import { pageCountOf, resolveOptions, resolveStepSettings } from './options';
import { validateConfig, validateSteps } from './validate';

/** Live tours by id, so a second instance with the same id (HMR, remounts) replaces the first. */
const liveTours = new Map<string, Tour>();

function toInfos(steps: readonly TourStep[]): StepInfo[] {
  return steps.map((config, index) => Object.freeze({ id: config.id, index, config }));
}

function shallowEqual(a: TourState, b: TourState): boolean {
  for (const key of Object.keys(a) as Array<keyof TourState>) {
    if (a[key] !== b[key]) return false;
  }
  return true;
}

/**
 * Creates a tour without any UI. The engine owns lifecycle, both navigation state machines
 * (tour steps and card pages), target resolution, events and persistence. Renderers subscribe
 * to its state; see `createTour()` for the batteries included version with the DOM renderer.
 *
 * Creating a tour never touches the DOM, so it is safe during server rendering.
 */
export function createHeadlessTour(config: TourConfig): Tour {
  validateConfig(config);
  const options = resolveOptions(config);
  let steps = toInfos(config.steps);

  const emitter = new Emitter<TourEventMap>();
  const listeners = new Set<(state: TourState) => void>();
  let state: TourState = Object.freeze({
    status: 'idle',
    stepIndex: -1,
    stepId: null,
    stepCount: steps.length,
    pageIndex: 0,
    pageCount: 1,
    target: null,
    pending: false,
    endReason: null,
  });

  /** Incremented by every navigation, end and destroy; stale async work compares against it. */
  let navToken = 0;
  let navController: AbortController | null = null;
  let stopWatchingTarget: (() => void) | null = null;
  /** The step currently on screen (its config may be newer than `stepIndex` suggests after setSteps). */
  let shown: StepInfo | null = null;
  /** Step to resume from after `stop()` when persistence is off. */
  let stoppedAtStepId: string | null = null;
  let persistQueue: Promise<void> = Promise.resolve();

  function setState(patch: Partial<TourState>): void {
    const next = { ...state, ...patch };
    if (shallowEqual(state, next)) return;
    state = Object.freeze(next);
    for (const listener of [...listeners]) {
      try {
        listener(state);
      } catch (error) {
        console.error('[tourvane] state listener threw', error);
      }
    }
  }

  function reportError(
    code: TourvaneErrorCode,
    message: string,
    extra: { stepId?: string; cause?: unknown; recoverable?: boolean } = {},
  ): TourvaneError {
    const error = new TourvaneError(code, message, extra);
    if (emitter.has('error')) emitter.emit('error', { error });
    else warn(error.message.replace('[tourvane] ', ''));
    return error;
  }

  function indexOf(ref: StepRef): number {
    if (typeof ref === 'number')
      return Number.isInteger(ref) && ref >= 0 && ref < steps.length ? ref : -1;
    return steps.findIndex((s) => s.id === ref);
  }

  function currentInfo(): StepInfo | null {
    return shown;
  }

  function isActive(): boolean {
    return state.status === 'running' || state.status === 'paused';
  }

  function cancelNavigation(): void {
    navToken++;
    navController?.abort();
    navController = null;
  }

  function unwatchTarget(): void {
    stopWatchingTarget?.();
    stopWatchingTarget = null;
  }

  function persist(status: PersistedProgress['status'], stepId: string | null): void {
    const persistence = options.persistence;
    if (!persistence) return;
    const record: PersistedProgress = { version: 1, status, stepId, updatedAt: Date.now() };
    // Writes are chained so asynchronous adapters observe them in order.
    persistQueue = persistQueue.then(async () => {
      try {
        await persistence.storage.setItem(persistence.key, JSON.stringify(record));
      } catch (cause) {
        reportError('STORAGE_FAILED', `Could not save progress for "${config.id}"`, { cause });
      }
    });
  }

  async function loadProgress(): Promise<PersistedProgress | null> {
    const persistence = options.persistence;
    if (!persistence) return null;
    try {
      await persistQueue;
      return parseProgress(await persistence.storage.getItem(persistence.key));
    } catch (cause) {
      reportError('STORAGE_FAILED', `Could not read progress for "${config.id}"`, { cause });
      return null;
    }
  }

  async function clearProgress(): Promise<void> {
    const persistence = options.persistence;
    stoppedAtStepId = null;
    if (!persistence) return;
    try {
      await persistQueue;
      await persistence.storage.removeItem(persistence.key);
    } catch (cause) {
      reportError('STORAGE_FAILED', `Could not clear progress for "${config.id}"`, { cause });
    }
  }

  /** Runs a step's `afterLeave` hook and emits `afterStep`. Hook failures are reported, not thrown. */
  async function leaveStep(step: StepInfo, signal: AbortSignal, awaitHook: boolean): Promise<void> {
    const hook = step.config.afterLeave;
    if (hook) {
      const run = Promise.resolve()
        .then(() => hook({ tour, step, signal }))
        .catch((cause: unknown) => {
          reportError('HOOK_FAILED', `afterLeave of step "${step.id}" failed`, {
            stepId: step.id,
            cause,
          });
        });
      if (awaitHook) await run;
    }
    emitter.emit('afterStep', { step });
  }

  /** Ends an active tour. `start()` failures end as `stop` with reason `error`. */
  function end(reason: EndReason, closeSource?: CloseSource): void {
    if (!isActive()) return;
    const step = currentInfo();
    cancelNavigation();
    unwatchTarget();
    if (step) void leaveStep(step, new AbortController().signal, false);

    const status =
      reason === 'complete'
        ? 'completed'
        : reason === 'stop' || reason === 'error'
          ? 'idle'
          : 'dismissed';
    stoppedAtStepId = reason === 'stop' ? (step?.id ?? stoppedAtStepId) : null;
    setState({
      status,
      stepIndex: -1,
      stepId: null,
      pageIndex: 0,
      pageCount: 1,
      target: null,
      pending: false,
      endReason: reason,
    });
    shown = null;
    if (liveTours.get(config.id) === tour) liveTours.delete(config.id);

    if (reason === 'complete') persist('completed', step?.id ?? null);
    else if (reason === 'skip' || reason === 'close') persist('dismissed', step?.id ?? null);
    else if (step) persist('active', step.id);

    if (reason === 'complete') emitter.emit('complete', { tour });
    else if (reason === 'skip') emitter.emit('skip', { step });
    else if (reason === 'close') emitter.emit('close', { step, source: closeSource ?? 'api' });
    else emitter.emit('stop', { reason: reason === 'error' ? 'error' : 'api' });
  }

  interface NavigateOptions {
    /** Re-resolve the current step's target (removed target, resume, steps replaced). */
    refresh?: boolean;
  }

  /**
   * The single path that shows a step. The latest call wins: earlier pending navigations are
   * aborted and never emit `stepChange`. The UI keeps showing the previous step until the new
   * one is ready, so a slow target never leaves the user looking at nothing.
   */
  async function navigate(
    requested: number,
    direction: Direction,
    navOptions: NavigateOptions = {},
  ): Promise<boolean> {
    if (state.status === 'destroyed') return false;
    cancelNavigation();
    const token = navToken;
    const controller = new AbortController();
    navController = controller;
    const stale = (): boolean => token !== navToken;

    const from = currentInfo();
    let refresh = navOptions.refresh === true && from !== null && from.id === steps[requested]?.id;
    let index = requested;
    setState({ pending: true });

    /** Abandons this navigation and keeps showing `from`, re-resolving it if its target was lost. */
    const stay = (): false => {
      setState({ pending: false });
      if (
        from &&
        from.config.target !== undefined &&
        state.target === null &&
        state.status === 'running'
      ) {
        void navigate(from.index, 'forward', { refresh: true });
      }
      return false;
    };

    for (;;) {
      if (index < 0 || index >= steps.length) {
        // Skipping missing targets ran past either end of the tour.
        if (!from) {
          end('error');
          return false;
        }
        if (direction === 'forward' && index >= steps.length) {
          end('complete');
          return true;
        }
        return stay();
      }

      const to = steps[index] as StepInfo;
      const settings = resolveStepSettings(to.config, options);
      if (!refresh) {
        emitter.emit('beforeStep', { from, to, direction });
        if (stale()) return false;
        if (to.config.beforeEnter) {
          try {
            await to.config.beforeEnter({ tour, step: to, signal: controller.signal });
          } catch (cause) {
            if (stale()) return false;
            reportError('HOOK_FAILED', `beforeEnter of step "${to.id}" failed`, {
              stepId: to.id,
              cause,
            });
            if (!from) {
              end('error');
              return false;
            }
            return stay();
          }
          if (stale()) return false;
        }
      }

      let target: Element | null = null;
      if (to.config.target !== undefined) {
        target = await waitForTarget(to.config.target, {
          timeout: settings.missingTarget.timeout,
          signal: controller.signal,
        });
        if (stale()) return false;
        if (!target) {
          const action = settings.missingTarget.action;
          reportError(
            refresh ? 'TARGET_REMOVED' : 'TARGET_NOT_FOUND',
            `Target for step "${to.id}" was not found within ${settings.missingTarget.timeout}ms (action: ${action})`,
            { stepId: to.id },
          );
          if (action === 'skip') {
            index += direction === 'forward' ? 1 : -1;
            if (refresh) direction = 'forward';
            refresh = false;
            continue;
          }
          if (action === 'stop') {
            end('error');
            return false;
          }
          // 'error' keeps the tour where it was. A step that is already showing has nowhere to
          // go back to, so it falls back to a centered card like 'center'.
          if (action === 'error' && !refresh) {
            if (!from) {
              end('error');
              return false;
            }
            return stay();
          }
        }
      }

      if (target && settings.scrollIntoView)
        scrollIntoViewIfNeeded(target, settings.scrollIntoView);

      const changingStep = !from || from.id !== to.id;
      unwatchTarget();
      if (from && changingStep) {
        await leaveStep(from, controller.signal, true);
        if (stale()) return false;
      }

      shown = to;
      setState({
        status: 'running',
        stepIndex: index,
        stepId: to.id,
        pageIndex: changingStep ? 0 : Math.min(state.pageIndex, pageCountOf(to.config) - 1),
        pageCount: pageCountOf(to.config),
        target,
        pending: false,
        endReason: null,
      });
      navController = null;
      if (target) {
        const watched = target;
        stopWatchingTarget = watchRemoval(watched, () => {
          if (state.target !== watched || state.status !== 'running') return;
          // Hide the stale target immediately, then look for its replacement.
          setState({ target: null });
          // A navigation already in flight (often the cause, e.g. a route change made by the next
          // step's beforeEnter) must not be superseded; it re-resolves this step if it stays.
          if (!state.pending) void navigate(state.stepIndex, 'forward', { refresh: true });
        });
      }
      persist('active', to.id);
      if (changingStep) emitter.emit('stepChange', { from, to, direction });
      return true;
    }
  }

  async function start(startOptions: StartOptions = {}): Promise<boolean> {
    if (state.status === 'destroyed' || isActive()) return false;
    if (!isBrowser()) {
      reportError('NOT_IN_BROWSER', 'start() needs a browser; call it from client side code', {
        recoverable: false,
      });
      return false;
    }

    let index = 0;
    if (startOptions.at !== undefined) {
      index = indexOf(startOptions.at);
      if (index < 0) {
        reportError(
          'UNKNOWN_STEP',
          `start({ at: ${JSON.stringify(startOptions.at)} }) does not match a step`,
        );
        return false;
      }
    }

    const other = liveTours.get(config.id);
    if (other && other !== tour) {
      warn(`a tour with id "${config.id}" was already running; it has been stopped`);
      other.stop();
    }
    liveTours.set(config.id, tour);

    // Become active synchronously so concurrent start() calls are rejected.
    cancelNavigation();
    const token = navToken;
    setState({ status: 'running', stepIndex: -1, stepId: null, pending: true, endReason: null });
    emitter.emit('start', { tour });

    if (startOptions.at === undefined && (startOptions.resume ?? true)) {
      let resumeId = stoppedAtStepId;
      if (options.persistence) {
        const progress = await loadProgress();
        if (token !== navToken || state.status !== 'running') return false;
        resumeId = progress?.status === 'active' ? progress.stepId : null;
      }
      const resumeIndex = resumeId ? indexOf(resumeId) : -1;
      if (resumeIndex >= 0) index = resumeIndex;
    }
    if (token !== navToken || state.status !== 'running') return false;
    return navigate(index, 'forward');
  }

  function step(delta: 1 | -1): Promise<boolean> {
    if (state.status !== 'running' || state.stepIndex < 0) return Promise.resolve(false);
    const index = state.stepIndex + delta;
    if (delta === 1 && index >= steps.length) {
      end('complete');
      return Promise.resolve(true);
    }
    if (index < 0) return Promise.resolve(false);
    return navigate(index, delta === 1 ? 'forward' : 'backward');
  }

  function goToPage(index: number): boolean {
    if (state.status !== 'running' || state.stepIndex < 0 || state.pending) return false;
    if (!Number.isInteger(index) || index < 0 || index >= state.pageCount) return false;
    if (index === state.pageIndex) return false;
    const from = state.pageIndex;
    setState({ pageIndex: index });
    emitter.emit('pageChange', { step: currentInfo() as StepInfo, from, to: index });
    return true;
  }

  const tour: Tour = {
    id: config.id,
    options,

    start,
    stop: () => end('stop'),
    next: () => step(1),
    previous: () => step(-1),
    goTo(ref) {
      if (state.status !== 'running' || state.stepIndex < 0) return Promise.resolve(false);
      const index = indexOf(ref);
      if (index < 0) {
        reportError('UNKNOWN_STEP', `goTo(${JSON.stringify(ref)}) does not match a step`);
        return Promise.resolve(false);
      }
      if (index === state.stepIndex && !state.pending) return Promise.resolve(true);
      return navigate(index, index >= state.stepIndex ? 'forward' : 'backward');
    },
    nextPage: () => goToPage(state.pageIndex + 1),
    previousPage: () => goToPage(state.pageIndex - 1),
    goToPage,
    complete: () => end('complete'),
    skip: () => end('skip'),
    close: (source = 'api') => end('close', source),

    pause() {
      if (state.status !== 'running') return;
      cancelNavigation();
      unwatchTarget();
      setState({ status: 'paused', pending: false });
      emitter.emit('pause', { step: currentInfo() });
    },
    resume() {
      if (state.status !== 'paused') return Promise.resolve(false);
      const current = currentInfo();
      emitter.emit('resume', { step: current });
      if (!current) {
        setState({ status: 'running' });
        return navigate(0, 'forward');
      }
      return navigate(current.index, 'forward', { refresh: true });
    },

    destroy() {
      if (state.status === 'destroyed') return;
      // Leaving through stop() keeps persisted progress, so a remounted tour can resume.
      if (isActive()) end('stop');
      cancelNavigation();
      unwatchTarget();
      if (liveTours.get(config.id) === tour) liveTours.delete(config.id);
      setState({ status: 'destroyed', stepIndex: -1, stepId: null, target: null, pending: false });
      emitter.emit('destroy', { tour });
      emitter.clear();
      listeners.clear();
    },

    getState: () => state,
    getCurrentStep: currentInfo,
    getStep(ref) {
      const index = indexOf(ref);
      return index >= 0 ? (steps[index] ?? null) : null;
    },
    getSteps: () => steps,

    setSteps(next) {
      if (state.status === 'destroyed') return;
      const issues: string[] = [];
      validateSteps(next, issues);
      if (issues.length) {
        throw new TourvaneError('INVALID_CONFIG', `Invalid steps:\n  - ${issues.join('\n  - ')}`, {
          recoverable: false,
        });
      }
      const currentId = state.stepId;
      const previousIndex = state.stepIndex;
      steps = toInfos(next);
      const index = currentId ? indexOf(currentId) : -1;
      if (!isActive() || previousIndex < 0) {
        setState({ stepCount: steps.length });
        return;
      }
      if (index >= 0) {
        // Same step, possibly new content or target: keep it showing and re-resolve.
        shown = steps[index] as StepInfo;
        setState({
          stepCount: steps.length,
          stepIndex: index,
          pageCount: pageCountOf((steps[index] as StepInfo).config),
        });
        if (state.status === 'running') void navigate(index, 'forward', { refresh: true });
      } else {
        setState({ stepCount: steps.length });
        if (state.status === 'running')
          void navigate(Math.min(previousIndex, steps.length - 1), 'forward');
      }
    },

    subscribe(listener) {
      if (state.status === 'destroyed') return () => {};
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    on(event, handler) {
      if (state.status === 'destroyed') return () => {};
      return emitter.on(event, handler);
    },
    off: (event, handler) => emitter.off(event, handler),

    loadProgress,
    clearProgress,
  };

  return tour;
}
