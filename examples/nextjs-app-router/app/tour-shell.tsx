'use client';

// The client boundary. Everything that creates or controls a tour lives below 'use client'.
// The tour is created once here, in the root layout, so it survives route changes and can
// guide the user across pages. Nothing touches the DOM during server rendering.
import { TourProvider, useCreateTour, useTour, type ReactTourStep } from '@tourvane/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, type ReactNode } from 'react';
import { Greeting } from './greeting';

export function TourShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;
  const go = (path: string) => () => {
    if (window.location.pathname !== path) routerRef.current.push(path);
  };

  const steps: ReactTourStep[] = [
    {
      id: 'stats',
      target: '[data-tour="stats"]',
      beforeEnter: go('/'),
      indicator: { type: 'number' },
      content: {
        category: 'Overview',
        title: 'Your numbers',
        description: 'Revenue updates every hour.',
        body: <Greeting />,
      },
    },
    {
      id: 'create',
      target: '[data-tour="create"]',
      beforeEnter: go('/'),
      content: {
        title: 'Create things',
        pages: [
          { title: 'Projects', description: 'Group work into projects.' },
          { title: 'Invites', description: 'Bring your team along.' },
        ],
      },
    },
    {
      // Lives on another route: the step navigates there, then waits for the target to render.
      id: 'settings',
      target: '[data-tour="settings-form"]',
      beforeEnter: go('/settings'),
      content: {
        title: 'Settings live here',
        description: 'Change your plan and profile on this page.',
      },
    },
  ];
  const tour = useCreateTour({ id: 'next-app-tour', steps, missingTarget: { timeout: 5000 } });

  return (
    <TourProvider tour={tour}>
      <Nav />
      {children}
    </TourProvider>
  );
}

function Nav() {
  const { start, state } = useTour();
  return (
    <nav data-tour-status={state.status}>
      <Link href="/">Home</Link>
      <Link href="/settings">Settings</Link>
      <button type="button" id="start-tour" onClick={() => void start({ resume: false })}>
        Start tour
      </button>
    </nav>
  );
}
