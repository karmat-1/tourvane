'use client';

// A page level tour: created when this page mounts and destroyed when the user navigates away,
// so a route change can never leave its card behind.
import { TourProvider, useCreateTour } from '@tourvane/react';

export function SettingsTips() {
  const tour = useCreateTour({
    id: 'settings-tips',
    steps: [
      {
        id: 'tip',
        target: '[data-tour="settings-form"]',
        content: { title: 'Tip', description: 'Changes save automatically.' },
      },
    ],
    overlay: { clickThrough: true },
  });
  return (
    <TourProvider tour={tour}>
      <button type="button" id="show-tips" onClick={() => void tour.start()}>
        Show tips
      </button>
    </TourProvider>
  );
}
