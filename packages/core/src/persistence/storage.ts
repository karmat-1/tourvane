import type { PersistedProgress, StorageAdapter } from '../types';

/**
 * A `localStorage` adapter that never throws on access. Storage can be missing (server),
 * disabled (privacy settings) or throw `SecurityError` (sandboxed iframes, some private modes);
 * each case degrades to "nothing stored" instead of breaking the tour.
 */
export function localStorageAdapter(): StorageAdapter {
  const storage = (): Storage | null => {
    try {
      return typeof window !== 'undefined' ? window.localStorage : null;
    } catch {
      return null;
    }
  };
  return {
    getItem: (key) => storage()?.getItem(key) ?? null,
    setItem: (key, value) => storage()?.setItem(key, value),
    removeItem: (key) => storage()?.removeItem(key),
  };
}

/** An in memory adapter, useful for tests and for sessions that should not outlive the page. */
export function memoryStorageAdapter(): StorageAdapter & { readonly data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

/** Parses stored progress, rejecting anything that is not exactly the expected shape. */
export function parseProgress(raw: string | null): PersistedProgress | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object') return null;
    const v = value as Record<string, unknown>;
    if (v.version !== 1) return null;
    if (v.status !== 'active' && v.status !== 'completed' && v.status !== 'dismissed') return null;
    if (v.stepId !== null && typeof v.stepId !== 'string') return null;
    if (typeof v.updatedAt !== 'number') return null;
    return { version: 1, status: v.status, stepId: v.stepId, updatedAt: v.updatedAt };
  } catch {
    return null;
  }
}
