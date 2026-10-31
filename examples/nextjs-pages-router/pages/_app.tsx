import '@tourvane/core/styles.css';
import { TourProvider, useCreateTour, useTour, type ReactTourStep } from '@tourvane/react';
import type { AppProps } from 'next/app';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useRef } from 'react';
import { Greeting } from '../components/greeting';
import '../styles/globals.css';

// _app persists across page navigations, so a tour created here can span routes.
// The Pages Router renders this on the server too; the tour is inert until effects run.
export default function App({ Component, pageProps }: AppProps) {
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;
  const go = (path: string) => async () => {
    if (routerRef.current.pathname !== path) await routerRef.current.push(path);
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
  const tour = useCreateTour({ id: 'next-pages-tour', steps, missingTarget: { timeout: 5000 } });

  return (
    <TourProvider tour={tour}>
      <Nav />
      <Component {...pageProps} />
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
