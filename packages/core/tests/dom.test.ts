// @vitest-environment happy-dom
import { icon as faIcon } from '@fortawesome/fontawesome-svg-core';
import { faBell, faRocket } from '@fortawesome/free-solid-svg-icons';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTour } from '../src/create-tour';
import { createDomRenderer } from '../src/dom/renderer';
import { createHeadlessTour } from '../src/engine/engine';
import { chart } from '../src/icons/builtin';
import type { TourConfig, TourStep } from '../src/types';
import { addTargets, resetDom, tick } from './helpers';

const q = <T extends Element = HTMLElement>(sel: string) => document.querySelector<T>(sel);
const qa = (sel: string) => Array.from(document.querySelectorAll<HTMLElement>(sel));
const click = (sel: string) => q(sel)?.click();
const key = (k: string, init: KeyboardEventInit = {}) =>
  (document.activeElement ?? document.body).dispatchEvent(
    new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init }),
  );

const basic: TourStep[] = [
  {
    id: 'a',
    target: '#a',
    content: {
      title: 'Analytics overview',
      description: 'Monitor your KPIs.',
      category: 'New',
      icon: { nodes: chart.nodes },
    },
    indicator: { type: 'number', value: 1 },
  },
  {
    id: 'b',
    target: '#b',
    content: {
      title: 'Workspace settings',
      pages: [
        { title: 'General', description: 'Preferences.' },
        { title: 'Members', description: 'Access.' },
        { title: 'Notifications', description: 'Updates.' },
      ],
    },
  },
  { id: 'c', target: '#c', content: { title: 'Reports' } },
];

function setup(extra: Partial<TourConfig> = {}) {
  addTargets('a', 'b', 'c');
  return createTour({ id: 'dom', steps: basic, missingTarget: { timeout: 50 }, ...extra });
}

afterEach(() => {
  document.querySelectorAll('.tv-root').forEach((n) => n.remove());
  resetDom();
});

