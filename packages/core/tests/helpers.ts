import type { TourEventName, Tour } from '../src/types';

/** Adds `<div id=...>` targets to the body and returns them. */
export function addTargets(...ids: string[]): HTMLElement[] {
  return ids.map((id) => {
    const el = document.createElement('div');
    el.id = id;
    el.textContent = id;
    document.body.appendChild(el);
    return el;
  });
}

const ALL_EVENTS: TourEventName[] = [
  'start',
  'beforeStep',
  'stepChange',
  'afterStep',
  'pageChange',
  'complete',
  'skip',
  'close',
  'stop',
  'pause',
  'resume',
  'error',
  'destroy',
];

/** Records events as compact strings such as `stepChange:a>b`. */
export function recordEvents(tour: Tour): string[] {
  const log: string[] = [];
  for (const name of ALL_EVENTS) {
    tour.on(name, (payload: unknown) => {
      const p = payload as Record<string, unknown>;
      const id = (s: unknown) => (s as { id?: string } | null)?.id ?? '-';
      switch (name) {
        case 'beforeStep':
        case 'stepChange':
          log.push(`${name}:${id(p.from)}>${id(p.to)}`);
          break;
        case 'afterStep':
          log.push(`${name}:${id(p.step)}`);
          break;
        case 'pageChange':
          log.push(`${name}:${String(p.from)}>${String(p.to)}`);
          break;
        case 'error':
          log.push(`error:${(p.error as { code: string }).code}`);
          break;
        case 'close':
          log.push(`close:${String(p.source)}`);
          break;
        case 'stop':
          log.push(`stop:${String(p.reason)}`);
          break;
        default:
          log.push(name);
      }
    });
  }
  return log;
}

export const tick = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

export function resetDom(): void {
  document.body.replaceChildren();
}
