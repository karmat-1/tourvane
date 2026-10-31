import type {
  ContentPage,
  IconDefinition,
  IconSpec,
  IndicatorSpec,
  MultiContent,
  RenderContext,
  SingleContent,
  TourConfig,
  TourStep,
} from '@tourvane/core';
import type { Component } from 'vue';

/** Context passed to slots and to content components as props. */
export type VueRenderContext = Omit<RenderContext, 'container'>;

/**
 * Vue content: a component (receives `tour`, `step` and `pageIndex` as props, plus `props`),
 * or a named slot of the nearest `<TourProvider>` (receives the same values as slot props).
 */
export type VueContent =
  Component | { slot: string } | { component: Component; props?: Record<string, unknown> };

/** Anywhere core accepts an icon, Vue code may also pass a component such as `ChartBar`. */
export type VueIcon = IconSpec | Component;

type WithVueFields<T> = Omit<T, 'icon'> & { icon?: VueIcon; body?: VueContent };

export type VueContentPage = WithVueFields<ContentPage>;
export type VueSingleContent = WithVueFields<SingleContent>;
export type VueMultiContent = Omit<MultiContent, 'icon' | 'pages'> & {
  icon?: VueIcon;
  pages: readonly VueContentPage[];
};
export type VueStepContent = VueSingleContent | VueMultiContent;

type CustomIndicatorBase = Omit<Extract<IndicatorSpec, { type: 'custom' }>, 'type' | 'render'>;

export type VueIndicatorSpec =
  | Exclude<IndicatorSpec, { type: 'icon' }>
  | (Omit<Extract<IndicatorSpec, { type: 'icon' }>, 'icon'> & { icon: VueIcon })
  | (CustomIndicatorBase & { type: 'custom'; content: VueContent; render?: never });

export type VueTourStep = Omit<TourStep, 'content' | 'indicator'> & {
  content?: VueStepContent;
  indicator?: VueIndicatorSpec;
};

export type VueIconRegistry = Readonly<Record<string, IconDefinition | Component>>;

export type VueTourConfig = Omit<TourConfig, 'steps' | 'icons'> & {
  steps: readonly VueTourStep[];
  icons?: VueIconRegistry;
};