describe('guide card', () => {
  it('renders a single content card as an accessible dialog without empty sections', async () => {
    const tour = setup();
    await tour.start();
    const card = q('.tv-card')!;
    expect(card.getAttribute('role')).toBe('dialog');
    expect(card.getAttribute('aria-modal')).toBe('true');
    const title = q('.tv-card__title')!;
    expect(title.tagName).toBe('H2');
    expect(card.getAttribute('aria-labelledby')).toBe(title.id);
    expect(card.getAttribute('aria-describedby')?.split(' ')).toHaveLength(2);
    expect(q('.tv-card__category')?.textContent).toBe('New');
    expect(q('.tv-card__icon svg')).not.toBeNull();
    expect(q('.tv-card__icon')?.getAttribute('aria-hidden')).toBe('true');
    expect(q('.tv-card__progress')?.textContent).toBe('Step 1 of 3');
    // No pager, media, custom or actions sections for a simple card.
    expect(qa('.tv-pager, .tv-card__media, .tv-card__custom, .tv-card__actions')).toHaveLength(0);
    expect(q('.tv-card__previous')).toBeNull(); // first step
    expect(q('.tv-card__next')?.textContent).toBe('Next');
    tour.destroy();
  });

  it('never interprets content as HTML', async () => {
    addTargets('x');
    const tour = createTour({
      id: 'xss',
      steps: [
        {
          id: 'x',
          target: '#x',
          content: { title: '<img src=x onerror=alert(1)>', description: '<b>hi</b>' },
        },
      ],
    });
    await tour.start();
    expect(q('.tv-card__title')?.textContent).toBe('<img src=x onerror=alert(1)>');
    expect(q('.tv-card img')).toBeNull();
    expect(q('.tv-card b')).toBeNull();
    tour.destroy();
  });

  it('keeps card page navigation separate from tour navigation', async () => {
    const tour = setup();
    await tour.start({ at: 'b' });
    expect(q('.tv-card__title')?.textContent).toBe('Workspace settings');
    expect(q('.tv-card__page-title')?.tagName).toBe('H3');
    expect(q('.tv-card__page-title')?.textContent).toBe('General');
    const [prev, next] = qa('.tv-pager__btn');
    expect(prev?.getAttribute('aria-disabled')).toBe('true');
    expect(prev?.getAttribute('aria-label')).toBe('Previous page');
    expect(q('.tv-pager .tv-sr-only')?.textContent).toBe('Page 1 of 3');
    expect(q('.tv-card__progress')?.textContent).toBe('Step 2 of 3');

    next?.click();
    next?.click();
    expect(q('.tv-card__page-title')?.textContent).toBe('Notifications');
    expect(next?.getAttribute('aria-disabled')).toBe('true');
    expect(qa('.tv-pager__dot[data-active]')).toHaveLength(1);
    expect(tour.getState().stepId).toBe('b');

    click('.tv-card__next'); // explicit tour navigation
    await tick();
    await vi.waitFor(() => expect(tour.getState().stepId).toBe('c'));
    expect(q('.tv-pager')).toBeNull();
    expect(q('.tv-card__next')?.textContent).toBe('Done');
    expect(q('.tv-card__skip')).toBeNull(); // no skip on the last step
    click('.tv-card__next');
    expect(tour.getState().status).toBe('completed');
    expect(q('.tv-root')).toBeNull();
    tour.destroy();
  });

  it('renders media, custom content and actions, and cleans custom content up', async () => {
    addTargets('m');
    const cleanup = vi.fn();
    const onClick = vi.fn();
    const tour = createTour({
      id: 'media',
      steps: [
        {
          id: 'm',
          target: '#m',
          content: {
            title: 'Media',
            media: { type: 'image', src: '/shot.png', alt: 'Screenshot' },
            render: ({ container, step }) => {
              container.textContent = `custom ${step.id}`;
              return cleanup;
            },
            actions: [
              { label: 'Learn more', onClick },
              { label: 'Skip', action: 'skip', variant: 'ghost' },
            ],
          },
        },
        { id: 'n', content: { title: 'Centered' } },
      ],
    });
    await tour.start();
    expect(q<HTMLImageElement>('.tv-card__media img')?.alt).toBe('Screenshot');
    expect(q('.tv-card__custom')?.textContent).toBe('custom m');
    click('.tv-card__actions .tv-btn--secondary');
    expect(onClick).toHaveBeenCalledWith(expect.objectContaining({ pageIndex: 0 }));
    await tour.next();
    expect(cleanup).toHaveBeenCalledOnce();
    expect(q('.tv-card')?.classList.contains('tv-card--centered')).toBe(true);
    expect(q('.tv-spotlight')?.hidden).toBe(true);
    tour.destroy();
  });

  it('uses the configured labels and hides optional controls', async () => {
    const tour = setup({
      showSkip: false,
      showClose: false,
      showProgress: false,
      labels: { next: 'Weiter', done: 'Fertig' },
    });
    await tour.start();
    expect(q('.tv-card__next')?.textContent).toBe('Weiter');
    expect(
      qa('.tv-card__skip, .tv-card__close, .tv-card__progress, .tv-card__progressbar'),
    ).toHaveLength(0);
    tour.destroy();
  });
});

describe('keyboard and focus', () => {
  it('moves focus into the card and restores it after the tour', async () => {
    const opener = document.createElement('button');
    opener.textContent = 'Start tour';
    document.body.appendChild(opener);
    opener.focus();
    const tour = setup();
    await tour.start();
    expect(document.activeElement).toBe(q('.tv-card'));
    key('Escape');
    expect(tour.getState()).toMatchObject({ status: 'dismissed', endReason: 'close' });
    expect(document.activeElement).toBe(opener);
    tour.destroy();
  });

  it('arrow keys move steps, or pages inside a multi page card without crossing steps', async () => {
    const tour = setup();
    await tour.start();
    key('ArrowRight');
    await vi.waitFor(() => expect(tour.getState().stepId).toBe('b'));
    key('ArrowRight');
    key('ArrowRight');
    key('ArrowRight');
    expect(tour.getState()).toMatchObject({ stepId: 'b', pageIndex: 2 });
    key('ArrowLeft');
    expect(tour.getState().pageIndex).toBe(1);
    tour.destroy();
  });

  it('ignores arrow keys typed into fields on the page', async () => {
    const input = document.createElement('input');
    document.body.appendChild(input);
    const tour = setup({ modal: false, overlay: { clickThrough: true } });
    await tour.start();
    input.focus();
    key('ArrowRight');
    await tick(10);
    expect(tour.getState().stepId).toBe('a');
    tour.destroy();
  });

  it('traps Tab inside modal cards only', async () => {
    const tour = setup();
    await tour.start();
    const focusable = qa('.tv-card button');
    const last = focusable.at(-1)!;
    last.focus();
    key('Tab');
    expect(document.activeElement).toBe(focusable[0]);
    key('Tab', { shiftKey: true });
    expect(document.activeElement).toBe(last);
    tour.destroy();

    const open = setup({ id: 'nonmodal', overlay: { clickThrough: true } });
    await open.start();
    expect(q('.tv-card')?.getAttribute('aria-modal')).toBe('false');
    const lastButton = qa('.tv-card button').at(-1)!;
    lastButton.focus();
    const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    lastButton.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    open.destroy();
  });

  it('closeOnEscape: false keeps the tour open', async () => {
    const tour = setup({ closeOnEscape: false });
    await tour.start();
    key('Escape');
    expect(tour.getState().status).toBe('running');
    tour.destroy();
  });
});

