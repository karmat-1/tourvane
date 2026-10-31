/**
 * Public type contract for Tourvane.
 *
 * Everything here is framework neutral: no React elements or Vue VNodes ever appear in
 * these types. Framework adapters translate their native content into the
 * `ContentRenderer` mount contract (a function that receives a DOM container).
 */

import type { TourvaneError } from './errors';

/* ------------------------------------------------------------------------------------------------
 * Placement
 * ---------------------------------------------------------------------------------------------- */

export type Side = 'top' | 'right' | 'bottom' | 'left';
export type Alignment = 'start' | 'end';
export type Placement = Side | `${Side}-${Alignment}`;

/* ------------------------------------------------------------------------------------------------
 * Targets
 * ---------------------------------------------------------------------------------------------- */

/** Returns the element to highlight, or nothing if it is not available yet. */
export type TargetResolver = () => Element | null | undefined;

/** A named anchor registered with `registerAnchor()`, `useTourAnchor()` or `v-tour`. */
export interface AnchorTarget {
  anchor: string;
}

/**
 * What a step points at. A CSS selector, an element, a resolver function or a named anchor.
 * Omit the target entirely for a centered step (welcome or summary cards).
 */
export type StepTarget = string | Element | TargetResolver | AnchorTarget;

export type MissingTargetAction =
  /** Move on in the current direction of travel (default). */
  | 'skip'
  /** Show the step as a centered card without a spotlight. */
  | 'center'
  /** Stay where the tour is and emit a recoverable `error` event. */
  | 'error'
  /** Stop the tour. */
  | 'stop';

export interface MissingTargetPolicy {
  /** How long to wait for the target to appear and become visible, in ms. Default 3000. */
  timeout?: number;
  /** What to do once the timeout elapses. Default `'skip'`. */
  action?: MissingTargetAction;
}

/* ------------------------------------------------------------------------------------------------
 * Icons
 * ---------------------------------------------------------------------------------------------- */

/** A single SVG child: `[tagName, attributes]`. This matches Lucide's `IconNode` entries. */
export type IconNode = readonly [
  tag: string,
  attrs: Readonly<Record<string, string | number | undefined>>,
];

/** An icon described as SVG nodes. Rendered safely with `createElementNS`, never as HTML. */
export interface SvgIconDefinition {
  nodes: readonly IconNode[];
  viewBox?: string;
  /** `'stroke'` (default) draws outlines with `currentColor`; `'fill'` fills shapes instead. */
  style?: 'stroke' | 'fill';
  strokeWidth?: number;
}

/** An icon supplied as SVG markup. It is parsed and sanitized; scripts and handlers are removed. */
export interface MarkupIconDefinition {
  svg: string;
}

/** An icon rendered by your own code into the provided container. Return a cleanup if needed. */
export interface MountIconDefinition {
  mount: (container: HTMLElement) => void | (() => void);
}

export type IconDefinition = SvgIconDefinition | MarkupIconDefinition | MountIconDefinition;

/**
 * Where an icon is used. A registered icon name, a `{ name }` reference, or an inline
 * definition. Add `label` when the icon conveys meaning; unlabeled icons are decorative.
 */
export type IconSpec =
  | string
  | { name: string; label?: string }
  | (SvgIconDefinition & { label?: string })
  | (MarkupIconDefinition & { label?: string })
  | (MountIconDefinition & { label?: string });

export type IconRegistry = Readonly<Record<string, IconDefinition>>;

/* ------------------------------------------------------------------------------------------------
 * Content
 * ---------------------------------------------------------------------------------------------- */

export interface RenderContext {
  /** The element to render into. It is owned by Tourvane and removed after cleanup runs. */
  container: HTMLElement;
  tour: Tour;
  step: StepInfo;
  /** Index of the current card page (0 for single content cards). */
  pageIndex: number;
}

/** Mounts custom content into `ctx.container`. Return a cleanup function to release resources. */
export type ContentRenderer = (ctx: RenderContext) => void | (() => void);

export type MediaSpec =
  | { type: 'image'; src: string; alt: string; width?: number; height?: number }
  | {
      type: 'video';
      src: string;
      /** Accessible label for the video. */
      label: string;
      poster?: string;
      autoplay?: boolean;
      loop?: boolean;
    };

export type BuiltinAction =
  'next' | 'previous' | 'complete' | 'skip' | 'close' | 'nextPage' | 'previousPage';

