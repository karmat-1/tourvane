// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHeadlessTour } from '../src/engine/engine';
import { memoryStorageAdapter } from '../src/persistence/storage';
import { registerAnchor } from '../src/targets/anchors';
import type { StorageAdapter, TourConfig, TourStep } from '../src/types';
import { addTargets, recordEvents, resetDom, tick } from './helpers';

const steps = (...ids: string[]): TourStep[] =>
  ids.map((id) => ({ id, target: `#${id}`, content: { title: id.toUpperCase() } }));

const make = (extra: Partial<TourConfig> = {}) =>
  createHeadlessTour({
    id: 'test',
    steps: steps('a', 'b', 'c'),
    missingTarget: { timeout: 30 },
    ...extra,
  });

afterEach(resetDom);

describe('validation', () => {
  it('reports every problem in one INVALID_CONFIG error', () => {
    expect(() =>
      createHeadlessTour({
        id: '',
        steps: [
          { id: 'x', target: '#x' } as TourStep,
          { id: 'x', content: { pages: [] } },
          {
            id: 'y',
            content: { title: 'ok', media: { type: 'image', src: 'javascript:alert(1)', alt: '' } },
          },
          { id: 'z', indicator: { type: 'dot' } },
        ],
        placement: 'middle' as never,
      }),
    ).toThrowError(
      expect.objectContaining({
        code: 'INVALID_CONFIG',
        message: expect.stringMatching(
          /id must be a non empty string[\s\S]*needs content, an indicator, or both[\s\S]*used by more than one step[\s\S]*pages must be a non empty array[\s\S]*src must be[\s\S]*indicator only and needs a target[\s\S]*placement "middle"/,
        ),
      }),
    );
  });

  it('rejects an empty steps array and accepts valid variants', () => {
    expect(() => createHeadlessTour({ id: 't', steps: [] })).toThrow(/non empty array/);
    expect(() =>
      createHeadlessTour({
        id: 't',
        steps: [
          { id: 'welcome', content: { title: 'Centered' } },
          { id: 'dot', target: '#d', indicator: { type: 'dot' } },
          { id: 'pages', target: () => null, content: { pages: [{ title: 'One' }] } },
          {
            id: 'anchor',
            target: { anchor: 'x' },
            content: { description: 'd' },
            indicator: { type: 'icon', icon: 'chart' },
          },
        ],
      }),
    ).not.toThrow();
  });
});