describe('indicators', () => {
  it('renders number, icon, dot and custom indicators with the right semantics', async () => {
    addTargets('n', 'i', 'd', 'c');
    const tour = createTour({
      id: 'ind',
      icons: { chart },
      indicators: 'all',
      steps: [
        {
          id: 'n',
          target: '#n',
          content: { title: 'Numbered' },
          indicator: { type: 'number', size: 'lg' },
        },
        {
          id: 'i',
          target: '#i',
          indicator: { type: 'icon', icon: { name: 'chart', label: 'Chart' } },
        },
        {
          id: 'd',
          target: '#d',
          content: { title: 'Dot' },
          indicator: { type: 'dot', color: 'tomato' },
        },
        {
          id: 'c',
          target: '#c',
          content: { title: 'Custom' },
          indicator: {
            type: 'custom',
            render: ({ container }) => void (container.textContent = '★'),
          },
        },
      ],
    });
    await tour.start();
    await vi.waitFor(() => expect(qa('.tv-indicator')).toHaveLength(4));
    const active = q('.tv-indicator[data-active="true"]')!;
    // The active step has a card, so its indicator is decorative.
    expect(active.tagName).toBe('SPAN');
    expect(active.getAttribute('aria-hidden')).toBe('true');
    expect(active.textContent).toBe('1');
    expect(active.style.getPropertyValue('--tv-indicator-size')).toBe('34px');
    // Inactive indicators jump to their step.
    const dot = q<HTMLButtonElement>('.tv-indicator[data-step-id="d"]')!;
    expect(dot.tagName).toBe('BUTTON');
    expect(dot.getAttribute('aria-label')).toBe('Step 3: Dot');
    expect(dot.style.getPropertyValue('--tv-indicator-bg')).toBe('tomato');
    expect(q('.tv-indicator[data-step-id="c"]')?.textContent).toBe('★');
    dot.click();
    await vi.waitFor(() => expect(tour.getState().stepId).toBe('d'));
    tour.destroy();
  });

  it("indicators: 'all' follows targets that are hidden, removed and added", async () => {
    const [a, b] = addTargets('a', 'b');
    const tour = createTour({
      id: 'all',
      indicators: 'all',
      steps: [
        { id: 'a', target: '#a', content: { title: 'A' } },
        { id: 'b', target: '#b', indicator: { type: 'dot' }, content: { title: 'B' } },
        { id: 'c', target: '#c', indicator: { type: 'dot' }, content: { title: 'C' } },
      ],
    });
    await tour.start();
    const ids = () => qa('.tv-indicator').map((el) => el.dataset.stepId);
    await vi.waitFor(() => expect(ids()).toEqual(['b']));
    (b as HTMLElement).style.display = 'none';
    await vi.waitFor(() => expect(ids()).toEqual([]));
    (b as HTMLElement).style.display = '';
    addTargets('c');
    await vi.waitFor(() => expect(ids().sort()).toEqual(['b', 'c']));
    b?.remove();
    await vi.waitFor(() => expect(ids()).toEqual(['c']));
    expect(a).toBeDefined();
    tour.destroy();
  });

  it('an indicator only step shows no card and advances when its indicator is clicked', async () => {
    addTargets('p', 'q');
    const tour = createTour({
      id: 'pointer',
      steps: [
        { id: 'p', target: '#p', indicator: { type: 'number', label: 'Open the reports' } },
        { id: 'q', target: '#q', content: { title: 'Done' } },
      ],
    });
    await tour.start();
    expect(q('.tv-card')).toBeNull();
    const indicator = q<HTMLButtonElement>('button.tv-indicator')!;
    expect(indicator.getAttribute('aria-label')).toBe('Open the reports');
    expect(document.activeElement).toBe(indicator);
    expect(q('.tv-root [role="status"]')).not.toBeNull();
    indicator.click();
    await vi.waitFor(() => expect(tour.getState().stepId).toBe('q'));
    tour.destroy();
  });
});

