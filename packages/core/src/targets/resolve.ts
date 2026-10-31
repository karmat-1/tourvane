import { isBrowser, prefersReducedMotion, warn } from '../env';
import type { StepTarget } from '../types';
import { getAnchor, onAnchorsChange } from './anchors';

const invalidSelectorsWarned = new Set<string>();

/** Resolves a target right now, without waiting. Returns null when it is not in the document. */
export function resolveTargetNow(target: StepTarget): Element | null {
  if (!isBrowser()) return null;
  let element: Element | null | undefined;
  if (typeof target === 'string') {
    try {
      element = document.querySelector(target);
    } catch {
      if (!invalidSelectorsWarned.has(target)) {
        invalidSelectorsWarned.add(target);
        warn(`"${target}" is not a valid CSS selector`);
      }
      element = null;
    }
  } else if (typeof target === 'function') {
    try {
      element = target();
    } catch (error) {
      warn(`target resolver threw: ${String(error)}`);
      element = null;
    }
  } else if ('anchor' in target && typeof target.anchor === 'string') {
    element = getAnchor(target.anchor);
  } else {
    element = target as Element;
  }
  return element && element.isConnected ? element : null;
}

/** True when the element is rendered: connected, not `display: none`, and laid out. */
export function isElementVisible(element: Element): boolean {
  if (!element.isConnected) return false;
  const withCheck = element as Element & { checkVisibility?: (o?: object) => boolean };
  if (typeof withCheck.checkVisibility === 'function') {
    if (!withCheck.checkVisibility({ visibilityProperty: true })) return false;
  }
  return element.getClientRects().length > 0;
}

export interface WaitOptions {
  timeout: number;
  signal?: AbortSignal;
  /** Polling interval used as a safety net for changes no observer reports (CSS, media queries). */
  interval?: number;
}

/**
 * Resolves the target once it exists and is visible, or null after `timeout` ms or on abort.
 * Never waits indefinitely: every path ends in a timer, an abort, or a match, and all observers,
 * timers and listeners are released when the promise settles.
 */
export function waitForTarget(target: StepTarget, options: WaitOptions): Promise<Element | null> {
  return new Promise((resolve) => {
    if (!isBrowser() || options.signal?.aborted) return resolve(null);

    const immediate = resolveTargetNow(target);
    if (immediate && isElementVisible(immediate)) return resolve(immediate);
    if (options.timeout <= 0) return resolve(null);

    let settled = false;
    let frame = 0;
    const cleanups: Array<() => void> = [];
    const finish = (element: Element | null): void => {
      if (settled) return;
      settled = true;
      for (const cleanup of cleanups) cleanup();
      resolve(element);
    };
    const check = (): void => {
      const element = resolveTargetNow(target);
      if (element && isElementVisible(element)) finish(element);
    };
    const scheduleCheck = (): void => {
      if (frame || settled) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        check();
      });
    };

    const observer = new MutationObserver(scheduleCheck);
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'style', 'hidden', 'open', 'data-state'],
    });
    cleanups.push(() => observer.disconnect());
    cleanups.push(() => frame && cancelAnimationFrame(frame));
    cleanups.push(onAnchorsChange(scheduleCheck));

    const poll = setInterval(check, options.interval ?? 200);
    cleanups.push(() => clearInterval(poll));
    const timer = setTimeout(() => finish(null), options.timeout);
    cleanups.push(() => clearTimeout(timer));

    if (options.signal) {
      const onAbort = (): void => finish(null);
      options.signal.addEventListener('abort', onAbort, { once: true });
      cleanups.push(() => options.signal?.removeEventListener('abort', onAbort));
    }
  });
}

/**
 * Calls `onRemoved` once the element leaves the document. Frameworks frequently replace
 * elements during re-renders and route changes, so the engine re-resolves the step when this fires.
 */
export function watchRemoval(element: Element, onRemoved: () => void): () => void {
  if (!isBrowser()) return () => {};
  let done = false;
  let frame = 0;
  const check = (): void => {
    frame = 0;
    if (done || element.isConnected) return;
    stop();
    onRemoved();
  };
  const observer = new MutationObserver(() => {
    if (!frame) frame = requestAnimationFrame(check);
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  const unsubscribeAnchors = onAnchorsChange(() => {
    if (!frame) frame = requestAnimationFrame(check);
  });
  function stop(): void {
    if (done) return;
    done = true;
    observer.disconnect();
    unsubscribeAnchors();
    if (frame) cancelAnimationFrame(frame);
  }
  return stop;
}

function isScrollable(el: Element): boolean {
  const style = getComputedStyle(el);
  return /(auto|scroll|hidden|clip)/.test(style.overflow + style.overflowX + style.overflowY);
}

/** True when the element is completely inside the viewport and every clipping ancestor. */
export function isFullyVisible(element: Element, margin = 8): boolean {
  const rect = element.getBoundingClientRect();
  const { width: vw, height: vh } = viewportSize();
  // A target taller than the viewport can never fit; its top edge being near the top is enough.
  const verticalOk =
    rect.height > vh - margin * 2
      ? rect.top >= 0 && rect.top <= vh / 3
      : rect.top >= margin && rect.bottom <= vh - margin;
  const horizontalOk = rect.width > vw || (rect.left >= 0 && rect.right <= vw);
  if (!verticalOk || !horizontalOk) return false;
  for (let el = element.parentElement; el && el !== document.body; el = el.parentElement) {
    if (!isScrollable(el)) continue;
    const box = el.getBoundingClientRect();
    if (
      rect.top < box.top ||
      rect.bottom > box.bottom ||
      rect.left < box.left ||
      rect.right > box.right
    )
      return false;
  }
  return true;
}

/** Scrolls the element into view only when it is not already fully visible. */
export function scrollIntoViewIfNeeded(element: Element, options: ScrollIntoViewOptions): void {
  if (!isBrowser() || isFullyVisible(element)) return;
  const behavior: ScrollBehavior = prefersReducedMotion() ? 'auto' : (options.behavior ?? 'smooth');
  // Centering a target taller than the viewport would hide its top edge, so align it to the top.
  const tall = element.getBoundingClientRect().height > viewportSize().height - 16;
  element.scrollIntoView({ ...options, block: tall ? 'start' : options.block, behavior });
}

function viewportSize(): { width: number; height: number } {
  const root = document.documentElement;
  return {
    width: root.clientWidth || window.innerWidth,
    height: root.clientHeight || window.innerHeight,
  };
}
