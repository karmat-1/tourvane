import type { Placement } from '../types';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface AnchorOptions {
  placement: Placement;
  /** Distance from the reference along the main axis. */
  offset: number;
  /** Shift along the alignment axis (aligned placements only; inverted for `-end`). */
  alignmentOffset?: number;
  /** Arrow element to position, if any. */
  arrow?: HTMLElement | null;
  /** Minimum distance from the viewport edges. Default 8. */
  padding?: number;
  /** Try other sides when the preferred one does not fit. Default true. */
  flip?: boolean;
  /** Slide along the side to stay in view. Default true. */
  shift?: boolean;
  /** Cap the floating element's max width and height to the available space. Default false. */
  fitViewport?: boolean;
}

export interface PositionResult {
  x: number;
  y: number;
  placement: Placement;
  /** True when the reference is scrolled out of view or fully clipped. */
  referenceHidden: boolean;
}

/**
 * The boundary between Tourvane and whatever computes geometry. The default implementation
 * uses Floating UI; supply your own to `createDomRenderer({ positioning })` to replace it.
 */
export interface PositioningAdapter {
  /**
   * Places `floating` next to `reference` (writing `left`/`top` styles and positioning
   * `arrow`), and keeps it there through scrolling, resizing and layout changes until the
   * returned cleanup runs.
   */
  anchor(
    reference: Element,
    floating: HTMLElement,
    options: AnchorOptions,
    onPosition?: (result: PositionResult) => void,
  ): () => void;
  /** Calls `onChange` whenever the reference may have moved or resized. Returns a cleanup. */
  observe(reference: Element, floating: HTMLElement, onChange: () => void): () => void;
  /**
   * The part of `element` that is actually visible after clipping by scroll containers and
   * the viewport, in viewport coordinates. Null when nothing is visible.
   */
  getVisibleRect(element: Element): Rect | null;
}