describe('tour navigation', () => {
  it('emits a predictable event order from start to completion', async () => {
    addTargets('a', 'b', 'c');
    const tour = make();
    const log = recordEvents(tour);
    expect(await tour.start()).toBe(true);
    expect(tour.getState()).toMatchObject({
      status: 'running',
      stepIndex: 0,
      stepId: 'a',
      pending: false,
    });
    await tour.next();
    await tour.previous();
    await tour.goTo('c');
    await tour.next(); // last step: completes
    expect(log).toEqual([
      'start',
      'beforeStep:->a',
      'stepChange:->a',
      'beforeStep:a>b',
      'afterStep:a',
      'stepChange:a>b',
      'beforeStep:b>a',
      'afterStep:b',
      'stepChange:b>a',
      'beforeStep:a>c',
      'afterStep:a',
      'stepChange:a>c',
      'afterStep:c',
      'complete',
    ]);
    expect(tour.getState()).toMatchObject({
      status: 'completed',
      endReason: 'complete',
      stepIndex: -1,
    });
  });

  it('previous() on the first step and calls while idle do nothing', async () => {
    addTargets('a', 'b', 'c');
    const tour = make();
    expect(await tour.next()).toBe(false);
    await tour.start();
    expect(await tour.previous()).toBe(false);
    expect(tour.getState().stepId).toBe('a');
    expect(await tour.start()).toBe(false); // already running
  });

  it('start({ at }) and goTo() accept ids and indexes, and report unknown steps', async () => {
    addTargets('a', 'b', 'c');
    const tour = make();
    const log = recordEvents(tour);
    await tour.start({ at: 1 });
    expect(tour.getState().stepId).toBe('b');
    expect(await tour.goTo('nope')).toBe(false);
    expect(await tour.goTo(2)).toBe(true);
    expect(tour.getState().stepId).toBe('c');
    expect(log).toContain('error:UNKNOWN_STEP');
  });

  it('skip, close and stop end the tour with distinct statuses and events', async () => {
    addTargets('a', 'b', 'c');
    const tour = make();
    const log = recordEvents(tour);
    await tour.start();
    tour.skip();
    expect(tour.getState()).toMatchObject({ status: 'dismissed', endReason: 'skip' });
    await tour.start();
    tour.close('escape');
    expect(tour.getState()).toMatchObject({ status: 'dismissed', endReason: 'close' });
    await tour.start();
    tour.stop();
    expect(tour.getState()).toMatchObject({ status: 'idle', endReason: 'stop' });
    expect(log.filter((e) => /^(skip|close|stop)/.test(e))).toEqual([
      'skip',
      'close:escape',
      'stop:api',
    ]);
  });

  it('stop() then start() resumes in memory at the same step', async () => {
    addTargets('a', 'b', 'c');
    const tour = make();
    await tour.start();
    await tour.next();
    tour.stop();
    await tour.start();
    expect(tour.getState().stepId).toBe('b');
    tour.stop();
    await tour.start({ resume: false });
    expect(tour.getState().stepId).toBe('a');
  });

  it('the latest navigation wins and superseded ones never emit stepChange', async () => {
    addTargets('a', 'c');
    const tour = make({ missingTarget: { timeout: 200, action: 'skip' } });
    const log = recordEvents(tour);
    await tour.start();
    const slow = tour.goTo('b'); // waits for a target that never appears
    await tick(10);
    expect(tour.getState().pending).toBe(true);
    expect(tour.getState().stepId).toBe('a'); // the old step stays visible meanwhile
    const fast = tour.goTo('c');
    expect(await slow).toBe(false);
    expect(await fast).toBe(true);
    expect(log.filter((e) => e.startsWith('stepChange'))).toEqual([
      'stepChange:->a',
      'stepChange:a>c',
    ]);
  });
});

describe('card page navigation', () => {
  const pagedSteps: TourStep[] = [
    { id: 'a', target: '#a', content: { title: 'A' } },
    {
      id: 'b',
      target: '#b',
      content: {
        title: 'Settings',
        pages: [{ title: 'General' }, { title: 'Members' }, { title: 'Alerts' }],
      },
    },
    { id: 'c', target: '#c', content: { title: 'C' } },
    { id: 'd', target: '#d', content: { title: 'D' } },
  ];

  it('moves through pages without changing the tour step', async () => {
    addTargets('a', 'b', 'c', 'd');
    const tour = createHeadlessTour({ id: 'pages', steps: pagedSteps });
    const log = recordEvents(tour);
    await tour.start({ at: 'b' });
    expect(tour.getState()).toMatchObject({ stepId: 'b', pageIndex: 0, pageCount: 3 });
    expect(tour.previousPage()).toBe(false); // first page: no-op
    expect(tour.nextPage()).toBe(true);
    expect(tour.nextPage()).toBe(true);
    expect(tour.nextPage()).toBe(false); // last page: never advances the tour
    expect(tour.getState()).toMatchObject({ stepId: 'b', stepIndex: 1, pageIndex: 2 });
    expect(tour.goToPage(7)).toBe(false);
    expect(log.filter((e) => e.startsWith('pageChange'))).toEqual([
      'pageChange:0>1',
      'pageChange:1>2',
    ]);
    expect(log.filter((e) => e.startsWith('stepChange'))).toEqual(['stepChange:->b']);
  });

  it('tour navigation is explicit and pages reset when a step is revisited', async () => {
    addTargets('a', 'b', 'c', 'd');
    const tour = createHeadlessTour({ id: 'pages', steps: pagedSteps });
    await tour.start({ at: 'b' });
    tour.goToPage(1);
    await tour.next();
    expect(tour.getState()).toMatchObject({ stepId: 'c', pageIndex: 0, pageCount: 1 });
    await tour.previous();
    expect(tour.getState()).toMatchObject({ stepId: 'b', pageIndex: 0, pageCount: 3 });
  });

  it('page calls are ignored while a step change is pending', async () => {
    addTargets('a', 'b');
    const tour = createHeadlessTour({
      id: 'pages',
      steps: pagedSteps,
      missingTarget: { timeout: 100 },
    });
    await tour.start({ at: 'b' });
    const pending = tour.next(); // #c is missing, so this waits
    expect(tour.nextPage()).toBe(false);
    tour.stop();
    await pending;
  });
});

