import { localStorageAdapter } from '../persistence/storage';
import type {
  MissingTargetPolicy,
  OverlayOptions,
  ResolvedTourOptions,
  SpotlightOptions,
  TourConfig,
  TourLabels,
  TourStep,
} from '../types';

export const DEFAULT_LABELS: TourLabels = {
  next: 'Next',
  previous: 'Back',
  done: 'Done',
  skip: 'Skip tour',
  close: 'Close tour',
  nextPage: 'Next page',
  previousPage: 'Previous page',
  pages: 'Pages',
  dialog: 'Product tour',
  stepProgress: (current, total) => `Step ${current} of ${total}`,
  pageProgress: (current, total) => `Page ${current} of ${total}`,
  indicator: (n, title) => (title ? `Step ${n}: ${title}` : `Step ${n}`),
};

const DEFAULT_OVERLAY: Required<OverlayOptions> = {
  opacity: 0.55,
  closeOnClick: false,
  clickThrough: false,
};

const DEFAULT_SPOTLIGHT: Required<SpotlightOptions> = { padding: 8, radius: 10 };

const DEFAULT_MISSING_TARGET: Required<MissingTargetPolicy> = { timeout: 3000, action: 'skip' };

const DEFAULT_SCROLL: ScrollIntoViewOptions = { block: 'center', inline: 'nearest' };

export function resolveSpotlight(
  value: boolean | SpotlightOptions | undefined,
  fallback: Required<SpotlightOptions> | false,
): Required<SpotlightOptions> | false {
  if (value === undefined) return fallback;
  if (value === false) return false;
  if (value === true) return fallback || DEFAULT_SPOTLIGHT;
  return { ...(fallback || DEFAULT_SPOTLIGHT), ...value };
}

export function resolveScroll(
  value: boolean | ScrollIntoViewOptions | undefined,
  fallback: false | ScrollIntoViewOptions,
): false | ScrollIntoViewOptions {
  if (value === undefined) return fallback;
  if (value === false) return false;
  if (value === true) return fallback || DEFAULT_SCROLL;
  return { ...DEFAULT_SCROLL, ...value };
}

export function resolveOptions(config: TourConfig): ResolvedTourOptions {
  const overlay: Required<OverlayOptions> | false =
    config.overlay === false
      ? false
      : config.overlay === true || config.overlay === undefined
        ? DEFAULT_OVERLAY
        : { ...DEFAULT_OVERLAY, ...config.overlay };

  // A blocking overlay implies a modal interaction; click through overlays never are.
  const blocksPage = overlay !== false && !overlay.clickThrough;

  return {
    overlay,
    spotlight: resolveSpotlight(config.spotlight, DEFAULT_SPOTLIGHT),
    modal: config.modal ?? blocksPage,
    allowTargetInteraction: config.allowTargetInteraction ?? false,
    placement: config.placement ?? 'bottom',
    offset: config.offset ?? 12,
    showProgress: config.showProgress ?? true,
    showSkip: config.showSkip ?? true,
    showClose: config.showClose ?? true,
    showPrevious: config.showPrevious ?? true,
    closeOnEscape: config.closeOnEscape ?? true,
    keyboard: config.keyboard ?? true,
    autoFocus: config.autoFocus ?? true,
    restoreFocus: config.restoreFocus ?? true,
    scrollIntoView: resolveScroll(config.scrollIntoView, DEFAULT_SCROLL),
    missingTarget: { ...DEFAULT_MISSING_TARGET, ...config.missingTarget },
    indicators: config.indicators ?? 'active',
    arrow: config.arrow ?? true,
    theme: config.theme ?? 'light',
    className: config.className,
    labels: { ...DEFAULT_LABELS, ...config.labels },
    icons: config.icons ?? {},
    persistence: config.persistence
      ? {
          storage: config.persistence.storage ?? localStorageAdapter(),
          key: config.persistence.key ?? `tourvane:${config.id}`,
        }
      : null,
  };
}

/** Per step settings with tour level fallbacks applied. Used by the engine and renderers. */
export interface ResolvedStepSettings {
  placement: ResolvedTourOptions['placement'];
  offset: number;
  spotlight: Required<SpotlightOptions> | false;
  allowTargetInteraction: boolean;
  scrollIntoView: false | ScrollIntoViewOptions;
  missingTarget: Required<MissingTargetPolicy>;
}

export function resolveStepSettings(
  step: TourStep,
  options: ResolvedTourOptions,
): ResolvedStepSettings {
  return {
    placement: step.placement ?? options.placement,
    offset: step.offset ?? options.offset,
    spotlight: resolveSpotlight(step.spotlight, options.spotlight),
    allowTargetInteraction: step.allowTargetInteraction ?? options.allowTargetInteraction,
    scrollIntoView: resolveScroll(step.scrollIntoView, options.scrollIntoView),
    missingTarget: { ...options.missingTarget, ...step.missingTarget },
  };
}

/** Number of card pages for a step: the page count for multi content, otherwise 1. */
export function pageCountOf(step: TourStep): number {
  const content = step.content;
  return content && 'pages' in content && content.pages ? content.pages.length : 1;
}
