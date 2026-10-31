import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/')({ component: Home });

function Home() {
  return (
    <main>
      <h1>Acme dashboard</h1>
      <section data-tour="stats" className="box">
        Revenue $48,210
      </section>
      <button type="button" data-tour="create" className="box">
        Create project
      </button>
    </main>
  );
}