describe('missing targets', () => {
  it("'skip' moves on in the direction of travel and reports a recoverable error", async () => {
    addTargets('a', 'c');
    const tour = make();
    const log = recordEvents(tour);
    const errors: unknown[] = [];
    tour.on('error', ({ error }) => errors.push(error));
    await tour.start();
    await tour.next();
    expect(tour.getState().stepId).toBe('c');
    await tour.previous();
    expect(tour.getState().stepId).toBe('a');
    expect(errors).toHaveLength(2);
    expect(errors[0]).toMatchObject({ code: 'TARGET_NOT_FOUND', recoverable: true, stepId: 'b' });
    expect(log).toContain('beforeStep:a>b');
  });

  it("'skip' past the last step completes; past the first stays put", async () => {
    addTargets('a', 'b');
    const tour = make();
    await tour.start();
    await tour.next();
    await tour.next(); // c is missing and last: completes
    expect(tour.getState().status).toBe('completed');

    resetDom();
    addTargets('b', 'c');
    const back = make();
    await back.start({ at: 'b' });
    expect(await back.previous()).toBe(false);
    expect(back.getState()).toMatchObject({ stepId: 'b', pending: false });
  });

  it("'center' shows the step without a target", async () => {
    addTargets('a');
    const tour = make({ missingTarget: { timeout: 20, action: 'center' } });
    await tour.start();
    await tour.next();
    expect(tour.getState()).toMatchObject({ stepId: 'b', target: null, status: 'running' });
  });

  it("'error' keeps the current step; 'stop' ends the tour", async () => {
    addTargets('a');
    const tour = make({ missingTarget: { timeout: 20, action: 'error' } });
    await tour.start();
    expect(await tour.next()).toBe(false);
    expect(tour.getState()).toMatchObject({ stepId: 'a', pending: false, status: 'running' });

    const stopping = make({ missingTarget: { timeout: 20, action: 'stop' } });
    const log = recordEvents(stopping);
    await stopping.start();
    await stopping.next();
    expect(stopping.getState()).toMatchObject({ status: 'idle', endReason: 'error' });
    expect(log).toContain('stop:error');
  });

  it('a start whose targets never appear fails cleanly', async () => {
    const tour = make();
    const log = recordEvents(tour);
    expect(await tour.start()).toBe(false);
    expect(tour.getState()).toMatchObject({ status: 'idle', endReason: 'error' });
    expect(log.at(-1)).toBe('stop:error');
  });

  it('waits for targets that appear asynchronously, and for hidden ones to show', async () => {
    const tour = make({ missingTarget: { timeout: 1000 } });
    const started = tour.start();
    await tick(30);
    const [a] = addTargets('a');
    (a as HTMLElement).style.display = 'none';
    await tick(30);
    expect(tour.getState().stepIndex).toBe(-1);
    (a as HTMLElement).style.display = '';
    expect(await started).toBe(true);
    expect(tour.getState().target).toBe(a);
  });

  it('re-resolves when the target is replaced, as frameworks do on re-render', async () => {
    const [a] = addTargets('a', 'b');
    const tour = make({ missingTarget: { timeout: 500 } });
    const log = recordEvents(tour);
    await tour.start();
    a?.remove();
    await tick(40);
    expect(tour.getState()).toMatchObject({ stepId: 'a', target: null, pending: true });
    const [replacement] = addTargets('a');
    await tick(250);
    expect(tour.getState()).toMatchObject({ stepId: 'a', target: replacement, pending: false });
    expect(log.filter((e) => e.startsWith('stepChange'))).toHaveLength(1);
  });

  it('a route change made by the next step does not derail its own navigation', async () => {
    // Simulates a router: beforeEnter of step b swaps the page, removing a's target, and b's
    // target renders a moment later.
    const [a] = addTargets('a');
    const tour = createHeadlessTour({
      id: 'route',
      missingTarget: { timeout: 2000 },
      steps: [
        { id: 'a', target: '#a', content: { title: 'A' } },
        {
          id: 'b',
          target: '#b',
          content: { title: 'B' },
          beforeEnter: () => {
            a?.remove();
            setTimeout(() => addTargets('b'), 150);
          },
        },
      ],
    });
    const log = recordEvents(tour);
    await tour.start();
    const startedAt = Date.now();
    expect(await tour.next()).toBe(true);
    expect(Date.now() - startedAt).toBeLessThan(1000); // never waited out a's timeout
    expect(tour.getState().stepId).toBe('b');
    expect(log).not.toContain('error:TARGET_REMOVED');
  });

  it('if the pending navigation fails after the current target vanished, the current step re-resolves', async () => {
    const [a] = addTargets('a');
    const tour = createHeadlessTour({
      id: 'stay',
      steps: [
        { id: 'a', target: '#a', content: { title: 'A' }, missingTarget: { timeout: 1000 } },
        {
          id: 'b',
          target: '#never',
          content: { title: 'B' },
          missingTarget: { timeout: 80, action: 'error' },
          beforeEnter: () => {
            a?.remove();
            setTimeout(() => addTargets('a'), 120);
          },
        },
      ],
    });
    await tour.start();
    expect(await tour.next()).toBe(false);
    expect(tour.getState()).toMatchObject({ stepId: 'a', target: null });
    await vi.waitFor(() =>
      expect(tour.getState()).toMatchObject({
        stepId: 'a',
        pending: false,
        target: document.getElementById('a'),
      }),
    );
  });

  it('a removed target that never returns follows the policy', async () => {
    const [a] = addTargets('a', 'b');
    const tour = make({ missingTarget: { timeout: 30, action: 'skip' } });
    const log = recordEvents(tour);
    await tour.start();
    a?.remove();
    await tick(150);
    expect(tour.getState().stepId).toBe('b');
    expect(log).toContain('error:TARGET_REMOVED');
  });

  it('resolves named anchors and resolver functions', async () => {
    const el = document.createElement('button');
    document.body.appendChild(el);
    const tour = createHeadlessTour({
      id: 'anchors',
      steps: [
        { id: 'one', target: { anchor: 'save' }, content: { title: 'Save' } },
        { id: 'two', target: () => document.querySelector('button'), content: { title: 'Fn' } },
      ],
      missingTarget: { timeout: 500 },
    });
    const started = tour.start();
    await tick(20);
    const unregister = registerAnchor('save', el);
    expect(await started).toBe(true);
    expect(tour.getState().target).toBe(el);
    await tour.next();
    expect(tour.getState().target).toBe(el);
    unregister();
    unregister(); // idempotent
  });
});

