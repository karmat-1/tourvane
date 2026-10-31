/**
 * Named anchors let framework code register target elements directly (React refs, Vue
 * directives) instead of relying on selectors. Registration only ever happens in the browser.
 */

const anchors = new Map<string, Element[]>();
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of [...listeners]) listener();
}

/**
 * Registers `element` under `name`. When several elements share a name the most recently
 * registered connected one wins. Returns a function that unregisters it.
 */
export function registerAnchor(name: string, element: Element): () => void {
  const list = anchors.get(name) ?? [];
  list.push(element);
  anchors.set(name, list);
  notify();
  let registered = true;
  return () => {
    if (!registered) return;
    registered = false;
    const current = anchors.get(name);
    if (!current) return;
    const index = current.lastIndexOf(element);
    if (index !== -1) current.splice(index, 1);
    if (current.length === 0) anchors.delete(name);
    notify();
  };
}

export function getAnchor(name: string): Element | null {
  const list = anchors.get(name);
  if (!list) return null;
  for (let i = list.length - 1; i >= 0; i--) {
    const el = list[i];
    if (el?.isConnected) return el;
  }
  return null;
}

export function onAnchorsChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
