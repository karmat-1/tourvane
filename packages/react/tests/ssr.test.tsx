// @vitest-environment node
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TourProvider, useCreateTour, useTour } from '../src';

function Page() {
  const tour = useCreateTour(
    {
      id: 'ssr',
      steps: [{ id: 'a', target: '#a', content: { title: 'A', body: <p>server safe</p> } }],
    },
    { autoStart: true },
  );
  return (
    <TourProvider tour={tour}>
      <Status />
    </TourProvider>
  );
}

function Status() {
  const { state } = useTour();
  return <span id="status">{state.status}</span>;
}

describe('server rendering', () => {
  it('renders without browser globals and without any tour markup', () => {
    expect(typeof window).toBe('undefined');
    const html = renderToString(<Page />);
    expect(html).toBe('<span id="status">idle</span>');
  });
});
