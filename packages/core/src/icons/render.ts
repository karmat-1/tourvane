import { warn } from '../env';
import type {
  IconDefinition,
  IconNode,
  IconRegistry,
  IconSpec,
  MarkupIconDefinition,
  MountIconDefinition,
  SvgIconDefinition,
} from '../types';
import { arrowLeft, arrowRight, check, chevronLeft, chevronRight, close } from './builtin';

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Icons the default UI needs. They can be overridden by registering the same names. */
const UI_ICONS: IconRegistry = {
  'tv-close': close,
  'tv-previous': arrowLeft,
  'tv-next': arrowRight,
  'tv-page-previous': chevronLeft,
  'tv-page-next': chevronRight,
  'tv-done': check,
};

const globalIcons: Record<string, IconDefinition> = {};

/** Registers icons for every tour on the page. Tour level `icons` take precedence. */
export function registerIcons(icons: IconRegistry): void {
  Object.assign(globalIcons, icons);
}

const ALLOWED_TAGS = new Set([
  'svg',
  'g',
  'path',
  'circle',
  'ellipse',
  'line',
  'polyline',
  'polygon',
  'rect',
  'defs',
  'lineargradient',
  'radialgradient',
  'stop',
  'clippath',
  'mask',
  'title',
  'desc',
]);

const ALLOWED_ATTRS = new Set([
  'd',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'x',
  'y',
  'x1',
  'x2',
  'y1',
  'y2',
  'width',
  'height',
  'points',
  'viewbox',
  'fill',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-miterlimit',
  'stroke-dasharray',
  'stroke-dashoffset',
  'fill-rule',
  'clip-rule',
  'opacity',
  'fill-opacity',
  'stroke-opacity',
  'transform',
  'offset',
  'stop-color',
  'stop-opacity',
  'gradientunits',
  'gradienttransform',
  'id',
  'clip-path',
  'mask',
  'preserveaspectratio',
  'vector-effect',
]);

/** Attribute values may only reference fragments in this document, never external resources. */
function isSafeValue(value: string): boolean {
  const v = value.toLowerCase();
  if (v.includes('javascript:') || v.includes('data:')) return false;
  const urls = v.match(/url\(([^)]*)\)/g);
  return !urls || urls.every((u) => /^url\(\s*['"]?#/.test(u));
}

function setSafeAttributes(
  el: Element,
  attrs: Readonly<Record<string, string | number | undefined>>,
): void {
  for (const [name, value] of Object.entries(attrs)) {
    if (value === undefined) continue;
    const lower = name.toLowerCase();
    if (!ALLOWED_ATTRS.has(lower)) continue;
    const text = String(value);
    if (isSafeValue(text)) el.setAttribute(name, text);
  }
}

function buildSvg(doc: Document, def: SvgIconDefinition): SVGSVGElement {
  const svg = doc.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', def.viewBox ?? '0 0 24 24');
  svg.setAttribute('width', '1em');
  svg.setAttribute('height', '1em');
  svg.setAttribute('focusable', 'false');
  if (def.style === 'fill') {
    svg.setAttribute('fill', 'currentColor');
  } else {
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', String(def.strokeWidth ?? 2));
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
  }
  const append = (parent: Element, node: IconNode): void => {
    const [tag, attrs] = node;
    if (!ALLOWED_TAGS.has(tag.toLowerCase()) || tag.toLowerCase() === 'svg') return;
    const child = doc.createElementNS(SVG_NS, tag);
    setSafeAttributes(child, attrs);
    parent.appendChild(child);
  };
  for (const node of def.nodes) append(svg, node);
  return svg;
}

/**
 * Parses SVG markup and rebuilds it from an allow list of elements and attributes. Scripts,
 * event handlers, `foreignObject`, external references and styles never survive.
 */
export function sanitizeSvgMarkup(doc: Document, markup: string): SVGSVGElement | null {
  if (typeof DOMParser === 'undefined') return null;
  const parsed = new DOMParser().parseFromString(markup, 'image/svg+xml');
  const root = parsed.documentElement;
  if (!root || root.nodeName.toLowerCase() !== 'svg' || parsed.querySelector('parsererror'))
    return null;

  const copy = (source: Element): Element | null => {
    const tag = source.localName;
    if (!ALLOWED_TAGS.has(tag.toLowerCase())) return null;
    const el = doc.createElementNS(SVG_NS, tag);
    for (const attr of Array.from(source.attributes)) {
      const lower = attr.name.toLowerCase();
      if (ALLOWED_ATTRS.has(lower) && isSafeValue(attr.value))
        el.setAttribute(attr.name, attr.value);
    }
    for (const child of Array.from(source.childNodes)) {
      if (child.nodeType === 1) {
        const next = copy(child as Element);
        if (next) el.appendChild(next);
      } else if (child.nodeType === 3 && (tag === 'title' || tag === 'desc')) {
        el.appendChild(doc.createTextNode(child.textContent ?? ''));
      }
    }
    return el;
  };
  const svg = copy(root) as SVGSVGElement | null;
  if (!svg) return null;
  svg.setAttribute('width', '1em');
  svg.setAttribute('height', '1em');
  svg.setAttribute('focusable', 'false');
  return svg;
}

export interface ResolvedIcon {
  definition: IconDefinition;
  label: string | undefined;
}

export function resolveIcon(spec: IconSpec, registry: IconRegistry): ResolvedIcon | null {
  if (typeof spec === 'string' || 'name' in spec) {
    const name = typeof spec === 'string' ? spec : spec.name;
    const label = typeof spec === 'string' ? undefined : spec.label;
    const definition = registry[name] ?? globalIcons[name] ?? UI_ICONS[name];
    if (!definition) {
      warn(
        `icon "${name}" is not registered; pass it via createTour({ icons }) or registerIcons()`,
      );
      return null;
    }
    return { definition, label };
  }
  return { definition: spec, label: spec.label };
}

export interface RenderedIcon {
  element: HTMLElement;
  cleanup: () => void;
}

/**
 * Renders an icon wrapped in a span. Labeled icons get `role="img"` and an accessible name;
 * unlabeled icons are decorative and hidden from assistive technology.
 */
export function renderIcon(
  doc: Document,
  spec: IconSpec,
  registry: IconRegistry,
  className = 'tv-icon',
): RenderedIcon | null {
  const resolved = resolveIcon(spec, registry);
  if (!resolved) return null;
  const { definition, label } = resolved;
  const wrapper = doc.createElement('span');
  wrapper.className = className;
  if (label) {
    wrapper.setAttribute('role', 'img');
    wrapper.setAttribute('aria-label', label);
  } else {
    wrapper.setAttribute('aria-hidden', 'true');
  }

  let cleanup: () => void = () => {};
  if ('nodes' in definition) {
    wrapper.appendChild(buildSvg(doc, definition));
  } else if ('svg' in definition) {
    const svg = sanitizeSvgMarkup(doc, (definition as MarkupIconDefinition).svg);
    if (svg) wrapper.appendChild(svg);
  } else if ('mount' in definition) {
    try {
      const result = (definition as MountIconDefinition).mount(wrapper);
      if (typeof result === 'function') cleanup = result;
    } catch (error) {
      warn(`icon mount threw: ${String(error)}`);
    }
  }
  return { element: wrapper, cleanup };
}