describe('hooks', () => {
  it('runs beforeEnter before resolving and afterLeave once the move is committed', async () => {
    const order: string[] = [];
    const tour = createHeadlessTour({
      id: 'hooks',
      missingTarget: { timeout: 300 },
      steps: [
        { id: 'a', content: { title: 'A' }, afterLeave: () => void order.push('leave a') },
        {
          id: 'b',
          target: '#late',
          content: { title: 'B' },
          beforeEnter: async () => {
            order.push('enter b');
            await tick(10);
            addTargets('late'); // e.g. open a menu or change route
          },
        },
      ],
    });
    tour.on('stepChange', ({ to }) => order.push(`show ${to.id}`));
    await tour.start();
    await tour.next();
    expect(order).toEqual(['show a', 'enter b', 'leave a', 'show b']);
  });

  it('a failing beforeEnter keeps the current step and reports HOOK_FAILED', async () => {
    const tour = createHeadlessTour({
      id: 'hooks',
      steps: [
        { id: 'a', content: { title: 'A' } },
        { id: 'b', content: { title: 'B' }, beforeEnter: () => Promise.reject(new Error('boom')) },
      ],
    });
    const log = recordEvents(tour);
    await tour.start();
    expect(await tour.next()).toBe(false);
    expect(tour.getState()).toMatchObject({ stepId: 'a', pending: false });
    expect(log).toContain('error:HOOK_FAILED');
  });

  it('aborts the hook signal when navigation is superseded', async () => {
    let signal: AbortSignal | undefined;
    const tour = createHeadlessTour({
      id: 'abort',
      steps: [
        { id: 'a', content: { title: 'A' } },
        {
          id: 'b',
          content: { title: 'B' },
          beforeEnter: (ctx) => {
            signal = ctx.signal;
            return tick(50);
          },
        },
      ],
    });
    await tour.start();
    const nav = tour.next();
    await tick(5);
    tour.stop();
    expect(signal?.aborted).toBe(true);
    expect(await nav).toBe(false);
  });
});

