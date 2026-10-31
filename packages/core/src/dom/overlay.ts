import type { PositioningAdapter, Rect } from '../positioning/types';
import type { OverlayOptions, SpotlightOptions } from '../types';
import { h } from './h';

const SVG_NS = 'http://www.w3.org/2000/svg';
/** Covers any viewport; the SVG clips it, so no resize bookkeeping is needed. */
const FULL = 'M-10 -10H100000V100000H-10Z';

export interface SpotlightConfig {
  target: Element | null;
  spotlight: Required<SpotlightOptions> | false;
  /** Whether clicks may reach the highlighted target. */
  allowTargetInteraction: boolean;
}

export interface OverlayView {
  /** Backdrop SVG (absent when the overlay is off) and the spotlight ring. */
  nodes: Element[];
  update(config: SpotlightConfig): void;
  destroy(): void;
}

function roundedRect({ x, y, width: w, height: hgt }: Rect, radius: number): string {
  const r = Math.max(0, Math.min(radius, w / 2, hgt / 2));
  return (
    `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}` +
    `V${y + hgt - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + hgt}` +
    `H${x + r}A${r} ${r} 0 0 1 ${x} ${y + hgt - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`
  );
}

/**
 * The backdrop is one SVG path with an even-odd hole over the target. Pointer events hit the
 * dimmed area only, so the hole lets clicks through to the target unless the ring above it is
 * set to intercept them. Geometry follows the target through scrolling and layout changes via
 * the positioning adapter's observer.
 */
export function createOverlay(
  doc: Document,
  positioning: PositioningAdapter,
  overlay: Required<OverlayOptions> | false,
  onBackdropClick: () => void,
): OverlayView {
  let svg: SVGSVGElement | null = null;
  let path: SVGPathElement | null = null;
  if (overlay) {
    svg = doc.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'tv-overlay');
    svg.setAttribute('aria-hidden', 'true');
    svg.toggleAttribute('data-click-through', overlay.clickThrough);
    svg.style.setProperty('--tv-overlay-opacity', String(overlay.opacity));
    path = doc.createElementNS(SVG_NS, 'path');
    path.setAttribute('class', 'tv-overlay__backdrop');
    path.setAttribute('fill-rule', 'evenodd');
    path.setAttribute('d', FULL);
    path.addEventListener('click', onBackdropClick);
    svg.appendChild(path);
  }
  const ring = h(doc, 'div', {
    class: 'tv-spotlight',
    attrs: { 'aria-hidden': 'true', hidden: true },
  });

  let stopObserving: (() => void) | null = null;
  let animationTimer: ReturnType<typeof setTimeout> | undefined;
  let config: SpotlightConfig = { target: null, spotlight: false, allowTargetInteraction: false };

  const draw = (): void => {
    const { target, spotlight } = config;
    const visible = target && spotlight ? positioning.getVisibleRect(target) : null;
    if (!visible || !spotlight) {
      path?.setAttribute('d', FULL);
      ring.hidden = true;
      return;
    }
    const pad = spotlight.padding;
    const rect = {
      x: visible.x - pad,
      y: visible.y - pad,
      width: visible.width + pad * 2,
      height: visible.height + pad * 2,
    };
    path?.setAttribute('d', `${FULL}${roundedRect(rect, spotlight.radius)}`);
    ring.hidden = false;
    Object.assign(ring.style, {
      left: `${rect.x}px`,
      top: `${rect.y}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`,
      borderRadius: `${spotlight.radius}px`,
    });
  };

  return {
    nodes: svg ? [svg, ring] : [ring],
    update(next) {
      const targetChanged = next.target !== config.target;
      config = next;
      // Only intercept target clicks when the backdrop itself blocks the page.
      const blocks = overlay !== false && !overlay.clickThrough && !next.allowTargetInteraction;
      ring.toggleAttribute('data-blocking', blocks);
      if (targetChanged) {
        stopObserving?.();
        stopObserving = null;
        // Animate the hole between steps, but follow scrolling without lag.
        svg?.setAttribute('data-animating', '');
        ring.setAttribute('data-animating', '');
        clearTimeout(animationTimer);
        animationTimer = setTimeout(() => {
          svg?.removeAttribute('data-animating');
          ring.removeAttribute('data-animating');
        }, 320);
        if (next.target && next.spotlight) {
          stopObserving = positioning.observe(next.target, ring, draw);
        }
      }
      draw();
    },
    destroy() {
      stopObserving?.();
      stopObserving = null;
      clearTimeout(animationTimer);
      path?.removeEventListener('click', onBackdropClick);
      svg?.remove();
      ring.remove();
    },
  };
}