export interface ActionContext {
  tour: Tour;
  step: StepInfo;
  pageIndex: number;
}

interface ActionBase {
  id?: string;
  label: string;
  variant?: 'primary' | 'secondary' | 'ghost';
  icon?: IconSpec;
}

export type StepAction =
  | (ActionBase & { action: BuiltinAction; onClick?: never })
  | (ActionBase & { onClick: (ctx: ActionContext) => void | PromiseLike<unknown>; action?: never });

export interface ContentFields {
  title?: string;
  description?: string;
  icon?: IconSpec;
  media?: MediaSpec;
  /** Custom content mounted after the description. */
  render?: ContentRenderer;
  /** Extra buttons shown above the tour navigation. */
  actions?: readonly StepAction[];
}

/** One page of a multi content card. */
export interface ContentPage extends ContentFields {
  id?: string;
}

/** Pattern B: a single content guide card. */
export interface SingleContent extends ContentFields {
  /** Small label above the title, for example "New" or "Analytics". */
  category?: string;
  pages?: never;
}

/** Pattern C: a guide card with several pages and its own page navigation. */
export interface MultiContent {
  /** Card level title shown above every page. */
  title?: string;
  category?: string;
  icon?: IconSpec;
  pages: readonly ContentPage[];
}

export type StepContent = SingleContent | MultiContent;

/* ------------------------------------------------------------------------------------------------
 * Indicators (Pattern A)
 * ---------------------------------------------------------------------------------------------- */

export type IndicatorSize = 'sm' | 'md' | 'lg' | number;

export type IndicatorClickAction = 'next' | 'activate' | 'none';

interface IndicatorBase {
  size?: IndicatorSize;
  shape?: 'circle' | 'rounded' | 'square';
  /** Background color (any CSS color). Defaults to the theme's primary color. */
  color?: string;
  /** Border shorthand, for example `'2px solid white'`. */
  border?: string;
  animation?: 'pulse' | 'ripple' | 'none';
  /** Which corner or edge of the target the indicator sits on. Default `'top-end'`. */
  placement?: Placement;
  /** Shift in pixels from the anchor point. */
  offset?: { x?: number; y?: number };
  /** Accessible name. Defaults to "Step N: <title>". */
  label?: string;
  /**
   * What clicking does. `'next'` advances the tour, `'activate'` jumps to this step.
   * Defaults to `'next'` for indicator only steps, `'activate'` for inactive indicators
   * shown with `indicators: 'all'`, and `'none'` otherwise.
   */
  onClick?: IndicatorClickAction;
  className?: string;
}

export type IndicatorSpec =
  | (IndicatorBase & { type: 'number'; value?: number | string })
  | (IndicatorBase & { type: 'icon'; icon: IconSpec })
  | (IndicatorBase & { type: 'dot' })
  | (IndicatorBase & { type: 'custom'; render: ContentRenderer });

/* ------------------------------------------------------------------------------------------------
 * Spotlight and overlay
 * ---------------------------------------------------------------------------------------------- */

export interface SpotlightOptions {
  /** Space around the target, in px. Default 8. */
  padding?: number;
  /** Corner radius of the cut out, in px. Default 10. */
  radius?: number;
}

export interface OverlayOptions {
  /** Backdrop opacity from 0 to 1. Default 0.55. */
  opacity?: number;
  /** Close the tour when the backdrop is clicked. Default false. */
  closeOnClick?: boolean;
  /**
   * Let pointer events pass through the backdrop to the page. Default false.
   * A click through overlay is never modal.
   */
  clickThrough?: boolean;
}

/* ------------------------------------------------------------------------------------------------
 * Steps and tours
 * ---------------------------------------------------------------------------------------------- */

export interface StepHookContext {
  tour: Tour;
  step: StepInfo;
  /** Aborted when the navigation is superseded, the tour stops, or it is destroyed. */
  signal: AbortSignal;
}

