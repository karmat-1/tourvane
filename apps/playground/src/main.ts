import {
  createTour,
  memoryStorageAdapter,
  type Placement,
  type ThemeName,
  type Tour,
} from '@tourvane/core';
import { builtinIcons } from '@tourvane/core/icons';
import '@tourvane/core/styles.css';
import './style.css';
import { tours } from './tours';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const params = new URLSearchParams(location.search);

const controls = {
  tour: $<HTMLSelectElement>('tour-select'),
  theme: $<HTMLSelectElement>('theme-select'),
  placement: $<HTMLSelectElement>('placement-select'),
  overlay: $<HTMLInputElement>('overlay-toggle'),
  spotlight: $<HTMLInputElement>('spotlight-toggle'),
  allIndicators: $<HTMLInputElement>('all-indicators-toggle'),
  persist: $<HTMLInputElement>('persist-toggle'),
};

// URL parameters make every configuration reachable from tests: ?tour=multi&theme=dark&overlay=0
controls.tour.value = params.get('tour') ?? 'full';
controls.theme.value = params.get('theme') ?? 'light';
controls.placement.value = params.get('placement') ?? '';
controls.overlay.checked = params.get('overlay') !== '0';
controls.spotlight.checked = params.get('spotlight') !== '0';
controls.allIndicators.checked = params.get('indicators') === 'all';
controls.persist.checked = params.get('persist') === '1';

const log = $<HTMLOListElement>('event-log');
const sessionStorageForDemo = memoryStorageAdapter();
let tour: Tour | null = null;

function logEvent(text: string): void {
  const item = document.createElement('li');
  item.textContent = text;
  log.prepend(item);
  while (log.children.length > 30) log.lastElementChild?.remove();
}

function build(): Tour {
  tour?.destroy();
  const placement = controls.placement.value as Placement | '';
  const steps = (tours[controls.tour.value] ?? tours.full ?? []).map((step) =>
    placement ? { ...step, placement } : step,
  );
  const next = createTour({
    id: `playground-${controls.tour.value}`,
    steps,
    icons: builtinIcons,
    theme: controls.theme.value as ThemeName,
    overlay: controls.overlay.checked,
    spotlight: controls.spotlight.checked,
    indicators: controls.allIndicators.checked ? 'all' : 'active',
    persistence: controls.persist.checked ? { storage: sessionStorageForDemo } : undefined,
    missingTarget: { timeout: 2000 },
  });
  next.on('start', () => logEvent('start'));
  next.on('stepChange', ({ to }) => logEvent(`stepChange → ${to.id}`));
  next.on('pageChange', ({ from, to }) => logEvent(`pageChange ${from + 1} → ${to + 1}`));
  next.on('complete', () => logEvent('complete'));
  next.on('skip', () => logEvent('skip'));
  next.on('close', ({ source }) => logEvent(`close (${source})`));
  next.on('stop', ({ reason }) => logEvent(`stop (${reason})`));
  next.on('error', ({ error }) => logEvent(`error ${error.code}`));
  tour = next;
  return next;
}

$('start-button').addEventListener('click', () => void build().start());
$('destroy-button').addEventListener('click', () => {
  tour?.destroy();
  tour = null;
  logEvent('destroyed');
});
$('more-button').addEventListener('click', (event) => {
  const panel = $('more-menu');
  panel.hidden = !panel.hidden;
  (event.currentTarget as HTMLElement).setAttribute('aria-expanded', String(!panel.hidden));
});
document
  .querySelectorAll('a.nav-item')
  .forEach((a) => a.addEventListener('click', (e) => e.preventDefault()));

// Test hook for the Playwright suite.
declare global {
  interface Window {
    playground: { build: typeof build; current: () => Tour | null; createTour: typeof createTour };
  }
}
window.playground = { build, current: () => tour, createTour };

if (params.get('autostart') === '1') void build().start();
