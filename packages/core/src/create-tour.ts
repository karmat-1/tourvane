import { createDomRenderer, type DomRendererOptions } from './dom/renderer';
import { createHeadlessTour } from './engine/engine';
import type { Tour, TourConfig, TourRenderer } from './types';

export interface CreateTourOptions {
  /** A custom renderer, or options for the default DOM renderer. */
  renderer?: TourRenderer | DomRendererOptions;
}

function isRenderer(value: unknown): value is TourRenderer {
  return typeof (value as TourRenderer | undefined)?.attach === 'function';
}

/**
 * Creates a tour with the built in DOM renderer attached. Safe to call during server rendering:
 * nothing touches the DOM until `start()`. `destroy()` also detaches the renderer.
 */
export function createTour(config: TourConfig, options: CreateTourOptions = {}): Tour {
  const tour = createHeadlessTour(config);
  const renderer = isRenderer(options.renderer)
    ? options.renderer
    : createDomRenderer(options.renderer);
  const detach = renderer.attach(tour);
  tour.on('destroy', detach);
  return tour;
}
