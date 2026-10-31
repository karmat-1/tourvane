import {
  arrow as arrowMiddleware,
  autoUpdate,
  computePosition,
  flip,
  getOverflowAncestors,
  hide,
  offset,
  shift,
  size,
  type Middleware,
} from '@floating-ui/dom';
import type { Side } from '../types';
import type { AnchorOptions, PositioningAdapter, PositionResult, Rect } from './types';

/** Smallest height a card may be squeezed to before it is allowed to overlap its target. */
const MIN_READABLE_HEIGHT = 240;

const OPPOSITE: Record<Side, Side> = { top: 'bottom', right: 'left', bottom: 'top', left: 'right' };

/**
 * Floating UI backed positioning. Floating UI computes coordinates, collision handling and
 * update scheduling; Tourvane only decides what to anchor and how to style the result.
 */
export function createFloatingPositioning(): PositioningAdapter {
  return {
    anchor(reference, floating, options, onPosition) {
      const padding = options.padding ?? 8;
      const middleware: Middleware[] = [
        offset({ mainAxis: options.offset, alignmentAxis: options.alignmentOffset ?? null }),
      ];
      if (options.flip !== false) {
        middleware.push(flip({ padding, fallbackAxisSideDirection: 'start', crossAxis: false }));
      }
      if (options.fitViewport) {
        middleware.push(
          size({
            padding,
            apply({ availableWidth, availableHeight, elements }) {
              // Never squeeze the card below a readable height. When no side has room (a huge
              // target on a phone) the cross axis shift below lets it overlap the target instead.
              const viewport = document.documentElement.clientHeight || window.innerHeight;
              const floor = Math.min(MIN_READABLE_HEIGHT, viewport - padding * 2);
              const style = elements.floating.style;
              style.setProperty('--tv-available-width', `${Math.max(0, availableWidth)}px`);
              style.setProperty('--tv-available-height', `${Math.max(floor, availableHeight)}px`);
            },
          }),
        );
      }
      if (options.shift !== false) {
        middleware.push(shift({ padding, crossAxis: options.fitViewport === true }));
      }
      if (options.arrow) middleware.push(arrowMiddleware({ element: options.arrow, padding: 12 }));
      middleware.push(hide({ strategy: 'referenceHidden' }));

      let active = true;
      const update = async (): Promise<void> => {
        const result = await computePosition(reference, floating, {
          strategy: 'fixed',
          placement: options.placement,
          middleware,
        });
        if (!active) return;
        floating.style.left = `${result.x}px`;
        floating.style.top = `${result.y}px`;
        floating.dataset.placement = result.placement;

        const arrowEl = options.arrow;
        const arrowData = result.middlewareData.arrow;
        if (arrowEl && arrowData) {
          const side = result.placement.split('-')[0] as Side;
          Object.assign(arrowEl.style, {
            left: arrowData.x != null ? `${arrowData.x}px` : '',
            top: arrowData.y != null ? `${arrowData.y}px` : '',
            right: '',
            bottom: '',
            [OPPOSITE[side]]: `${-arrowEl.offsetWidth / 2}px`,
          });
          arrowEl.dataset.side = side;
        }
        const referenceHidden = result.middlewareData.hide?.referenceHidden === true;
        onPosition?.({ x: result.x, y: result.y, placement: result.placement, referenceHidden });
      };

      const stop = autoUpdate(reference, floating, () => void update().catch(() => {}));
      return () => {
        active = false;
        stop();
      };
    },

    observe(reference, floating, onChange) {
      return autoUpdate(reference, floating, onChange);
    },

    getVisibleRect(element) {
      let visible: Rect | null = toRect(element.getBoundingClientRect());
      // Floating UI's public ancestor walk finds every scroll container plus the window.
      for (const ancestor of getOverflowAncestors(element)) {
        if (!visible) return null;
        visible = intersect(visible, clipBoxOf(ancestor));
      }
      return visible;
    },
  };
}

function toRect(r: DOMRect): Rect {
  return { x: r.left, y: r.top, width: r.width, height: r.height };
}

/** The area an overflow ancestor shows its content in: its padding box, or the viewport. */
function clipBoxOf(ancestor: Element | Window | VisualViewport): Rect {
  if (ancestor instanceof Element) {
    const r = ancestor.getBoundingClientRect();
    return {
      x: r.left + ancestor.clientLeft,
      y: r.top + ancestor.clientTop,
      width: ancestor.clientWidth || r.width,
      height: ancestor.clientHeight || r.height,
    };
  }
  const root = document.documentElement;
  return {
    x: 0,
    y: 0,
    width: root.clientWidth || window.innerWidth,
    height: root.clientHeight || window.innerHeight,
  };
}

function intersect(a: Rect, b: Rect): Rect | null {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const right = Math.min(a.x + a.width, b.x + b.width);
  const bottom = Math.min(a.y + a.height, b.y + b.height);
  if (right <= x || bottom <= y) return null;
  return { x, y, width: right - x, height: bottom - y };
}

export type { PositionResult, AnchorOptions };
