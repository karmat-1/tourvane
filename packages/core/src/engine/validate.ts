import { TourvaneError } from '../errors';
import type {
  IconSpec,
  IndicatorSpec,
  MediaSpec,
  StepAction,
  TourConfig,
  TourStep,
} from '../types';

const SIDES = ['top', 'right', 'bottom', 'left'];
const PLACEMENTS = new Set(SIDES.flatMap((s) => [s, `${s}-start`, `${s}-end`]));
const MISSING_ACTIONS = new Set(['skip', 'center', 'error', 'stop']);
const BUILTIN_ACTIONS = new Set([
  'next',
  'previous',
  'complete',
  'skip',
  'close',
  'nextPage',
  'previousPage',
]);
const INDICATOR_TYPES = new Set(['number', 'icon', 'dot', 'custom']);

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** Only these URL schemes are allowed for media. Blocks `javascript:` and friends. */
export function isSafeMediaUrl(url: string, kind: 'image' | 'video'): boolean {
  const trimmed = url.trim();
  if (trimmed === '') return false;
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(trimmed)?.[1]?.toLowerCase();
  if (!scheme) return true; // relative URL
  if (scheme === 'http' || scheme === 'https' || scheme === 'blob') return true;
  if (scheme === 'data') return new RegExp(`^data:${kind}/`, 'i').test(trimmed);
  return false;
}

function checkIcon(icon: unknown, path: string, issues: string[]): void {
  if (icon === undefined) return;
  if (typeof icon === 'string') {
    if (!icon) issues.push(`${path} must not be an empty string`);
    return;
  }
  if (!isObject(icon)) {
    issues.push(`${path} must be an icon name or an icon definition`);
    return;
  }
  const spec = icon as Exclude<IconSpec, string>;
  const kinds = ['name', 'nodes', 'svg', 'mount'].filter((k) => k in spec);
  if (kinds.length !== 1) {
    issues.push(`${path} must define exactly one of name, nodes, svg or mount`);
  }
}

function checkActions(actions: unknown, path: string, issues: string[]): void {
  if (actions === undefined) return;
  if (!Array.isArray(actions)) {
    issues.push(`${path} must be an array`);
    return;
  }
  actions.forEach((raw: unknown, i) => {
    const p = `${path}[${i}]`;
    if (!isObject(raw)) return void issues.push(`${p} must be an object`);
    const action = raw as unknown as StepAction;
    if (typeof action.label !== 'string' || !action.label)
      issues.push(`${p}.label must be a non empty string`);
    const hasBuiltin = action.action !== undefined;
    const hasHandler = action.onClick !== undefined;
    if (hasBuiltin === hasHandler) issues.push(`${p} needs exactly one of action or onClick`);
    if (hasBuiltin && !BUILTIN_ACTIONS.has(action.action as string))
      issues.push(`${p}.action "${String(action.action)}" is not a built in action`);
    if (hasHandler && typeof action.onClick !== 'function')
      issues.push(`${p}.onClick must be a function`);
    checkIcon(action.icon, `${p}.icon`, issues);
  });
}

function checkMedia(media: unknown, path: string, issues: string[]): void {
  if (media === undefined) return;
  if (!isObject(media)) return void issues.push(`${path} must be an object`);
  const m = media as unknown as MediaSpec;
  if (m.type !== 'image' && m.type !== 'video')
    return void issues.push(`${path}.type must be "image" or "video"`);
  if (typeof m.src !== 'string' || !isSafeMediaUrl(m.src, m.type))
    issues.push(`${path}.src must be an http(s), relative, blob or data:${m.type} URL`);
  if (m.type === 'image' && typeof m.alt !== 'string')
    issues.push(`${path}.alt is required for images (use "" for decorative images)`);
  if (m.type === 'video' && (typeof m.label !== 'string' || !m.label))
    issues.push(`${path}.label is required for videos`);
}

function checkContentFields(fields: Record<string, unknown>, path: string, issues: string[]) {
  for (const key of ['title', 'description', 'category'] as const) {
    if (fields[key] !== undefined && typeof fields[key] !== 'string')
      issues.push(`${path}.${key} must be a string`);
  }
  if (fields.render !== undefined && typeof fields.render !== 'function')
    issues.push(`${path}.render must be a function`);
  checkIcon(fields.icon, `${path}.icon`, issues);
  checkMedia(fields.media, `${path}.media`, issues);
  checkActions(fields.actions, `${path}.actions`, issues);
}

function checkIndicator(indicator: unknown, path: string, issues: string[]): void {
  if (indicator === undefined) return;
  if (!isObject(indicator)) return void issues.push(`${path} must be an object`);
  const ind = indicator as unknown as IndicatorSpec;
  if (!INDICATOR_TYPES.has(ind.type))
    return void issues.push(`${path}.type must be one of number, icon, dot, custom`);
  if (ind.type === 'icon') {
    if (ind.icon === undefined) issues.push(`${path}.icon is required for icon indicators`);
    checkIcon(ind.icon, `${path}.icon`, issues);
  }
  if (ind.type === 'custom' && typeof ind.render !== 'function')
    issues.push(`${path}.render must be a function for custom indicators`);
  if (ind.placement !== undefined && !PLACEMENTS.has(ind.placement))
    issues.push(`${path}.placement "${ind.placement}" is not a valid placement`);
  if (typeof ind.size === 'number' && (!Number.isFinite(ind.size) || ind.size < 4 || ind.size > 96))
    issues.push(`${path}.size must be between 4 and 96`);
}

