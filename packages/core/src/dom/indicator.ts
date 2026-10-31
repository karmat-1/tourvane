import { warn } from '../env';
import { renderIcon } from '../icons/render';
import type { PositioningAdapter } from '../positioning/types';
import type { IndicatorClickAction, IndicatorSpec, StepInfo, Tour } from '../types';
import { h } from './h';

const SIZES = { sm: 20, md: 26, lg: 34 } as const;

export interface IndicatorView {
  element: HTMLElement;
  destroy(): void;
}

interface IndicatorOptions {
  doc: Document;
  tour: Tour;
  step: StepInfo;
  spec: IndicatorSpec;
  target: Element;
  active: boolean;
  positioning: PositioningAdapter;
  pageIndex: number;
}

function defaultClickAction(step: StepInfo, active: boolean): IndicatorClickAction {
  if (!active) return 'activate';
  return step.config.content ? 'none' : 'next';
}

/**
 * Pattern A: a marker pinned to the target. Interactive indicators are real buttons with an
 * accessible name; purely visual ones are hidden from assistive technology because the card
 * already conveys the same information.
 */
export function createIndicator({
  doc,
  tour,
  step,
  spec,
  target,
  active,
  positioning,
  pageIndex,
}: IndicatorOptions): IndicatorView {
  const size = typeof spec.size === 'number' ? spec.size : SIZES[spec.size ?? 'md'];
  const action = spec.onClick ?? defaultClickAction(step, active);
  const interactive = action !== 'none';
  const cleanups: Array<() => void> = [];
  const content = step.config.content;
  const title = content && 'pages' in content && content.pages ? content.title : content?.title;
  const label = spec.label ?? tour.options.labels.indicator(step.index + 1, title);

  const inner = h(doc, 'span', { class: 'tv-indicator__inner' });
  if (spec.type === 'number') {
    inner.textContent = String(spec.value ?? step.index + 1);
  } else if (spec.type === 'icon') {
    const icon = renderIcon(doc, spec.icon, tour.options.icons, 'tv-icon');
    if (icon) {
      inner.appendChild(icon.element);
      cleanups.push(icon.cleanup);
    }
  } else if (spec.type === 'custom') {
    try {
      const cleanup = spec.render({ container: inner, tour, step, pageIndex });
      if (typeof cleanup === 'function') cleanups.push(cleanup);
    } catch (error) {
      warn(`custom indicator of step "${step.id}" threw: ${String(error)}`);
    }
  }

  const className = ['tv-indicator', spec.className].filter(Boolean).join(' ');
  const attrs = {
    'data-type': spec.type,
    'data-shape': spec.shape ?? 'circle',
    'data-animation': spec.animation ?? 'pulse',
    'data-active': active ? 'true' : 'false',
    'data-step-id': step.id,
  };
  const element = interactive
    ? h(
        doc,
        'button',
        {
          class: className,
          attrs: { ...attrs, type: 'button', 'aria-label': label },
          on: {
            click: () => {
              if (action === 'next') void tour.next();
              else void tour.goTo(step.id);
            },
          },
        },
        [inner],
      )
    : h(doc, 'span', { class: className, attrs: { ...attrs, 'aria-hidden': 'true' } }, [inner]);

  element.style.setProperty('--tv-indicator-size', `${size}px`);
  if (spec.color) element.style.setProperty('--tv-indicator-bg', spec.color);
  if (spec.border) element.style.setProperty('--tv-indicator-border', spec.border);
  if (spec.offset?.x) element.style.setProperty('--tv-indicator-x', `${spec.offset.x}px`);
  if (spec.offset?.y) element.style.setProperty('--tv-indicator-y', `${spec.offset.y}px`);

  const placement = spec.placement ?? 'top-end';
  const aligned = placement.includes('-');
  // Center the marker on the chosen edge or corner of the target.
  const stop = positioning.anchor(
    target,
    element,
    {
      placement,
      offset: -size / 2,
      alignmentOffset: aligned ? -size / 2 : 0,
      flip: false,
      shift: false,
    },
    (result) => {
      element.toggleAttribute('data-hidden', result.referenceHidden);
      element.setAttribute('data-ready', '');
    },
  );
  cleanups.push(stop);

  return {
    element,
    destroy() {
      for (const cleanup of cleanups.splice(0)) {
        try {
          cleanup();
        } catch (error) {
          warn(`indicator cleanup threw: ${String(error)}`);
        }
      }
      element.remove();
    },
  };
}