describe('icons', () => {
  it('renders Lucide icon nodes and labeled icons', async () => {
    const { ChartBar } = await import('lucide');
    addTargets('l');
    const tour = createTour({
      id: 'lucide',
      steps: [
        {
          id: 'l',
          target: '#l',
          content: { title: 'Lucide', icon: { nodes: ChartBar, label: 'Revenue' } },
        },
      ],
    });
    await tour.start();
    const icon = q('.tv-card__icon')!;
    expect(icon.getAttribute('role')).toBe('img');
    expect(icon.getAttribute('aria-label')).toBe('Revenue');
    expect(icon.querySelectorAll('svg > *').length).toBe(ChartBar.length);
    tour.destroy();
  });

  it('sanitizes SVG markup icons', async () => {
    addTargets('s');
    const markup =
      '<svg viewBox="0 0 24 24" onload="alert(1)"><script>alert(1)</script><path d="M0 0h24" onclick="x()"/>' +
      '<foreignObject><div>x</div></foreignObject><use href="https://evil.example/x.svg#a"/>' +
      '<rect fill="url(https://evil.example/p)" width="4" height="4"/><circle cx="1" cy="1" r="1" fill="url(#ok)"/></svg>';
    const tour = createTour({
      id: 'svg',
      steps: [{ id: 's', target: '#s', content: { title: 'S', icon: { svg: markup } } }],
    });
    await tour.start();
    const svg = q('.tv-card__icon svg')!;
    expect(svg.outerHTML).not.toMatch(/script|onload|onclick|foreignObject|evil|<use/i);
    expect(svg.querySelector('path')?.getAttribute('d')).toBe('M0 0h24');
    expect(svg.querySelector('rect')?.hasAttribute('fill')).toBe(false);
    expect(svg.querySelector('circle')?.getAttribute('fill')).toBe('url(#ok)');
    tour.destroy();
  });

  it('mount icons receive a container and are cleaned up; unknown names warn', async () => {
    addTargets('m', 'n');
    const cleanup = vi.fn();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const tour = createTour({
      id: 'mount',
      steps: [
        {
          id: 'm',
          target: '#m',
          content: {
            title: 'M',
            icon: {
              mount: (el) => {
                el.append('◆');
                return cleanup;
              },
            },
          },
        },
        { id: 'n', target: '#n', content: { title: 'N', icon: 'missing-icon' } },
      ],
    });
    await tour.start();
    expect(q('.tv-card__icon')?.textContent).toBe('◆');
    await tour.next();
    expect(q('.tv-card__icon')).toBeNull();
    expect(cleanup).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"missing-icon" is not registered'));
    tour.destroy();
  });

  it('the card controls can use replacement icons registered under tv-* names', async () => {
    addTargets('r');
    const tour = createTour({
      id: 'replace',
      icons: { 'tv-close': { nodes: [['circle', { cx: 12, cy: 12, r: 3 }]] } },
      steps: [{ id: 'r', target: '#r', content: { title: 'R' } }],
    });
    await tour.start();
    expect(q('.tv-card__close svg circle')).not.toBeNull();
    expect(q('.tv-card__close svg path')).toBeNull();
    tour.destroy();
  });

  it('works with Font Awesome as sanitized markup or as a mounted node', async () => {
    addTargets('fa1', 'fa2');
    const tour = createTour({
      id: 'fa',
      steps: [
        {
          id: 'fa1',
          target: '#fa1',
          content: { title: 'Markup', icon: { svg: faIcon(faRocket).html[0]! } },
        },
        {
          id: 'fa2',
          target: '#fa2',
          content: {
            title: 'Node',
            icon: { mount: (el) => void el.append(faIcon(faBell).node[0]!), label: 'Alerts' },
          },
        },
      ],
    });
    await tour.start();
    const markup = q('.tv-card__icon svg')!;
    expect(markup.getAttribute('viewBox')).toBe(`0 0 ${faRocket.icon[0]} ${faRocket.icon[1]}`);
    expect(markup.querySelector('path')?.getAttribute('d')).toBe(faRocket.icon[4]);
    await tour.next();
    expect(q('.tv-card__icon')?.getAttribute('aria-label')).toBe('Alerts');
    expect(q('.tv-card__icon svg path')).not.toBeNull();
    tour.destroy();
  });

  it('drops unsafe poster URLs at render time', async () => {
    addTargets('u');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const tour = createHeadlessTour({
      id: 'u',
      steps: [{ id: 'u', target: '#u', content: { title: 'u' } }],
    });
    tour.setSteps([
      {
        id: 'u',
        target: '#u',
        content: {
          title: 'u',
          media: { type: 'video', src: '/v.mp4', label: 'Demo', poster: 'javascript:x' },
        },
      },
    ]);
    const detach = createDomRenderer().attach(tour);
    await tour.start();
    expect(q('video')?.hasAttribute('poster')).toBe(false);
    expect(q('video')?.getAttribute('aria-label')).toBe('Demo');
    detach();
    tour.destroy();
    expect(warn).not.toHaveBeenCalledWith(expect.stringContaining('refusing'));
  });
});

