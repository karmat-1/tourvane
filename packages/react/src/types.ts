import type {
  ContentFields,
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
import type { ComponentType, ReactElement, ReactNode } from 'react';

/** Context passed to React render functions. */
export type ReactRenderContext = Omit<RenderContext, 'container'>;

/** A React node, or a function of the render context returning one. */
export type ReactContent = ReactNode | ((ctx: ReactRenderContext) => ReactNode);

/** Anywhere core accepts an icon, React code may also pass an element such as `<ChartBar />`. */
export type ReactIcon = IconSpec | ReactElement;

type WithReactFields<T> = Omit<T, 'icon'> & {
  icon?: ReactIcon;
  /** React content rendered after the description, inside your app's React tree. */
  body?: ReactContent;
};

export type ReactContentPage = WithReactFields<ContentPage>;
export type ReactSingleContent = WithReactFields<SingleContent>;
export type ReactMultiContent = Omit<MultiContent, 'icon' | 'pages'> & {
  icon?: ReactIcon;
  pages: readonly ReactContentPage[];
};
export type ReactStepContent = ReactSingleContent | ReactMultiContent;

type ReactIndicatorBase = Omit<Extract<IndicatorSpec, { type: 'custom' }>, 'type' | 'render'>;

/** Core indicators, plus `{ type: 'custom', content: <MyBadge /> }` with React content. */
export type ReactIndicatorSpec =
  | Exclude<IndicatorSpec, { type: 'icon' }>
  | (Omit<Extract<IndicatorSpec, { type: 'icon' }>, 'icon'> & { icon: ReactIcon })
  | (ReactIndicatorBase & { type: 'custom'; content: ReactContent; render?: never });

export type ReactTourStep = Omit<TourStep, 'content' | 'indicator'> & {
  content?: ReactStepContent;
  indicator?: ReactIndicatorSpec;
};

/** Icon registries may contain React components (for example from lucide-react or Heroicons). */
export type ReactIconRegistry = Readonly<
  Record<string, IconDefinition | ComponentType<{ 'aria-hidden'?: boolean }>>
>;

export type ReactTourConfig = Omit<TourConfig, 'steps' | 'icons'> & {
  steps: readonly ReactTourStep[];
  icons?: ReactIconRegistry;
};

export type { ContentFields };
