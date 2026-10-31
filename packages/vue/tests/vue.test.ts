import { ChartBar } from '@lucide/vue';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, inject, nextTick, provide, ref, withDirectives } from 'vue';
import {
  TourProvider,
  TourvanePlugin,
  provideTour,
  useCreateTour,
  useTour,
  vTour,
  type VueTourConfig,
} from '../src';

const until = async (check: () => boolean, timeout = 1000) => {
  const start = Date.now();
  while (!check()) {
    if (Date.now() - start > timeout) throw new Error('timed out');
    await new Promise((r) => setTimeout(r, 10));
    await flushPromises();
  }
};

const Themed = defineComponent({
  props: { step: Object, pageIndex: Number },
  setup(props) {
    const theme = inject('theme', 'none');
    return () =>
      h(
        'strong',
        { 'data-testid': 'themed' },
        `theme ${theme} on ${(props.step as { id: string }).id}`,
      );
  },
});

const config: VueTourConfig = {
  id: 'vue',
  missingTarget: { timeout: 200 },
  icons: { chart: ChartBar },
  steps: [
    {
      id: 'one',
      target: { anchor: 'stats' },
      content: { title: 'Stats', icon: 'chart', body: Themed },
      indicator: { type: 'custom', content: { slot: 'badge' } },
    },
    {
      id: 'two',
      target: '#plain',
      content: {
        title: 'Settings',
        pages: [{ title: 'General', body: { slot: 'general' } }, { title: 'Members' }],
      },
    },
  ],
};

const Controls = defineComponent({
  setup() {
    const { state, currentStep, start, next, nextPage } = useTour();
    return () =>
      h('div', [
        withDirectives(h('div', 'stats'), [[vTour, 'stats']]),
        h('div', { id: 'plain' }, 'plain'),
        h(
          'output',
          { 'data-testid': 'status' },
          `${state.value.status}:${currentStep.value?.id ?? 'none'}:${state.value.pageIndex}`,
        ),
        h('button', { id: 'start', onClick: () => start() }, 'start'),
        h('button', { id: 'next', onClick: () => next() }, 'next'),
        h('button', { id: 'page', onClick: () => nextPage() }, 'page'),
      ]);
  },
});

const App = defineComponent({
  setup() {
    provide('theme', 'forest');
    const tour = useCreateTour(config);
    return () =>
      h(
        TourProvider,
        { tour },
        {
          default: () => [h(Controls), h('span', { 'data-dummy': '' })],
          badge: () => h('span', { 'data-testid': 'badge' }, '★'),
          general: ({ pageIndex }: { pageIndex: number }) =>
            h('em', { 'data-testid': 'general' }, `page ${pageIndex + 1}`),
        },
      );
  },
});

afterEach(() => document.querySelectorAll('.tv-root').forEach((n) => n.remove()));

