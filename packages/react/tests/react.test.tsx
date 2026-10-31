import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createContext, StrictMode, useContext, useState } from 'react';
import BellIcon from '@heroicons/react/24/outline/BellIcon';
import ChartBarIcon from '@heroicons/react/24/outline/ChartBarIcon';
import { ChartBar } from 'lucide-react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  TourProvider,
  useCreateTour,
  useTour,
  useTourAnchor,
  useTourEvent,
  type ReactTourConfig,
} from '../src';

const Theme = createContext('default');

const config: ReactTourConfig = {
  id: 'react',
  missingTarget: { timeout: 200 },
  icons: { chart: ChartBar },
  steps: [
    {
      id: 'one',
      target: { anchor: 'stats' },
      content: {
        title: 'Stats',
        icon: 'chart',
        body: () => <ThemedNote />,
      },
      indicator: { type: 'custom', content: <span data-testid="badge">★</span> },
    },
    {
      id: 'two',
      target: '#plain',
      content: {
        title: 'Settings',
        icon: <ChartBar aria-label="Chart" />,
        pages: [
          { title: 'General', body: ({ pageIndex }) => <em>page {pageIndex + 1}</em> },
          { title: 'Members' },
        ],
      },
    },
  ],
};

function ThemedNote() {
  return <strong data-testid="themed">theme: {useContext(Theme)}</strong>;
}

function Controls() {
  const { state, start, next, nextPage, currentStep } = useTour();
  const anchor = useTourAnchor('stats');
  return (
    <div>
      <div ref={anchor}>stats</div>
      <div id="plain">plain</div>
      <output data-testid="status">
        {state.status}:{currentStep?.id ?? 'none'}:{state.pageIndex}
      </output>
      <button onClick={() => void start()}>start</button>
      <button onClick={() => void next()}>tour next</button>
      <button onClick={() => nextPage()}>page next</button>
    </div>
  );
}

function App({ events }: { events?: string[] }) {
  const tour = useCreateTour(config);
  useTourEvent(tour, 'stepChange', ({ to }) => events?.push(to.id));
  return (
    <Theme.Provider value="ocean">
      <TourProvider tour={tour}>
        <Controls />
      </TourProvider>
    </Theme.Provider>
  );
}

afterEach(() => {
  cleanup();
  document.querySelectorAll('.tv-root').forEach((n) => n.remove());
});

describe('@tourvane/react', () => {
  it('exposes reactive state and renders React content through portals with app context', async () => {
    const events: string[] = [];
    render(<App events={events} />);
    expect(screen.getByTestId('status').textContent).toBe('idle:none:0');
    fireEvent.click(screen.getByText('start'));
    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('running:one:0'));
    // Body rendered inside the tour card, but it can read the app's context.
    const themed = await screen.findByTestId('themed');
    expect(themed.textContent).toBe('theme: ocean');
    expect(themed.closest('.tv-card')).not.toBeNull();
    // React component icon from the registry and React custom indicator.
    expect(document.querySelector('.tv-card__icon svg')).not.toBeNull();
    expect((await screen.findByTestId('badge')).closest('.tv-indicator')).not.toBeNull();
    expect(events).toEqual(['one']);

    fireEvent.click(screen.getByText('tour next'));
    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('running:two:0'));
    expect(screen.queryByTestId('themed')).toBeNull(); // the previous step's portal is unmounted
    expect((await screen.findByText('page 1')).tagName).toBe('EM');
    const icon = document.querySelector('.tv-card__icon')!;
    expect(icon.getAttribute('aria-label')).toBe('Chart');

    fireEvent.click(screen.getByText('page next'));
    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('running:two:1'));
    expect(screen.queryByText('page 1')).toBeNull();
  });

  it('creates exactly one tour and one overlay under StrictMode and destroys it on unmount', async () => {
    const created: unknown[] = [];
    function Strict() {
      const tour = useCreateTour(config, { autoStart: true });
      if (!created.includes(tour)) created.push(tour);
      return (
        <TourProvider tour={tour}>
          <Controls />
        </TourProvider>
      );
    }
    const { unmount } = render(
      <StrictMode>
        <Strict />
      </StrictMode>,
    );
    await waitFor(() => expect(document.querySelectorAll('.tv-card')).toHaveLength(1));
    expect(document.querySelectorAll('.tv-root')).toHaveLength(1);
    // StrictMode may call the initializer twice; only one instance is ever used.
    const used = created.at(-1) as { getState(): { status: string } };
    expect(used.getState().status).toBe('running');
    unmount();
    await act(() => new Promise((r) => setTimeout(r, 10)));
    expect(document.querySelectorAll('.tv-root')).toHaveLength(0);
    expect(used.getState().status).toBe('destroyed');
  });

  it('does not recreate the tour on re-render and applies new steps only when deps change', async () => {
    const instances = new Set<unknown>();
    function Dynamic() {
      const [title, setTitle] = useState('First');
      const tour = useCreateTour(
        { id: 'dyn', steps: [{ id: 'a', content: { title } }] },
        { autoStart: true, deps: [title] },
      );
      instances.add(tour);
      return <button onClick={() => setTitle('Second')}>rename</button>;
    }
    render(<Dynamic />);
    await waitFor(() =>
      expect(document.querySelector('.tv-card__title')?.textContent).toBe('First'),
    );
    fireEvent.click(screen.getByText('rename'));
    await waitFor(() =>
      expect(document.querySelector('.tv-card__title')?.textContent).toBe('Second'),
    );
    expect(instances.size).toBe(1);
  });

  it('accepts Heroicons components in the icon registry and as elements', async () => {
    function Hero() {
      const tour = useCreateTour(
        {
          id: 'hero',
          icons: { chart: ChartBarIcon },
          steps: [
            { id: 'a', content: { title: 'A', icon: 'chart' } },
            { id: 'b', content: { title: 'B', icon: <BellIcon aria-label="Alerts" /> } },
          ],
        },
        { autoStart: true },
      );
      return <TourProvider tour={tour} />;
    }
    render(<Hero />);
    await waitFor(() => expect(document.querySelector('.tv-card__icon svg')).not.toBeNull());
    expect(document.querySelector('.tv-card__icon')?.getAttribute('aria-hidden')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() =>
      expect(document.querySelector('.tv-card__icon')?.getAttribute('aria-label')).toBe('Alerts'),
    );
    expect(document.querySelector('.tv-card__icon svg')).not.toBeNull();
  });

  it('useTour() without a provider throws a helpful error', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    function Orphan() {
      useTour();
      return null;
    }
    expect(() => render(<Orphan />)).toThrow(/needs a <TourProvider>/);
    error.mockRestore();
  });

  it('anchors unregister when the element unmounts', async () => {
    function Toggle() {
      const [show, setShow] = useState(true);
      const ref = useTourAnchor('vanishing');
      const tour = useCreateTour({
        id: 'anchor',
        missingTarget: { timeout: 30, action: 'stop' },
        steps: [{ id: 'v', target: { anchor: 'vanishing' }, content: { title: 'V' } }],
      });
      const { state } = useTour(tour);
      return (
        <div>
          {show && <div ref={ref}>target</div>}
          <output data-testid="s">{state.status}</output>
          <button onClick={() => void tour.start()}>go</button>
          <button onClick={() => setShow(false)}>hide</button>
        </div>
      );
    }
    render(<Toggle />);
    fireEvent.click(screen.getByText('go'));
    await waitFor(() => expect(screen.getByTestId('s').textContent).toBe('running'));
    fireEvent.click(screen.getByText('hide'));
    await waitFor(() => expect(screen.getByTestId('s').textContent).toBe('idle'));
  });
});
