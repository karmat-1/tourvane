import {
  TourProvider,
  useCreateTour,
  useTour,
  useTourAnchor,
  type ReactTourStep,
} from '@tourvane/react';
import { ChartBar, Sparkles } from 'lucide-react';
import { createContext, useContext, useState } from 'react';

const UserContext = createContext('guest');

/** Rendered inside the tour card through a portal, so it can read app context and state. */
function Greeting() {
  const user = useContext(UserContext);
  const [likes, setLikes] = useState(0);
  return (
    <p className="custom-note">
      Rendered by React for {user}.{' '}
      <button type="button" onClick={() => setLikes((n) => n + 1)}>
        Helpful ({likes})
      </button>
    </p>
  );
}

const steps: ReactTourStep[] = [
  {
    id: 'stats',
    target: { anchor: 'stats' },
    indicator: { type: 'number' },
    content: {
      category: 'Overview',
      icon: <ChartBar />,
      title: 'Your numbers',
      description: 'Revenue updates every hour.',
      body: <Greeting />,
    },
  },
  {
    id: 'create',
    target: '[data-tour="create"]',
    content: {
      title: 'Create things',
      pages: [
        { title: 'Projects', description: 'Group work into projects.' },
        { title: 'Invites', description: 'Bring your team along.' },
      ],
    },
  },
  {
    id: 'done',
    content: { icon: <Sparkles />, title: 'All set', description: 'That is the whole tour.' },
  },
];

function Dashboard() {
  const { state, start } = useTour();
  const stats = useTourAnchor('stats');
  return (
    <main data-tour-status={state.status}>
      <h1>Acme dashboard</h1>
      <button type="button" id="start-tour" onClick={() => void start({ resume: false })}>
        Start tour
      </button>
      <section ref={stats} className="box">
        Revenue $48,210
      </section>
      <button type="button" data-tour="create" className="box">
        Create project
      </button>
      <p>Tour status: {state.status}</p>
    </main>
  );
}

export function App() {
  const tour = useCreateTour({ id: 'react-example', steps });
  return (
    <UserContext.Provider value="Ada">
      <TourProvider tour={tour}>
        <Dashboard />
      </TourProvider>
    </UserContext.Provider>
  );
}
