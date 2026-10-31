import { expect, test as base, type Page } from '@playwright/test';

/**
 * Instruments the page before any script runs: counts live event listeners on window,
 * document and elements, and live Mutation/Resize/Intersection observers. Leak tests compare
 * these counts before a tour starts and after it is destroyed.
 */
const instrument = () => {
  // Every registration, so counts can be taken over live targets only: listeners on detached
  // elements are collected with the element and are not leaks.
  type Entry = { target: EventTarget; type: string; capture: boolean; listener: unknown };
  const entries = new Set<Entry>();
  const captureOf = (o?: boolean | EventListenerOptions) =>
    typeof o === 'boolean' ? o : !!o?.capture;
  const find = (target: EventTarget, type: string, listener: unknown, capture: boolean) => {
    for (const e of entries) {
      if (
        e.target === target &&
        e.type === type &&
        e.listener === listener &&
        e.capture === capture
      )
        return e;
    }
    return undefined;
  };
  const origAdd = EventTarget.prototype.addEventListener;
  const origRemove = EventTarget.prototype.removeEventListener;
  EventTarget.prototype.addEventListener = function (type, listener, options) {
    const capture = captureOf(options);
    if (listener && !find(this, type, listener, capture))
      entries.add({ target: this, type, capture, listener });
    return origAdd.call(this, type, listener, options);
  };
  EventTarget.prototype.removeEventListener = function (type, listener, options) {
    const entry = find(this, type, listener, captureOf(options));
    if (entry) entries.delete(entry);
    return origRemove.call(this, type, listener, options);
  };
  const liveListeners = () => {
    const counts: Record<string, number> = {};
    for (const e of entries) {
      const t = e.target;
      const name =
        t === window
          ? 'window'
          : t === document
            ? 'document'
            : t instanceof Element
              ? t.nodeName
              : null;
      if (!name || (t instanceof Element && !t.isConnected)) continue;
      const key = `${name}:${e.type}:${e.capture}`;
      counts[key] = (counts[key] ?? 0) + 1;
    }
    return counts;
  };

  const observers = { MutationObserver: 0, ResizeObserver: 0, IntersectionObserver: 0 };
  for (const name of Object.keys(observers) as Array<keyof typeof observers>) {
    const Original = window[name] as unknown as new (...args: unknown[]) => {
      observe: (...args: unknown[]) => void;
      disconnect: () => void;
    };
    const Wrapped = class extends Original {
      private active = false;
      override observe(...args: unknown[]) {
        if (!this.active) {
          this.active = true;
          observers[name]++;
        }
        return super.observe(...args);
      }
      override disconnect() {
        if (this.active) {
          this.active = false;
          observers[name]--;
        }
        return super.disconnect();
      }
    };
    (window as unknown as Record<string, unknown>)[name] = Wrapped;
  }

  (window as unknown as { __leaks: () => unknown }).__leaks = () => ({
    listeners: liveListeners(),
    observers: { ...observers },
  });
};

export const test = base.extend<{ instrumented: Page }>({
  instrumented: async ({ page }, use) => {
    await page.addInitScript(instrument);
    await use(page);
  },
});

export { expect };

export async function leaks(page: Page) {
  return page.evaluate(() =>
    (window as unknown as { __leaks: () => unknown }).__leaks(),
  ) as Promise<{
    listeners: Record<string, number>;
    observers: Record<string, number>;
  }>;
}

export async function openTour(page: Page, query: string) {
  await page.goto(`/?${query}&autostart=1`);
  await expect(
    page.locator('.tv-card[data-ready], .tv-indicator[data-ready]').first(),
  ).toBeVisible();
}

/** Clicks the card's Next button and waits for the given step to be on screen. */
export async function nextTo(page: Page, stepId: string) {
  await page.locator('.tv-card__next').click();
  await expect(page.locator(`.tv-card[data-step-id="${stepId}"][data-ready]`)).toBeVisible();
}

export async function rect(page: Page, selector: string) {
  const box = await page.locator(selector).first().boundingBox();
  if (!box) throw new Error(`no box for ${selector}`);
  return box;
}

export const viewport = (page: Page) => page.viewportSize() ?? { width: 0, height: 0 };