function checkTarget(target: unknown, path: string, issues: string[]): void {
  if (target === undefined) return;
  if (typeof target === 'string') {
    if (!target.trim()) issues.push(`${path} must not be an empty selector`);
    return;
  }
  if (typeof target === 'function') return;
  if (isObject(target) && typeof target.anchor === 'string') {
    if (!target.anchor) issues.push(`${path}.anchor must not be empty`);
    return;
  }
  // Element instances are only checkable in a browser; anything else object like is accepted
  // when it quacks like an element so cross realm elements (iframes) still work.
  if (
    isObject(target) &&
    typeof (target as { getBoundingClientRect?: unknown }).getBoundingClientRect === 'function'
  )
    return;
  issues.push(`${path} must be a selector, element, resolver function or { anchor }`);
}

export function validateSteps(steps: unknown, issues: string[]): void {
  if (!Array.isArray(steps) || steps.length === 0) {
    issues.push('steps must be a non empty array');
    return;
  }
  const seen = new Set<string>();
  steps.forEach((raw: unknown, i) => {
    const path = `steps[${i}]`;
    if (!isObject(raw)) return void issues.push(`${path} must be an object`);
    const step = raw as unknown as TourStep;
    if (typeof step.id !== 'string' || !step.id) {
      issues.push(`${path}.id must be a non empty string`);
    } else if (seen.has(step.id)) {
      issues.push(`${path}.id "${step.id}" is used by more than one step`);
    } else {
      seen.add(step.id);
    }
    checkTarget(step.target, `${path}.target`, issues);
    if (step.content === undefined && step.indicator === undefined)
      issues.push(`${path} needs content, an indicator, or both`);
    if (step.content !== undefined) {
      if (!isObject(step.content)) {
        issues.push(`${path}.content must be an object`);
      } else if ('pages' in step.content && step.content.pages !== undefined) {
        const pages: unknown = step.content.pages;
        if (!Array.isArray(pages) || pages.length === 0) {
          issues.push(`${path}.content.pages must be a non empty array`);
        } else {
          pages.forEach((page: unknown, p) => {
            if (!isObject(page)) issues.push(`${path}.content.pages[${p}] must be an object`);
            else checkContentFields(page, `${path}.content.pages[${p}]`, issues);
          });
        }
        const c = step.content as unknown as Record<string, unknown>;
        for (const key of ['title', 'category'] as const) {
          if (c[key] !== undefined && typeof c[key] !== 'string')
            issues.push(`${path}.content.${key} must be a string`);
        }
        checkIcon(c.icon, `${path}.content.icon`, issues);
      } else {
        checkContentFields(step.content as Record<string, unknown>, `${path}.content`, issues);
      }
    }
    if (step.content === undefined && step.indicator !== undefined && step.target === undefined)
      issues.push(`${path} is indicator only and needs a target`);
    checkIndicator(step.indicator, `${path}.indicator`, issues);
    if (step.placement !== undefined && !PLACEMENTS.has(step.placement))
      issues.push(`${path}.placement "${step.placement}" is not a valid placement`);
    if (step.missingTarget?.action !== undefined && !MISSING_ACTIONS.has(step.missingTarget.action))
      issues.push(`${path}.missingTarget.action must be one of skip, center, error, stop`);
    for (const hook of ['beforeEnter', 'afterLeave'] as const) {
      if (step[hook] !== undefined && typeof step[hook] !== 'function')
        issues.push(`${path}.${hook} must be a function`);
    }
  });
}

/** Throws a single `INVALID_CONFIG` error that lists every problem found. */
export function validateConfig(config: TourConfig): void {
  const issues: string[] = [];
  if (!isObject(config)) {
    throw new TourvaneError('INVALID_CONFIG', 'createTour() expects a configuration object', {
      recoverable: false,
    });
  }
  if (typeof config.id !== 'string' || !config.id) issues.push('id must be a non empty string');
  validateSteps(config.steps, issues);
  if (config.placement !== undefined && !PLACEMENTS.has(config.placement))
    issues.push(`placement "${config.placement}" is not a valid placement`);
  if (
    config.missingTarget?.action !== undefined &&
    !MISSING_ACTIONS.has(config.missingTarget.action)
  )
    issues.push('missingTarget.action must be one of skip, center, error, stop');
  if (
    config.missingTarget?.timeout !== undefined &&
    (!Number.isFinite(config.missingTarget.timeout) || config.missingTarget.timeout < 0)
  )
    issues.push('missingTarget.timeout must be a finite number >= 0');
  if (isObject(config.overlay) && config.overlay.opacity !== undefined) {
    const o = config.overlay.opacity;
    if (typeof o !== 'number' || o < 0 || o > 1)
      issues.push('overlay.opacity must be between 0 and 1');
  }
  if (config.theme !== undefined && !['light', 'dark', 'auto'].includes(config.theme))
    issues.push('theme must be "light", "dark" or "auto"');
  if (
    config.indicators !== undefined &&
    config.indicators !== 'active' &&
    config.indicators !== 'all'
  )
    issues.push('indicators must be "active" or "all"');

  if (issues.length > 0) {
    throw new TourvaneError(
      'INVALID_CONFIG',
      `Invalid tour configuration${typeof config.id === 'string' && config.id ? ` "${config.id}"` : ''}:\n  - ${issues.join('\n  - ')}`,
      { recoverable: false },
    );
  }
}

export { PLACEMENTS };
