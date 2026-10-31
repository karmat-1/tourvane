import '@tourvane/core/styles.css';
import {
  createRootRoute,
  createRoute,
  createRouter,
  Link,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router';
import { TourProvider, useCreateTour, useTour, type ReactTourStep } from '@tourvane/react';
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

/* Routes ----------------------------------------------------------------------------------------- */

const rootRoute = createRootRoute({ component: Root });

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: () => (
    <main>
      <h1>Acme dashboard</h1>
      <section data-tour="stats" className="box">
        Revenue $48,210
      </section>
      <button type="button" data-tour="create" className="box">
        Create project
      </button>
    </main>
  ),
});

const settingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/settings',
  // A slow loader: the tour waits for the route's content instead of giving up.
  loader: () =>
    new Promise<{ name: string }>((resolve) => setTimeout(() => resolve({ name: 'Ada' }), 400)),
  pendingComponent: () => <p>Loading settings…</p>,
  component: Settings,
});

const router = createRouter({ routeTree: rootRoute.addChildren([indexRoute, settingsRoute]) });

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

/* Layout level tour: lives in the root route, so it spans every page ------------------------------ */

function Greeting() {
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

const go = (to: '/' | '/settings') => async () => {
  if (router.state.location.pathname !== to) await router.navigate({ to });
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

function Root() {
  const tour = useCreateTour({
    id: 'tanstack-router-tour',
    steps,
    missingTarget: { timeout: 5000 },
  });
  return (
    <TourProvider tour={tour}>
      <Nav />
      <Outlet />
    </TourProvider>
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

/* Page level tour: destroyed when the route unmounts ---------------------------------------------- */

function Settings() {
  const { name } = settingsRoute.useLoaderData();
  const tips = useCreateTour({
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
    <TourProvider tour={tips}>
      <main>
        <h1>Settings</h1>
        <form data-tour="settings-form" className="box">
          <label>
            Display name <input name="name" defaultValue={name} />
          </label>
        </form>
        <button type="button" id="show-tips" onClick={() => void tips.start()}>
          Show tips
        </button>
      </main>
    </TourProvider>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