describe('@tourvane/vue', () => {
  it('renders components and slots into the tour with provide/inject intact', async () => {
    const wrapper = mount(App, { attachTo: document.body });

    const status = () => wrapper.find('[data-testid="status"]').text();
    expect(status()).toBe('idle:none:0');
    await wrapper.find('#start').trigger('click');
    await until(() => status() === 'running:one:0');
    await until(() => document.querySelector('[data-testid="themed"]') !== null);
    const themed = document.querySelector('[data-testid="themed"]')!;
    expect(themed.textContent).toBe('theme forest on one');
    expect(themed.closest('.tv-card')).not.toBeNull();
    expect(
      document.querySelector('[data-testid="badge"]')?.closest('.tv-indicator'),
    ).not.toBeNull();
    expect(document.querySelector('.tv-card__icon svg')).not.toBeNull();

    await wrapper.find('#next').trigger('click');
    await until(() => status() === 'running:two:0');
    await until(() => document.querySelector('[data-testid="general"]') !== null);
    expect(document.querySelector('[data-testid="themed"]')).toBeNull();
    expect(document.querySelector('[data-testid="general"]')?.textContent).toBe('page 1');

    await wrapper.find('#page').trigger('click');
    await until(() => status() === 'running:two:1');
    await nextTick();
    expect(document.querySelector('[data-testid="general"]')).toBeNull();

    wrapper.unmount();
    expect(document.querySelectorAll('.tv-root')).toHaveLength(0);
  });

  it('v-tour registers anchors, follows value changes and unregisters on unmount', async () => {
    const name = ref('first');
    const show = ref(true);
    const Comp = defineComponent({
      directives: { tour: vTour },
      setup() {
        const tour = useCreateTour({
          id: 'directive',
          missingTarget: { timeout: 50, action: 'stop' },
          steps: [{ id: 's', target: { anchor: 'second' }, content: { title: 'S' } }],
        });
        const { state } = useTour(tour);
        return { tour, state, name, show };
      },
      template: `<div><div v-if="show" v-tour="name">target</div><output>{{ state.status }}</output></div>`,
    });
    const wrapper = mount(Comp, { attachTo: document.body });
    const tour = (wrapper.vm as unknown as { tour: { start(): Promise<boolean> } }).tour;
    expect(await tour.start()).toBe(false); // anchor "second" does not exist yet
    name.value = 'second';
    await nextTick();
    expect(await tour.start()).toBe(true);
    show.value = false;
    await nextTick();
    await until(() => wrapper.find('output').text() === 'idle');
    wrapper.unmount();
  });

  it('the plugin registers the provider and directive globally', () => {
    const Comp = defineComponent({
      setup() {
        const tour = useCreateTour({ id: 'plugin', steps: [{ id: 'a', content: { title: 'A' } }] });
        return { tour };
      },
      template: '<TourProvider :tour="tour"><span v-tour="\'x\'">x</span></TourProvider>',
    });
    const wrapper = mount(Comp, { global: { plugins: [TourvanePlugin] } });
    expect(wrapper.html()).toContain('<span>x</span>');
    wrapper.unmount();
  });

  it('accepts { component, props } content and passes the render context as props', async () => {
    const Badge = defineComponent({
      props: { tone: String, step: Object, pageIndex: Number },
      setup: (props) => () =>
        h(
          'b',
          { 'data-testid': 'with-props' },
          `${props.tone} ${(props.step as { id: string }).id} ${props.pageIndex}`,
        ),
    });
    const Comp = defineComponent({
      setup() {
        const tour = useCreateTour(
          {
            id: 'props',
            steps: [
              {
                id: 'p',
                content: { title: 'P', body: { component: Badge, props: { tone: 'warm' } } },
              },
            ],
          },
          { autoStart: true },
        );
        return () => h(TourProvider, { tour });
      },
    });
    const wrapper = mount(Comp, { attachTo: document.body });
    await until(() => document.querySelector('[data-testid="with-props"]') !== null);
    expect(document.querySelector('[data-testid="with-props"]')?.textContent).toBe('warm p 0');
    wrapper.unmount();
  });

  it('the watch option re-applies steps, and provideTour() feeds useTour()', async () => {
    const title = ref('First');
    const Child = defineComponent({
      setup() {
        const { state } = useTour();
        return () => h('output', state.value.status);
      },
    });
    const Comp = defineComponent({
      setup() {
        const tour = useCreateTour(
          {
            id: 'watch',
            steps: [
              {
                id: 'a',
                get content() {
                  return { title: title.value };
                },
              },
            ],
          },
          { autoStart: true, watch: title },
        );
        provideTour(tour);
        return () => h(Child);
      },
    });
    const wrapper = mount(Comp, { attachTo: document.body });
    await until(() => document.querySelector('.tv-card__title')?.textContent === 'First');
    expect(wrapper.find('output').text()).toBe('running');
    title.value = 'Second';
    await until(() => document.querySelector('.tv-card__title')?.textContent === 'Second');
    wrapper.unmount();
  });

  it('useTour() without a provider throws a helpful error', () => {
    const Orphan = defineComponent({
      setup() {
        useTour();
        return () => null;
      },
    });
    expect(() => mount(Orphan)).toThrow(/needs a <TourProvider>/);
  });

  it('autoStart starts after mount and unmount destroys the tour', async () => {
    let instance: { getState(): { status: string } } | undefined;
    const Comp = defineComponent({
      setup() {
        const tour = useCreateTour(
          { id: 'auto', steps: [{ id: 'a', content: { title: 'A' } }] },
          { autoStart: true },
        );
        instance = tour;
        return () => h(TourProvider, { tour });
      },
    });
    const wrapper = mount(Comp, { attachTo: document.body });
    await until(() => document.querySelector('.tv-card') !== null);
    expect(document.querySelectorAll('.tv-root')).toHaveLength(1);
    wrapper.unmount();
    expect(instance?.getState().status).toBe('destroyed');
    expect(document.querySelectorAll('.tv-root')).toHaveLength(0);
  });
});