export interface TourStep {
  /** Unique within the tour. Used for persistence and `goTo()`. */
  id: string;
  target?: StepTarget;
  content?: StepContent;
  indicator?: IndicatorSpec;
  placement?: Placement;
  /** Distance between the card and the target, in px. */
  offset?: number;
  spotlight?: boolean | SpotlightOptions;
  /** Allow clicks on the highlighted target. Default false. */
  allowTargetInteraction?: boolean;
  scrollIntoView?: boolean | ScrollIntoViewOptions;
  missingTarget?: MissingTargetPolicy;
  /** Runs before the step is shown, for example to open a menu or change route. Awaited. */
  beforeEnter?: (ctx: StepHookContext) => void | PromiseLike<unknown>;
  /** Runs once the tour has committed to leaving the step. Awaited. */
  afterLeave?: (ctx: StepHookContext) => void | PromiseLike<unknown>;
  className?: string;
  /** Free form metadata for your own use. Never persisted. */
  data?: Readonly<Record<string, unknown>>;
}

export interface TourLabels {
  next: string;
  previous: string;
  done: string;
  skip: string;
  close: string;
  nextPage: string;
  previousPage: string;
  pages: string;
  dialog: string;
  stepProgress: (current: number, total: number) => string;
  pageProgress: (current: number, total: number) => string;
  indicator: (stepNumber: number, title: string | undefined) => string;
}

export interface StorageAdapter {
  getItem(key: string): string | null | Promise<string | null>;
  setItem(key: string, value: string): void | Promise<void>;
  removeItem(key: string): void | Promise<void>;
}

export interface PersistenceOptions {
  /** Defaults to a guarded `localStorage` adapter. */
  storage?: StorageAdapter;
  /** Defaults to `tourvane:<tour id>`. */
  key?: string;
}

export type ThemeName = 'light' | 'dark' | 'auto';

export interface TourOptions {
  /** Dim the page behind the card. Default true. */
  overlay?: boolean | OverlayOptions;
  /** Cut a hole in the overlay around the target and draw a focus ring. Default true. */
  spotlight?: boolean | SpotlightOptions;
  /**
   * Modal tours trap focus inside the card and mark it `aria-modal`. Defaults to true when
   * the overlay blocks the page, false otherwise.
   */
  modal?: boolean;
  allowTargetInteraction?: boolean;
  placement?: Placement;
  offset?: number;
  /** Show the tour level progress ("Step 2 of 4"). Default true. */
  showProgress?: boolean;
  showSkip?: boolean;
  showClose?: boolean;
  /** Show the previous button. Default true. */
  showPrevious?: boolean;
  closeOnEscape?: boolean;
  /** Arrow keys move between pages (multi content) or steps. Default true. */
  keyboard?: boolean;
  /** Move focus into the card on each step. Default true. */
  autoFocus?: boolean;
  /** Return focus to where it was before the tour started. Default true. */
  restoreFocus?: boolean;
  scrollIntoView?: boolean | ScrollIntoViewOptions;
  missingTarget?: MissingTargetPolicy;
  /** `'active'` shows only the current step's indicator; `'all'` shows every step's. */
  indicators?: 'active' | 'all';
  /** Show the arrow pointing at the target. Default true. */
  arrow?: boolean;
  theme?: ThemeName;
  className?: string;
  labels?: Partial<TourLabels>;
  icons?: IconRegistry;
  persistence?: PersistenceOptions;
}

export interface TourConfig extends TourOptions {
  id: string;
  steps: readonly TourStep[];
}

/* ------------------------------------------------------------------------------------------------
 * State
 * ---------------------------------------------------------------------------------------------- */

export type TourStatus = 'idle' | 'running' | 'paused' | 'completed' | 'dismissed' | 'destroyed';

export type EndReason = 'complete' | 'skip' | 'close' | 'stop' | 'error';

export type Direction = 'forward' | 'backward';

export interface TourState {
  readonly status: TourStatus;
  /** Index of the visible step, or -1 before the first step is shown. */
  readonly stepIndex: number;
  readonly stepId: string | null;
  readonly stepCount: number;
  /** Index of the visible page within the current step's card. */
  readonly pageIndex: number;
  /** Pages in the current step's card (1 for single content). */
  readonly pageCount: number;
  /** The resolved element for the current step; null for centered steps. */
  readonly target: Element | null;
  /** True while a navigation is resolving its target or running hooks. */
  readonly pending: boolean;
  readonly endReason: EndReason | null;
}

export interface StepInfo {
  readonly id: string;
  readonly index: number;
  readonly config: TourStep;
}

export interface PersistedProgress {
  version: 1;
  status: 'active' | 'completed' | 'dismissed';
  stepId: string | null;
  updatedAt: number;
}

/* ------------------------------------------------------------------------------------------------
 * Events
 * ---------------------------------------------------------------------------------------------- */

