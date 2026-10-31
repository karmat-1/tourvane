# @tourvane/react

React bindings for [Tourvane](https://github.com/karmat-1/tourvane) product tours. React 18 and
19; works with Next.js (App Router and Pages Router), TanStack Router and TanStack Start.

```sh
npm install @tourvane/core @tourvane/react
```

```tsx
import {
  TourProvider,
  useCreateTour,
  useTour,
  useTourAnchor,
  type ReactTourStep,
} from '@tourvane/react';
import '@tourvane/core/styles.css';

const steps: ReactTourStep[] = [
  {
    id: 'stats',
    target: { anchor: 'stats' },
    content: { title: 'Your numbers', body: <RevenueSparkline /> },
  },
];

export function App() {
  const tour = useCreateTour({ id: 'onboarding', steps });
  return (
    <TourProvider tour={tour}>
      <Dashboard />
    </TourProvider>
  );
}

function Dashboard() {
  const { state, start } = useTour();
  const stats = useTourAnchor('stats');
  return (
    <>
      <section ref={stats}>…</section>
      <button onClick={() => start()}>Take the tour ({state.status})</button>
    </>
  );
}
```

- `useCreateTour` creates one instance per component, safe under StrictMode and on the server.
- `useTour` exposes the engine's state through `useSyncExternalStore` and stable methods.
- React content (`body`, icons, custom indicators) renders through portals, with full access to
  your app's context.

See the [React guide](https://github.com/karmat-1/tourvane/blob/main/docs/react.md).

## License

MIT
