import { TourProvider, useCreateTour } from '@tourvane/react';
import type { GetServerSideProps } from 'next';

// Rendered on the server for every request, which exercises server rendering plus hydration.
export const getServerSideProps: GetServerSideProps<{ name: string }> = async () => ({
  props: { name: 'Ada' },
});

export default function Settings({ name }: { name: string }) {
  // A page level tour: destroyed with the page, so navigating away removes its card.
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
      <main>
        <h1>Settings</h1>
        <form data-tour="settings-form" className="box">
          <label>
            Display name <input name="name" defaultValue={name} />
          </label>
        </form>
        <button type="button" id="show-tips" onClick={() => void tour.start()}>
          Show tips
        </button>
      </main>
    </TourProvider>
  );
}
