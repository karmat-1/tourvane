import type { ReactNode } from 'react';

export interface PortalEntry {
  key: string;
  container: HTMLElement;
  render: () => ReactNode;
}

/**
 * Bridges the framework neutral renderer and React. The DOM renderer calls a mount function
 * with a container; the mount function registers an entry here, and `<TourProvider>` renders
 * every entry with `createPortal`, so tour content stays inside the app's React tree (context,
 * state, suspense) while living in the tour's DOM.
 */
export interface PortalStore {
  add(container: HTMLElement, render: () => ReactNode): () => void;
  subscribe(listener: () => void): () => void;
  getSnapshot(): readonly PortalEntry[];
  /** Number of mounted `<TourProvider>`s rendering this store. */
  hosts: number;
}

const EMPTY: readonly PortalEntry[] = [];

export function createPortalStore(): PortalStore {
  let entries: readonly PortalEntry[] = EMPTY;
  let counter = 0;
  const listeners = new Set<() => void>();
  const notify = () => {
    for (const listener of [...listeners]) listener();
  };
  return {
    hosts: 0,
    add(container, render) {
      counter += 1;
      const entry: PortalEntry = { key: `tv-portal-${counter}`, container, render };
      entries = [...entries, entry];
      notify();
      return () => {
        if (!entries.includes(entry)) return;
        entries = entries.filter((e) => e !== entry);
        notify();
      };
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => entries,
  };
}

/** Each tour created by `useCreateTour` owns one store. */
export const storesByTour = new WeakMap<object, PortalStore>();

export const emptySnapshot = (): readonly PortalEntry[] => EMPTY;
