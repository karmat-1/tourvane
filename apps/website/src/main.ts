import { createTour, type ThemeName, type Tour, type TourConfig } from '@tourvane/core';
import { bell, chart, checkCircle, sliders, sparkle, users } from '@tourvane/core/icons';
import '@tourvane/core/styles.css';
import { highlight, snippets } from './snippets';
import './style.css';

const root = document.documentElement;
const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector) as T;

/* Theme ------------------------------------------------------------------------------------ */

function currentTheme(): 'light' | 'dark' {
  const set = root.dataset.theme;
  if (set === 'light' || set === 'dark') return set;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

const themeToggle = $<HTMLButtonElement>('#theme-toggle');
function syncThemeLabel(): void {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  themeToggle.setAttribute('aria-label', `Switch to ${next} theme`);
}
themeToggle.addEventListener('click', () => {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  root.dataset.theme = next;
  try {
    localStorage.setItem('tv-site-theme', next);
  } catch {
    // Storage can be unavailable (private mode); the toggle still works for this visit.
  }
  syncThemeLabel();
});
syncThemeLabel();

/* Menu on narrow screens (disclosure pattern) ------------------------------------------------ */

const menuToggle = $<HTMLButtonElement>('#menu-toggle');
const menu = $('#mobile-menu');

const menuOpen = () => menuToggle.getAttribute('aria-expanded') === 'true';

function setMenu(open: boolean, returnFocus = false): void {
  menu.hidden = !open;
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  if (!open && returnFocus) menuToggle.focus();
}

menuToggle.addEventListener('click', () => setMenu(!menuOpen()));
menu.addEventListener('click', (event) => {
  if ((event.target as Element).closest('a, button')) setMenu(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menuOpen()) setMenu(false, true);
});
document.addEventListener('click', (event) => {
  const target = event.target as Node;
  if (menuOpen() && !menu.contains(target) && !menuToggle.contains(target)) setMenu(false);
});
// Leaving the narrow layout (rotating a tablet, resizing) closes the menu.
window.matchMedia('(min-width: 901px)').addEventListener('change', (event) => {
  if (event.matches) setMenu(false);
});

/* Tours ------------------------------------------------------------------------------------ */

const docs = 'https://github.com/karmat-1/tourvane/blob/main/docs/getting-started.md';
let activeTour: Tour | null = null;

/** Tours are created on demand so they always match the site's current theme. */
function run(config: Omit<TourConfig, 'theme' | 'icons' | 'className'>, at?: string): void {
  activeTour?.destroy();
  const theme: ThemeName = currentTheme();
  activeTour = createTour({
    ...config,
    theme,
    className: 'site-tour',
    icons: { bell, chart, checkCircle, sliders, sparkle, users },
  });
  void activeTour.start(at ? { at } : { resume: false });
}

/** The live demo: all three patterns on the app mock in the hero. */
const demoSteps: TourConfig['steps'] = [
  {
    id: 'welcome',
    content: {
      icon: 'sparkle',
      category: 'Live demo',
      title: 'This is Tourvane',
      description:
        'Everything you are about to see runs on this page. Use the buttons, the arrow keys, or press Escape to leave.',
    },
  },
  {
    id: 'kpis',
    target: '[data-demo="kpis"]',
    placement: 'bottom',
    indicator: { type: 'number', value: 1 },
    content: {
      icon: 'chart',
      category: 'Guide card',
      title: 'Analytics overview',
      description:
        'Cards anchor to any element, with a spotlight that follows it as the page scrolls.',
    },
  },
  {
    id: 'settings',
    target: '[data-demo="settings"]',
    placement: 'right',
    content: {
      title: 'Workspace settings',
      icon: 'sliders',
      pages: [
        {
          title: 'General',
          description: 'A multi page card keeps related tips in one step.',
        },
        {
          title: 'Members',
          icon: 'users',
          description:
            'Page through with the arrows or the keyboard. The tour does not move on until you say so.',
        },
        {
          title: 'Notifications',
          icon: 'bell',
          description:
            'Reaching the last page never advances the tour by itself. Press Next when you are ready.',
        },
      ],
    },
  },
  {
    id: 'notifications',
    target: '[data-demo="notifications"]',
    // The bell itself is clickable during this step (see the listener at the bottom).
    allowTargetInteraction: true,
    indicator: { type: 'dot', animation: 'ripple' },
    content: {
      category: 'Indicators',
      title: 'Try it: click the bell',
      description:
        'Steps can let people use the highlighted element. Clicking the bell moves the tour on, just like Next.',
    },
  },
  {
    id: 'create',
    target: '[data-demo="create"]',
    placement: 'bottom-end',
    indicator: { type: 'icon', icon: 'sparkle' },
    content: {
      category: 'Indicators',
      title: 'Point at anything',
      description:
        'Markers can be numbers, icons, dots or your own content, shown with a card or on their own as a click to continue hint.',
    },
  },
  {
    id: 'chart',
    target: '[data-demo="chart"]',
    placement: 'top',
    content: {
      title: 'Custom content',
      description: 'Cards can hold your own DOM, React or Vue content, media and actions.',
      render: ({ container }) => {
        const note = document.createElement('p');
        note.className = 'demo-note';
        note.textContent = 'This line was rendered by the page, not by Tourvane.';
        container.append(note);
      },
    },
  },
  {
    id: 'done',
    content: {
      icon: 'checkCircle',
      title: 'That is the tour',
      description:
        'Install it with npm install @tourvane/core and read the docs to build your own.',
      actions: [
        { label: 'Read the docs', variant: 'primary', onClick: () => void (location.href = docs) },
      ],
    },
  },
];

/** A second tour across this page's own sections, to show long scrolling journeys. */
const siteSteps: TourConfig['steps'] = [
  {
    id: 'site-install',
    target: '[data-site-tour="install"]',
    content: {
      title: 'Install',
      description: 'One package and a stylesheet. React and Vue adapters are optional.',
    },
  },
  {
    id: 'site-patterns',
    target: '[data-site-tour="patterns"]',
    placement: 'top',
    content: {
      title: 'Three patterns',
      description: 'Indicators, guide cards and multi page cards, mixed freely.',
    },
  },
  {
    id: 'site-features',
    target: '[data-site-tour="features"]',
    placement: 'top',
    content: {
      title: 'Production ready',
      description: 'Positioning, accessibility, SSR and cleanup are built in.',
    },
  },
  {
    id: 'site-code',
    target: '[data-site-tour="code"]',
    placement: 'left',
    content: {
      title: 'Pick your stack',
      description: 'Switch tabs to see the same tour in JavaScript, React and Vue.',
    },
  },
  {
    id: 'site-github',
    target: '[data-site-tour="github"]',
    placement: 'bottom-end',
    content: {
      title: 'Open source',
      description: 'MIT licensed. Issues and contributions are welcome.',
    },
  },
];

$('#demo-start').addEventListener('click', () => run({ id: 'site-demo', steps: demoSteps }));
const startSiteTour = () =>
  run({ id: 'site-sections', steps: siteSteps, overlay: { opacity: 0.45 } });
$('#site-tour-button').addEventListener('click', startSiteTour);
$('#menu-site-tour').addEventListener('click', startSiteTour);
document
  .querySelectorAll<HTMLButtonElement>('[data-demo-at]')
  .forEach((button) =>
    button.addEventListener('click', () =>
      run({ id: 'site-demo', steps: demoSteps }, button.dataset.demoAt),
    ),
  );

/* Copy install command ------------------------------------------------------------------------ */

const install = $('.install');
$('#copy-install').addEventListener('click', async () => {
  const text = $('#install-command').textContent ?? '';
  try {
    await navigator.clipboard.writeText(text);
    install.setAttribute('data-copied', '');
    $('#copy-status').textContent = 'Copied to clipboard';
    setTimeout(() => {
      install.removeAttribute('data-copied');
      $('#copy-status').textContent = '';
    }, 1800);
  } catch {
    $('#copy-status').textContent = 'Copy failed; select the command instead';
  }
});

/* Code tabs (WAI-ARIA tabs pattern) ----------------------------------------------------------- */

const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
const panel = $('#code-panel');
function selectTab(tab: HTMLButtonElement, focus = false): void {
  for (const t of tabs) {
    const selected = t === tab;
    t.setAttribute('aria-selected', String(selected));
    t.tabIndex = selected ? 0 : -1;
  }
  panel.innerHTML = highlight(snippets[tab.dataset.tab ?? 'vanilla'] ?? '');
  panel.parentElement?.setAttribute('aria-label', `${tab.textContent} example`);
  if (focus) tab.focus();
}
tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => selectTab(tab));
  tab.addEventListener('keydown', (event) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    selectTab(tabs[(index + step + tabs.length) % tabs.length] as HTMLButtonElement, true);
  });
});
selectTab(tabs[0] as HTMLButtonElement);

// The notifications bell in the mock advances the demo when it is the current step.
$('[data-demo="notifications"]').addEventListener('click', () => {
  if (activeTour?.getState().stepId === 'notifications') void activeTour.next();
});

// Test hook for the browser suite.
declare global {
  interface Window {
    site: { activeTour: () => Tour | null };
  }
}
window.site = { activeTour: () => activeTour };