describe('pause and resume', () => {
  it('pauses without leaving the step and resumes on the same page', async () => {
    addTargets('a');
    const tour = createHeadlessTour({
      id: 'pause',
      steps: [{ id: 'a', target: '#a', content: { pages: [{ title: '1' }, { title: '2' }] } }],
    });
    const log = recordEvents(tour);
    await tour.start();
    tour.nextPage();
    tour.pause();
    expect(tour.getState()).toMatchObject({ status: 'paused', stepId: 'a' });
    expect(tour.nextPage()).toBe(false);
    expect(await tour.resume()).toBe(true);
    expect(tour.getState()).toMatchObject({ status: 'running', stepId: 'a', pageIndex: 1 });
    expect(log).toEqual([
      'start',
      'beforeStep:->a',
      'stepChange:->a',
      'pageChange:0>1',
      'pause',
      'resume',
    ]);
  });
});

describe('persistence', () => {
  it('saves progress and resumes from it in a new instance', async () => {
    addTargets('a', 'b', 'c');
    const storage = memoryStorageAdapter();
    const first = make({ persistence: { storage } });
    await first.start();
    await first.next();
    first.destroy(); // e.g. route change or page reload
    expect(await first.loadProgress()).toMatchObject({ status: 'active', stepId: 'b' });

    const second = make({ persistence: { storage } });
    await second.start();
    expect(second.getState().stepId).toBe('b');
    second.complete();
    expect(await second.loadProgress()).toMatchObject({ status: 'completed' });
    const raw = JSON.parse(storage.data.get('tourvane:test') ?? '{}');
    expect(Object.keys(raw).sort()).toEqual(['status', 'stepId', 'updatedAt', 'version']);

    await second.clearProgress();
    expect(await second.loadProgress()).toBeNull();
  });

  it('ignores malformed stored data and unknown step ids', async () => {
    addTargets('a', 'b', 'c');
    const storage = memoryStorageAdapter();
    storage.data.set('k', '{"version":1,"status":"active","stepId":"gone","updatedAt":1}');
    const tour = make({ persistence: { storage, key: 'k' } });
    await tour.start();
    expect(tour.getState().stepId).toBe('a');
    tour.stop();
    await tour.loadProgress(); // flushes the queued write from stop()
    storage.data.set('k', 'not json');
    expect(await tour.loadProgress()).toBeNull();
  });

  it('keeps working when storage throws (privacy modes, quotas)', async () => {
    addTargets('a', 'b', 'c');
    const broken: StorageAdapter = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => Promise.reject(new Error('QuotaExceeded')),
      removeItem: () => {},
    };
    const tour = make({ persistence: { storage: broken } });
    const log = recordEvents(tour);
    expect(await tour.start()).toBe(true);
    await tour.next();
    await tick();
    expect(tour.getState().stepId).toBe('b');
    expect(log.filter((e) => e === 'error:STORAGE_FAILED').length).toBeGreaterThanOrEqual(2);
  });

  it('the default localStorage adapter survives a throwing localStorage getter', async () => {
    addTargets('a', 'b', 'c');
    const spy = vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    const tour = make({ persistence: {} });
    expect(await tour.start()).toBe(true);
    spy.mockRestore();
  });
});