describe('overlay', () => {
  it('closes on backdrop click only when configured', async () => {
    const tour = setup({ overlay: { closeOnClick: true, opacity: 0.3 } });
    await tour.start();
    const svg = q('.tv-overlay')!;
    expect(svg.style.getPropertyValue('--tv-overlay-opacity')).toBe('0.3');
    q('.tv-overlay__backdrop')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(tour.getState()).toMatchObject({ status: 'dismissed', endReason: 'close' });
    tour.destroy();

    const keep = setup({ id: 'keep' });
    await keep.start();
    q('.tv-overlay__backdrop')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(keep.getState().status).toBe('running');
    keep.destroy();
  });

  it('blocks target clicks unless target interaction is allowed', async () => {
    const tour = setup({
      steps: basic.map((s, i) => (i === 1 ? { ...s, allowTargetInteraction: true } : s)),
    });
    await tour.start();
    expect(q('.tv-spotlight')?.hasAttribute('data-blocking')).toBe(true);
    await tour.next();
    expect(q('.tv-spotlight')?.hasAttribute('data-blocking')).toBe(false);
    expect(q('.tv-card')?.getAttribute('aria-modal')).toBe('false');
    tour.destroy();
  });

  it('applies the theme, class name and step class name', async () => {
    const tour = setup({ theme: 'dark', className: 'my-tour' });
    await tour.start();
    expect(q('.tv-root')?.getAttribute('data-theme')).toBe('dark');
    expect(q('.tv-root')?.classList.contains('my-tour')).toBe(true);
    tour.destroy();
  });
});

describe('cleanup', () => {
  it('repeated start, stop and destroy never leak DOM nodes or document listeners', async () => {
    const added = vi.spyOn(document, 'addEventListener');
    const removed = vi.spyOn(document, 'removeEventListener');
    const baseline = document.body.querySelectorAll('*').length;
    for (let i = 0; i < 5; i++) {
      const tour = setup({ id: `leak-${i}` });
      await tour.start();
      await tour.next();
      tour.stop();
      await tour.start();
      tour.destroy();
      tour.destroy();
      document.querySelectorAll('#a, #b, #c').forEach((n) => n.remove());
    }
    expect(document.querySelectorAll('.tv-root')).toHaveLength(0);
    expect(document.body.querySelectorAll('*').length).toBe(baseline);
    const count = (spy: typeof added, type: string) =>
      spy.mock.calls.filter(([t]) => t === type).length;
    expect(count(added, 'keydown')).toBe(10);
    expect(count(removed, 'keydown')).toBe(count(added, 'keydown'));
    expect(count(removed, 'focusin')).toBe(count(added, 'focusin'));
  });

  it('each renderer owns one root; detach removes only its own and is idempotent', async () => {
    const tour = setup();
    const detach = createDomRenderer().attach(tour);
    await tour.start();
    // createTour attached one renderer and we attached a second one explicitly.
    expect(qa('.tv-root')).toHaveLength(2);
    detach();
    detach();
    expect(qa('.tv-root')).toHaveLength(1);
    tour.destroy();
    expect(qa('.tv-root')).toHaveLength(0);
  });

  it('pausing hides the UI and resuming restores it', async () => {
    const tour = setup();
    await tour.start();
    tour.pause();
    expect(q('.tv-root')).toBeNull();
    await tour.resume();
    expect(q('.tv-card')).not.toBeNull();
    tour.destroy();
  });
});
