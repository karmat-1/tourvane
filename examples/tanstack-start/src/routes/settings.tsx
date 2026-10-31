import { createFileRoute } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { TourProvider, useCreateTour } from '@tourvane/react';

// Runs on the server, so this page exercises server data, streaming SSR and hydration.
const getProfile = createServerFn({ method: 'GET' }).handler(async () => ({ name: 'Ada' }));

export const Route = createFileRoute('/settings')({
  loader: () => getProfile(),
  component: Settings,
});

function Settings() {
  const { name } = Route.useLoaderData();
  // A page level tour: destroyed with the route, so navigating away removes its card.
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
