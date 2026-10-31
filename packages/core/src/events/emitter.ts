type AnyHandler = (payload: never) => void;

/**
 * Minimal typed event emitter. Handlers run synchronously in registration order. A throwing
 * handler is reported to the console and never prevents other handlers or the engine from running.
 */
export class Emitter<Events extends object> {
  private handlers = new Map<keyof Events, Set<AnyHandler>>();

  on<E extends keyof Events>(event: E, handler: (payload: Events[E]) => void): () => void {
    let set = this.handlers.get(event);
    if (!set) {
      set = new Set();
      this.handlers.set(event, set);
    }
    set.add(handler as AnyHandler);
    return () => this.off(event, handler);
  }

  off<E extends keyof Events>(event: E, handler: (payload: Events[E]) => void): void {
    this.handlers.get(event)?.delete(handler as AnyHandler);
  }

  emit<E extends keyof Events>(event: E, payload: Events[E]): void {
    const set = this.handlers.get(event);
    if (!set) return;
    // Copy so handlers can unsubscribe themselves while iterating.
    for (const handler of [...set]) {
      try {
        (handler as (payload: Events[E]) => void)(payload);
      } catch (error) {
        console.error(`[tourvane] "${String(event)}" handler threw`, error);
      }
    }
  }

  has(event: keyof Events): boolean {
    return (this.handlers.get(event)?.size ?? 0) > 0;
  }

  clear(): void {
    this.handlers.clear();
  }
}
