import { resolveStepSettings } from '../engine/options';
import { isBrowser, warn } from '../env';
import { createFloatingPositioning } from '../positioning/floating';
import type { PositioningAdapter } from '../positioning/types';
import { isElementVisible, resolveTargetNow } from '../targets/resolve';
import type { StepInfo, Tour, TourRenderer, TourState } from '../types';
import { buildCard, type CardView } from './card';
import { focusElement, getFocusable, isEditable } from './focus';
import { h } from './h';
import { createIndicator, type IndicatorView } from './indicator';
import { createOverlay, type OverlayView } from './overlay';

export interface DomRendererOptions {
  /**
   * Element the tour root is appended to. Defaults to `document.body`, or to the open modal
   * `<dialog>` that contains the current target so the tour stays interactive above it.
   */
  container?: HTMLElement | (() => HTMLElement | null | undefined);
  /** Replaces Floating UI based positioning. */
  positioning?: PositioningAdapter;
  /**
   * Promote the root to the browser top layer with the Popover API (where supported) so page
   * stacking contexts, `overflow: hidden` and z-index wars cannot cover the tour. Default true.
   */
  topLayer?: boolean;
}

/** The framework neutral renderer: plain DOM, no dependencies beyond the positioning adapter. */
export function createDomRenderer(options: DomRendererOptions = {}): TourRenderer {
  return {
    attach(tour) {
      if (!isBrowser()) return () => {};
      return attachDom(tour, options);
    },
  };
}

interface View {
  update(state: TourState): void;
  destroy(): void;
}

function attachDom(tour: Tour, options: DomRendererOptions): () => void {
  let view: View | null = null;
  const sync = (state: TourState): void => {
    const visible = state.status === 'running' && state.stepIndex >= 0;
    if (!visible) {
      view?.destroy();
      view = null;
      return;
    }
    view ??= mountView(tour, options);
    view.update(state);
  };
  const unsubscribe = tour.subscribe(sync);
  sync(tour.getState());
  let detached = false;
  return () => {
    if (detached) return;
    detached = true;
    unsubscribe();
    view?.destroy();
    view = null;
  };
}

