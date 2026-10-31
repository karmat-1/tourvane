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
import { markRaw, shallowRef, type Component, type ShallowRef } from 'vue';
import type {
  VueContent,
  VueIcon,
  VueIconRegistry,
  VueIndicatorSpec,
  VueRenderContext,
  VueStepContent,
  VueTourConfig,
  VueTourStep,
} from './types';

export type TeleportContent =
  | { kind: 'component'; component: Component; props: Record<string, unknown> }
  | { kind: 'slot'; name: string };

export interface TeleportEntry {
  key: string;
  container: HTMLElement;
  content: TeleportContent;
  ctx: VueRenderContext | null;
}

/**
 * The Vue side of the rendering boundary: the DOM renderer hands us containers through
 * mount functions, and `<TourProvider>` teleports components or slots into them, so content
 * keeps the app's provide/inject, plugins and reactivity.
 */
export interface TeleportStore {
  entries: ShallowRef<readonly TeleportEntry[]>;
  add(container: HTMLElement, content: TeleportContent, ctx: VueRenderContext | null): () => void;
  hosts: number;
}

export function createTeleportStore(): TeleportStore {
  let counter = 0;
  const entries = shallowRef<readonly TeleportEntry[]>([]);
  return {
    entries,
    hosts: 0,
    add(container, content, ctx) {
      counter += 1;
      const entry: TeleportEntry = markRaw({
        key: `tv-teleport-${counter}`,
        container,
        content,
        ctx,
      });
      entries.value = [...entries.value, entry];
      return () => {
        entries.value = entries.value.filter((e) => e !== entry);
      };
    },
  };
}

export const storesByTour = new WeakMap<object, TeleportStore>();

let warnedNoHost = false;

function add(
  store: TeleportStore,
  container: HTMLElement,
  content: TeleportContent,
  ctx: VueRenderContext | null,
) {
  if (store.hosts === 0 && !warnedNoHost) {
    warnedNoHost = true;
    console.warn(
      '[tourvane] Vue content needs the tour to be rendered inside <TourProvider :tour="tour">.',
    );
  }
  return store.add(container, content, ctx);
}

function toTeleport(content: VueContent): TeleportContent {
  if (
    typeof content === 'object' &&
    content !== null &&
    'slot' in content &&
    typeof content.slot === 'string'
  ) {
    return { kind: 'slot', name: content.slot };
  }
  if (typeof content === 'object' && content !== null && 'component' in content) {
    const c = content as { component: Component; props?: Record<string, unknown> };
    return { kind: 'component', component: markRaw(c.component), props: c.props ?? {} };
  }
  return { kind: 'component', component: markRaw(content as Component), props: {} };
}

function renderer(store: TeleportStore, content: VueContent): ContentRenderer {
  const teleport = toTeleport(content);
  return ({ container, ...ctx }) => add(store, container, teleport, ctx);
}

/** Vue components are objects with setup/render or functions; core icon specs are not. */
function isVueComponent(value: unknown): value is Component {
  if (typeof value === 'function') return true;
  if (typeof value !== 'object' || value === null) return false;
  return 'setup' in value || 'render' in value || 'template' in value || '__name' in value;
}

function toIcon(store: TeleportStore, icon: VueIcon | undefined): IconSpec | undefined {
  if (icon === undefined || !isVueComponent(icon)) return icon as IconSpec | undefined;
  const teleport: TeleportContent = {
    kind: 'component',
    component: markRaw(icon),
    props: { 'aria-hidden': 'true' },
  };
  return { mount: (container) => add(store, container, teleport, null) };
}

function toFields<T extends { icon?: VueIcon; body?: VueContent; render?: ContentRenderer }>(
  store: TeleportStore,
  fields: T,
) {
  const { body, icon, ...rest } = fields;
  return {
    ...rest,
    icon: toIcon(store, icon),
    render: body !== undefined ? renderer(store, body) : rest.render,
  };
}

function toContent(
  store: TeleportStore,
  content: VueStepContent | undefined,
): StepContent | undefined {
  if (!content) return undefined;
  if ('pages' in content && content.pages) {
    return {
      ...content,
      icon: toIcon(store, content.icon),
      pages: content.pages.map((p) => toFields(store, p)),
    };
  }
  return toFields(store, content as Exclude<VueStepContent, { pages: unknown }>) as StepContent;
}

function toIndicator(
  store: TeleportStore,
  indicator: VueIndicatorSpec | undefined,
): IndicatorSpec | undefined {
  if (!indicator) return undefined;
  if (indicator.type === 'icon')
    return { ...indicator, icon: toIcon(store, indicator.icon) as IconSpec };
  if (indicator.type === 'custom' && 'content' in indicator) {
    const { content, ...rest } = indicator;
    return { ...rest, type: 'custom', render: renderer(store, content) };
  }
  return indicator as IndicatorSpec;
}

export function toCoreSteps(store: TeleportStore, steps: readonly VueTourStep[]): TourStep[] {
  return steps.map((step) => ({
    ...step,
    content: toContent(store, step.content),
    indicator: toIndicator(store, step.indicator),
  }));
}

function toIcons(
  store: TeleportStore,
  icons: VueIconRegistry | undefined,
): IconRegistry | undefined {
  if (!icons) return undefined;
  const result: Record<string, IconDefinition> = {};
  for (const [name, value] of Object.entries(icons)) {
    result[name] = isVueComponent(value) ? (toIcon(store, value) as IconDefinition) : value;
  }
  return result;
}

export function toCoreConfig(store: TeleportStore, config: VueTourConfig): TourConfig {
  return {
    ...config,
    steps: toCoreSteps(store, config.steps),
    icons: toIcons(store, config.icons),
  };
}
