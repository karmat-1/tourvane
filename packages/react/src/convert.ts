import type {
  ContentRenderer,
  IconDefinition,
  IconRegistry,
  IconSpec,
  IndicatorSpec,
  StepContent,
  TourConfig,
  TourStep,
} from '@tourvane/core';
import {
  createElement,
  isValidElement,
  type ComponentType,
  type ReactElement,
  type ReactNode,
} from 'react';
import type { PortalStore } from './portals';
import type {
  ReactContent,
  ReactContentPage,
  ReactIcon,
  ReactIconRegistry,
  ReactIndicatorSpec,
  ReactStepContent,
  ReactTourConfig,
  ReactTourStep,
} from './types';

let warnedNoHost = false;

function portal(store: PortalStore, container: HTMLElement, render: () => ReactNode): () => void {
  if (store.hosts === 0 && !warnedNoHost) {
    warnedNoHost = true;
    console.warn(
      '[tourvane] React content needs the tour to be rendered inside <TourProvider tour={tour}>.',
    );
  }
  return store.add(container, render);
}

function contentRenderer(store: PortalStore, content: ReactContent): ContentRenderer {
  return ({ container, ...ctx }) =>
    portal(store, container, () => (typeof content === 'function' ? content(ctx) : content));
}

function toIcon(store: PortalStore, icon: ReactIcon | undefined): IconSpec | undefined {
  if (icon === undefined || !isValidElement(icon)) return icon as IconSpec | undefined;
  const element = icon as ReactElement<{ 'aria-label'?: string }>;
  return {
    label: element.props['aria-label'],
    mount: (container) => portal(store, container, () => element),
  };
}

function isComponent(value: unknown): value is ComponentType<{ 'aria-hidden'?: boolean }> {
  // Function components, class components, and memo/forwardRef objects.
  return (
    typeof value === 'function' ||
    (typeof value === 'object' && value !== null && '$$typeof' in value)
  );
}

function toIcons(
  store: PortalStore,
  icons: ReactIconRegistry | undefined,
): IconRegistry | undefined {
  if (!icons) return undefined;
  const result: Record<string, IconDefinition> = {};
  for (const [name, value] of Object.entries(icons)) {
    result[name] = isComponent(value)
      ? {
          mount: (container) =>
            portal(store, container, () => createElement(value, { 'aria-hidden': true })),
        }
      : value;
  }
  return result;
}

function toFields<T extends { icon?: ReactIcon; body?: ReactContent; render?: ContentRenderer }>(
  store: PortalStore,
  fields: T,
) {
  const { body, icon, ...rest } = fields;
  if (body !== undefined && rest.render) {
    console.warn('[tourvane] content has both `body` and `render`; `body` is used.');
  }
  return {
    ...rest,
    icon: toIcon(store, icon),
    render: body !== undefined ? contentRenderer(store, body) : rest.render,
  };
}

function toContent(
  store: PortalStore,
  content: ReactStepContent | undefined,
): StepContent | undefined {
  if (!content) return undefined;
  if ('pages' in content && content.pages) {
    return {
      ...content,
      icon: toIcon(store, content.icon),
      pages: content.pages.map((page: ReactContentPage) => toFields(store, page)),
    };
  }
  return toFields(store, content as Exclude<ReactStepContent, { pages: unknown }>) as StepContent;
}

function toIndicator(
  store: PortalStore,
  indicator: ReactIndicatorSpec | undefined,
): IndicatorSpec | undefined {
  if (!indicator) return undefined;
  if (indicator.type === 'icon')
    return { ...indicator, icon: toIcon(store, indicator.icon) as IconSpec };
  if (indicator.type === 'custom' && 'content' in indicator) {
    const { content, ...rest } = indicator;
    return { ...rest, type: 'custom', render: contentRenderer(store, content) };
  }
  return indicator as IndicatorSpec;
}

export function toCoreSteps(store: PortalStore, steps: readonly ReactTourStep[]): TourStep[] {
  return steps.map((step) => ({
    ...step,
    content: toContent(store, step.content),
    indicator: toIndicator(store, step.indicator),
  }));
}

/** Converts React flavored configuration into the framework neutral core configuration. */
export function toCoreConfig(store: PortalStore, config: ReactTourConfig): TourConfig {
  return {
    ...config,
    steps: toCoreSteps(store, config.steps),
    icons: toIcons(store, config.icons),
  };
}