function mountView(tour: Tour, rendererOptions: DomRendererOptions): View {
  const doc = document;
  const opts = tour.options;
  const positioning = rendererOptions.positioning ?? createFloatingPositioning();
  const previouslyFocused = doc.activeElement instanceof HTMLElement ? doc.activeElement : null;
  const timers = new Set<ReturnType<typeof setTimeout>>();

  const root = h(doc, 'div', {
    class: ['tv-root', opts.className].filter(Boolean).join(' '),
    attrs: { 'data-tourvane': tour.id, 'data-theme': opts.theme },
  });
  const indicatorLayer = h(doc, 'div', { class: 'tv-indicators' });
  const live = h(doc, 'div', {
    class: 'tv-sr-only',
    attrs: { role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' },
  });
  const overlay: OverlayView = createOverlay(doc, positioning, opts.overlay, () => {
    if (opts.overlay && opts.overlay.closeOnClick) tour.close('backdrop');
  });
  root.append(...overlay.nodes, indicatorLayer, live);

  const useTopLayer =
    rendererOptions.topLayer !== false &&
    typeof (root as { showPopover?: unknown }).showPopover === 'function';
  if (useTopLayer) root.setAttribute('popover', 'manual');

  let host: HTMLElement | null = null;
  const placeRoot = (target: Element | null): void => {
    const configured =
      typeof rendererOptions.container === 'function'
        ? rendererOptions.container()
        : rendererOptions.container;
    const dialog = target?.closest('dialog');
    const modalDialog = dialog && dialog.matches(':modal') ? (dialog as HTMLElement) : null;
    const next = modalDialog ?? configured ?? doc.body;
    if (next === host && root.isConnected) return;
    host = next;
    host.appendChild(root);
    if (useTopLayer) {
      try {
        if (root.matches(':popover-open')) root.hidePopover();
        root.showPopover();
      } catch (error) {
        warn(`could not promote the tour to the top layer: ${String(error)}`);
      }
    }
  };

  let card: CardView | null = null;
  let stopCardPosition: (() => void) | null = null;
  let activeIndicator: IndicatorView | null = null;
  const inactiveIndicators = new Map<string, { view: IndicatorView; target: Element }>();
  let renderedStep: StepInfo | null = null;
  let renderedTarget: Element | null = null;
  let renderedPage = -1;
  let trapFocus = false;

  const announce = (text: string): void => {
    live.textContent = '';
    const timer = setTimeout(() => {
      timers.delete(timer);
      live.textContent = text;
    }, 60);
    timers.add(timer);
  };

  /* Indicators for every step (indicators: 'all') ---------------------------------------------- */
  let indicatorScan = 0;
  const scanIndicators = (): void => {
    indicatorScan = 0;
    if (opts.indicators !== 'all') return;
    const state = tour.getState();
    const seen = new Set<string>();
    for (const step of tour.getSteps()) {
      if (!step.config.indicator || step.config.target === undefined) continue;
      if (step.index === state.stepIndex) continue;
      const target = resolveTargetNow(step.config.target);
      if (!target || !isElementVisible(target)) continue;
      seen.add(step.id);
      const existing = inactiveIndicators.get(step.id);
      if (existing && existing.target === target) continue;
      existing?.view.destroy();
      const view = createIndicator({
        doc,
        tour,
        step,
        spec: step.config.indicator,
        target,
        active: false,
        positioning,
        pageIndex: 0,
      });
      indicatorLayer.appendChild(view.element);
      inactiveIndicators.set(step.id, { view, target });
    }
    for (const [id, entry] of inactiveIndicators) {
      if (!seen.has(id)) {
        entry.view.destroy();
        inactiveIndicators.delete(id);
      }
    }
  };
  const scheduleScan = (): void => {
    if (!indicatorScan) indicatorScan = requestAnimationFrame(scanIndicators);
  };
  const scanObserver = opts.indicators === 'all' ? new MutationObserver(scheduleScan) : null;
  scanObserver?.observe(doc.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class', 'style', 'hidden'],
  });

  /* Keyboard and focus ------------------------------------------------------------------------- */
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.isComposing) return;
    const state = tour.getState();
    if (event.key === 'Escape' && opts.closeOnEscape) {
      event.preventDefault();
      tour.close('escape');
      return;
    }
    if (event.key === 'Tab' && trapFocus && card) {
      const focusable = getFocusable(card.element);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = doc.activeElement;
      if (!first || !last) {
        event.preventDefault();
        focusElement(card.element);
      } else if (event.shiftKey && (active === first || active === card.element)) {
        event.preventDefault();
        focusElement(last);
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        focusElement(first);
      }
      return;
    }
    if (!opts.keyboard || (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft')) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    // Only steal arrow keys while the user is interacting with the tour itself.
    const active = doc.activeElement;
    const inTour = active === doc.body || active === null || root.contains(active);
    if (!inTour || isEditable(active)) return;
    event.preventDefault();
    const forward = event.key === 'ArrowRight';
    if (state.pageCount > 1) {
      // Arrow keys stay within the card's pages and never cross into the next tour step.
      if (forward) tour.nextPage();
      else tour.previousPage();
    } else if (forward) {
      void tour.next();
    } else {
      void tour.previous();
    }
  };
  const onFocusIn = (event: FocusEvent): void => {
    if (!trapFocus || !card) return;
    const target = event.target as Node | null;
    if (target && !root.contains(target)) focusElement(card.element);
  };
  doc.addEventListener('keydown', onKeyDown);
  doc.addEventListener('focusin', onFocusIn);

  /* Rendering ---------------------------------------------------------------------------------- */
  const clearCard = (): void => {
    stopCardPosition?.();
    stopCardPosition = null;
    card?.destroy();
    card = null;
  };

  const positionCard = (target: Element | null, step: StepInfo, hidden: boolean): void => {
    if (!card) return;
    stopCardPosition?.();
    stopCardPosition = null;
    const element = card.element;
    element.toggleAttribute('data-hidden', hidden);
    element.classList.toggle('tv-card--centered', !target);
    card.arrow.hidden = !target || !opts.arrow;
    if (!target) {
      element.style.left = '';
      element.style.top = '';
      element.setAttribute('data-ready', '');
      return;
    }
    const settings = resolveStepSettings(step.config, opts);
    const spotlightPad = settings.spotlight ? settings.spotlight.padding : 0;
    stopCardPosition = positioning.anchor(
      target,
      element,
      {
        placement: settings.placement,
        offset: settings.offset + spotlightPad + (opts.arrow ? 4 : 0),
        arrow: opts.arrow ? card.arrow : null,
        fitViewport: true,
      },
      (result) => {
        element.toggleAttribute('data-reference-hidden', result.referenceHidden);
        element.setAttribute('data-ready', '');
      },
    );
  };

  const renderStep = (state: TourState, step: StepInfo): void => {
    const settings = resolveStepSettings(step.config, opts);
    const target = state.target;
    const awaitingTarget = !target && step.config.target !== undefined && state.pending;
    placeRoot(target);

    // Overlay and spotlight.
    overlay.update({
      target,
      spotlight: settings.spotlight,
      allowTargetInteraction: settings.allowTargetInteraction,
    });

    // Card.
    const stepChanged = step !== renderedStep;
    if (stepChanged) {
      clearCard();
      if (step.config.content) {
        trapFocus = opts.modal && !settings.allowTargetInteraction;
        card = buildCard({ doc, tour, step, state, modal: trapFocus });
        root.appendChild(card.element);
      } else {
        trapFocus = false;
      }
      renderedPage = state.pageIndex;
    } else if (card && state.pageIndex !== renderedPage) {
      card.setPage(state.pageIndex);
      renderedPage = state.pageIndex;
      announce(opts.labels.pageProgress(state.pageIndex + 1, state.pageCount));
    }
    if (card && (stepChanged || target !== renderedTarget))
      positionCard(target, step, awaitingTarget);
    else card?.element.toggleAttribute('data-hidden', awaitingTarget);
    card?.setPending(state.pending);

    // Active indicator.
    if (stepChanged || target !== renderedTarget) {
      activeIndicator?.destroy();
      activeIndicator = null;
      const spec = step.config.indicator;
      if (spec && target) {
        activeIndicator = createIndicator({
          doc,
          tour,
          step,
          spec,
          target,
          active: true,
          positioning,
          pageIndex: state.pageIndex,
        });
        indicatorLayer.appendChild(activeIndicator.element);
      }
    }

    if (stepChanged) {
      // Focus moves into the card (or onto an interactive indicator) on every step so keyboard
      // and screen reader users land where the new content is.
      let focused = false;
      if (opts.autoFocus) {
        if (card) focused = focusElement(card.element);
        else if (activeIndicator?.element.tagName === 'BUTTON')
          focused = focusElement(activeIndicator.element);
      }
      // A focused dialog announces its own name and description; otherwise use the live region.
      if (!focused || !card) {
        const content = step.config.content;
        const title =
          content && 'pages' in content && content.pages ? content.title : content?.title;
        const progress = opts.labels.stepProgress(state.stepIndex + 1, state.stepCount);
        announce(title ? `${progress}: ${title}` : progress);
      }
      scheduleScan();
    }

    renderedStep = step;
    renderedTarget = target;
  };

  return {
    update(state) {
      const step = tour.getCurrentStep();
      if (!step) return;
      root.toggleAttribute('data-pending', state.pending);
      renderStep(state, step);
    },
    destroy() {
      doc.removeEventListener('keydown', onKeyDown);
      doc.removeEventListener('focusin', onFocusIn);
      scanObserver?.disconnect();
      if (indicatorScan) cancelAnimationFrame(indicatorScan);
      for (const timer of timers) clearTimeout(timer);
      timers.clear();
      clearCard();
      activeIndicator?.destroy();
      activeIndicator = null;
      for (const entry of inactiveIndicators.values()) entry.view.destroy();
      inactiveIndicators.clear();
      overlay.destroy();
      const hadFocus = root.contains(doc.activeElement);
      if (useTopLayer && root.isConnected) {
        try {
          root.hidePopover();
        } catch {
          // Already hidden.
        }
      }
      root.remove();
      if (opts.restoreFocus && (hadFocus || doc.activeElement === doc.body)) {
        if (previouslyFocused && previouslyFocused.isConnected) focusElement(previouslyFocused);
      }
    },
  };
}
