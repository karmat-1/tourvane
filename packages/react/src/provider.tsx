import type { Tour } from '@tourvane/core';
import { Fragment, useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { TourContext } from './context';
import { emptySnapshot, storesByTour, type PortalStore } from './portals';

function TourPortals({ store }: { store: PortalStore }) {
  const entries = useSyncExternalStore(store.subscribe, store.getSnapshot, emptySnapshot);
  useEffect(() => {
    store.hosts += 1;
    return () => {
      store.hosts -= 1;
    };
  }, [store]);
  return (
    <>
      {entries.map((entry) => (
        <Fragment key={entry.key}>{createPortal(entry.render(), entry.container)}</Fragment>
      ))}
    </>
  );
}

export interface TourProviderProps {
  tour: Tour;
  children?: ReactNode;
}

/**
 * Makes `tour` available to `useTour()` and renders React content (bodies, icons, custom
 * indicators) through portals so it shares your app's context and state.
 */
export function TourProvider({ tour, children }: TourProviderProps) {
  const store = storesByTour.get(tour);
  return (
    <TourContext.Provider value={tour}>
      {children}
      {store ? <TourPortals store={store} /> : null}
    </TourContext.Provider>
  );
}
