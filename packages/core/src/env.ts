declare const process: { env: Record<string, string | undefined> };

/** True when a DOM is available. Every DOM access in Tourvane is behind this check or runs after `start()`. */
export function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof document !== 'undefined';
}

export function prefersReducedMotion(): boolean {
  if (!isBrowser() || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Development warnings. Written as `process.env.NODE_ENV` so bundlers can replace it and drop
 * the call in production builds; plain script tag usage (no `process`) keeps the warnings.
 */
export function warn(message: string): void {
  if (typeof process !== 'undefined' && process.env.NODE_ENV === 'production') return;
  console.warn(`[tourvane] ${message}`);
}
