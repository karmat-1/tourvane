import { createTour } from '@tourvane/core';
import { chart, sparkle } from '@tourvane/core/icons';
import '@tourvane/core/styles.css';
import './style.css';

const tour = createTour({
  id: 'vanilla-example',
  icons: { chart, sparkle },
  steps: [
    {
      id: 'stats',
      target: '[data-tour="stats"]',
      indicator: { type: 'number' },
      content: {
        category: 'Overview',
        icon: 'chart',
        title: 'Your numbers',
        description: 'Revenue updates every hour.',
        // Custom DOM content: any element, built with plain DOM APIs.
        render: ({ container }) => {
          const note = document.createElement('p');
          note.className = 'custom-note';
          note.textContent = 'Rendered by vanilla DOM';
          container.append(note);
        },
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
      content: { icon: 'sparkle', title: 'All set', description: 'That is the whole tour.' },
    },
  ],
});

tour.on('complete', () => document.body.setAttribute('data-tour-complete', ''));
document.getElementById('start-tour')?.addEventListener('click', () => void tour.start());