describe('lifecycle and cleanup', () => {
  it('destroy() is idempotent, stops the tour and releases listeners', async () => {
    addTargets('a', 'b', 'c');
    const tour = make();
    const log = recordEvents(tour);
    const listener = vi.fn();
    tour.subscribe(listener);
    await tour.start();
    tour.destroy();
    tour.destroy();
    expect(tour.getState().status).toBe('destroyed');
    expect(log.slice(-3)).toEqual(['afterStep:a', 'stop:api', 'destroy']);
    listener.mockClear();
    expect(await tour.start()).toBe(false);
    await tour.next();
    expect(listener).not.toHaveBeenCalled();
    expect(tour.on('start', () => {})).toBeTypeOf('function');
  });

  it('destroy() during a pending navigation cancels it', async () => {
    addTargets('a');
    const tour = make({ missingTarget: { timeout: 500 } });
    await tour.start();
    const nav = tour.next();
    tour.destroy();
    expect(await nav).toBe(false);
  });

  it('starting a second tour with the same id stops the first', async () => {
    addTargets('a', 'b', 'c');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const first = make();
    const second = make();
    await first.start();
    await second.start();
    expect(first.getState().status).toBe('idle');
    expect(second.getState().status).toBe('running');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('already running'));
  });

  it('state snapshots are immutable and stable between changes', async () => {
    addTargets('a', 'b', 'c');
    const tour = make();
    const before = tour.getState();
    expect(tour.getState()).toBe(before);
    expect(Object.isFrozen(before)).toBe(true);
    await tour.start();
    expect(tour.getState()).not.toBe(before);
  });

  it('a throwing listener or handler does not break the engine', async () => {
    addTargets('a', 'b', 'c');
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const tour = make();
    tour.subscribe(() => {
      throw new Error('listener');
    });
    tour.on('stepChange', () => {
      throw new Error('handler');
    });
    expect(await tour.start()).toBe(true);
    await tour.next();
    expect(tour.getState().stepId).toBe('b');
    expect(error).toHaveBeenCalled();
  });
});

describe('setSteps', () => {
  it('keeps the current step by id and moves on when it is removed', async () => {
    addTargets('a', 'b', 'c', 'x');
    const tour = make();
    const log = recordEvents(tour);
    await tour.start({ at: 'b' });
    tour.setSteps(steps('x', 'b', 'c'));
    await tick(20);
    expect(tour.getState()).toMatchObject({ stepId: 'b', stepIndex: 1, stepCount: 3 });
    expect(tour.getCurrentStep()?.config).toBe(tour.getSteps()[1]?.config);
    tour.setSteps(steps('x', 'c'));
    await tick(20);
    expect(tour.getState()).toMatchObject({ stepId: 'c', stepIndex: 1, stepCount: 2 });
    expect(log.filter((e) => e.startsWith('stepChange'))).toEqual([
      'stepChange:->b',
      'stepChange:b>c',
    ]);
    expect(() => tour.setSteps([])).toThrow(/non empty/);
  });
});
