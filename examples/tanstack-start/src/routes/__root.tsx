import {
  createRootRoute,
  HeadContent,
  Link,
  Outlet,
  Scripts,
  useRouter,
} from '@tanstack/react-router';
import tourvaneCss from '@tourvane/core/styles.css?url';
import { TourProvider, useCreateTour, useTour, type ReactTourStep } from '@tourvane/react';
import { useRef, useState, type ReactNode } from 'react';
import appCss from '../style.css?url';

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Tourvane with TanStack Start' },
    ],
    links: [
      { rel: 'stylesheet', href: tourvaneCss },
      { rel: 'stylesheet', href: appCss },
    ],
  }),
  component: RootComponent,
});

function Greeting() {
  const router = useRouter();
  const [likes, setLikes] = useState(0);
  return (
    <p className="custom-note">
      Rendered by React on {router.state.location.pathname}.{' '}
      <button type="button" onClick={() => setLikes((n) => n + 1)}>
        Helpful ({likes})
      </button>
    </p>
  );
}

// The root component renders on the server and the client. The tour is created here so it
// spans routes; on the server it is created but never started and touches no DOM.
function RootComponent() {
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;
  const go = (to: '/' | '/settings') => async () => {
    if (routerRef.current.state.location.pathname !== to) await routerRef.current.navigate({ to });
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
      id: 'settings',
      target: '[data-tour="settings-form"]',
      beforeEnter: go('/settings'),
      content: {
        title: 'Settings live here',
        description: 'Change your plan and profile on this page.',
      },
    },
  ];
  const tour = useCreateTour({
    id: 'tanstack-start-tour',
    steps,
    missingTarget: { timeout: 5000 },
  });

  return (
    <RootDocument>
      <TourProvider tour={tour}>
        <Nav />
        <Outlet />
      </TourProvider>
    </RootDocument>
  );
}

function Nav() {
  const { start, state } = useTour();
  return (
    <nav data-tour-status={state.status}>
      <Link to="/">Home</Link>
      <Link to="/settings">Settings</Link>
      <button type="button" id="start-tour" onClick={() => void start({ resume: false })}>
        Start tour
      </button>
    </nav>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
