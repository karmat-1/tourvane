// Runs in the default `node` environment: no window, no document.
import { describe, expect, it, vi } from 'vitest';
import * as core from '../src/index';
import { builtinIcons } from '../src/icons/index';

const config = {
  id: 'ssr',
  steps: [{ id: 'a', target: '#a', content: { title: 'A' } }],
};

describe('server environment', () => {
  it('imports without browser globals', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
    expect(typeof core.createTour).toBe('function');
    expect(Object.keys(builtinIcons).length).toBeGreaterThan(10);
  });

  it('creates tours and renderers without touching the DOM', () => {
    const tour = core.createTour(config);
    expect(tour.getState().status).toBe('idle');
    const detach = core.createDomRenderer().attach(core.createHeadlessTour(config));
    detach();
    tour.destroy();
    tour.destroy();
    expect(tour.getState().status).toBe('destroyed');
  });

  it('start() resolves false with a NOT_IN_BROWSER error', async () => {
    const tour = core.createHeadlessTour(config);
    const onError = vi.fn();
    tour.on('error', onError);
    await expect(tour.start()).resolves.toBe(false);
    expect(onError).toHaveBeenCalledOnce();
    expect(onError.mock.calls[0]?.[0].error.code).toBe('NOT_IN_BROWSER');
    expect(tour.getState().status).toBe('idle');
  });

  it('resolving targets and anchors is a no op on the server', async () => {
    expect(core.resolveTargetNow('#a')).toBeNull();
    await expect(core.waitForTarget('#a', { timeout: 1000 })).resolves.toBeNull();
  });
});