export type CloseSource = 'button' | 'escape' | 'backdrop' | 'api';

export interface TourEventMap {
  start: { tour: Tour };
  beforeStep: { from: StepInfo | null; to: StepInfo; direction: Direction };
  stepChange: { from: StepInfo | null; to: StepInfo; direction: Direction };
  afterStep: { step: StepInfo };
  pageChange: { step: StepInfo; from: number; to: number };
  complete: { tour: Tour };
  skip: { step: StepInfo | null };
  close: { step: StepInfo | null; source: CloseSource };
  stop: { reason: 'api' | 'error' };
  pause: { step: StepInfo | null };
  resume: { step: StepInfo | null };
  error: { error: TourvaneError };
  destroy: { tour: Tour };
}

export type TourEventName = keyof TourEventMap;
export type TourEventHandler<E extends TourEventName> = (payload: TourEventMap[E]) => void;

/* ------------------------------------------------------------------------------------------------
 * Tour instance
 * ---------------------------------------------------------------------------------------------- */

/** Identifies a step by id or zero based index. */
export type StepRef = string | number;

export interface StartOptions {
  /** Start at this step instead of the first (or the persisted one). */
  at?: StepRef;
  /** Continue from persisted progress when available. Default true when persistence is on. */
  resume?: boolean;
}

export interface Tour {
  readonly id: string;
  /** The normalized options in effect (defaults applied). */
  readonly options: ResolvedTourOptions;

  /** Shows the first step (or the persisted/requested one). Resolves false if it could not. */
  start(options?: StartOptions): Promise<boolean>;
  /** Hides the tour without marking it completed or dismissed. Progress is kept for resuming. */
  stop(): void;
  /** Advances one step; on the last step this completes the tour. */
  next(): Promise<boolean>;
  previous(): Promise<boolean>;
  goTo(step: StepRef): Promise<boolean>;
  /** Moves within the current card's pages. Never changes the tour step. */
  nextPage(): boolean;
  previousPage(): boolean;
  goToPage(index: number): boolean;
  /** Ends the tour as completed. */
  complete(): void;
  /** Ends the tour as dismissed because the user chose to skip it. */
  skip(): void;
  /** Ends the tour as dismissed because the user closed it. */
  close(source?: CloseSource): void;
  /** Hides the UI but keeps the current step; `resume()` shows it again. */
  pause(): void;
  resume(): Promise<boolean>;
  /** Releases every resource. Safe to call more than once. */
  destroy(): void;

  getState(): TourState;
  getCurrentStep(): StepInfo | null;
  getStep(ref: StepRef): StepInfo | null;
  getSteps(): readonly StepInfo[];
  /** Replaces the steps. A running tour stays on the same step id when it still exists. */
  setSteps(steps: readonly TourStep[]): void;

  /** Notifies on every state change. Returns an unsubscribe function. */
  subscribe(listener: (state: TourState) => void): () => void;
  on<E extends TourEventName>(event: E, handler: TourEventHandler<E>): () => void;
  off<E extends TourEventName>(event: E, handler: TourEventHandler<E>): void;

  loadProgress(): Promise<PersistedProgress | null>;
  clearProgress(): Promise<void>;
}

export interface ResolvedTourOptions {
  overlay: Required<OverlayOptions> | false;
  spotlight: Required<SpotlightOptions> | false;
  modal: boolean;
  allowTargetInteraction: boolean;
  placement: Placement;
  offset: number;
  showProgress: boolean;
  showSkip: boolean;
  showClose: boolean;
  showPrevious: boolean;
  closeOnEscape: boolean;
  keyboard: boolean;
  autoFocus: boolean;
  restoreFocus: boolean;
  scrollIntoView: false | ScrollIntoViewOptions;
  missingTarget: Required<MissingTargetPolicy>;
  indicators: 'active' | 'all';
  arrow: boolean;
  theme: ThemeName;
  className: string | undefined;
  labels: TourLabels;
  icons: IconRegistry;
  persistence: { storage: StorageAdapter; key: string } | null;
}

/* ------------------------------------------------------------------------------------------------
 * Rendering boundary
 * ---------------------------------------------------------------------------------------------- */

/** Anything that draws a tour. Attach returns a detach function that removes all its UI. */
export interface TourRenderer {
  attach(tour: Tour): () => void;
}
