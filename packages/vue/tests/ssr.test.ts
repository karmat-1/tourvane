// @vitest-environment node
import { renderToString } from '@vue/server-renderer';
import { describe, expect, it } from 'vitest';
import { createSSRApp, defineComponent, h } from 'vue';
import { TourProvider, TourvanePlugin, useCreateTour, useTour } from '../src';

describe('server rendering', () => {
  it('renders without browser globals or tour markup; v-tour adds nothing', async () => {
    expect(typeof window).toBe('undefined');
    const Status = defineComponent({
      setup() {
        const { state } = useTour();
        return () => h('span', { id: 'status' }, state.value.status);
      },
    });
    const App = defineComponent({
      setup() {
        const tour = useCreateTour(
          {
            id: 'ssr',
            steps: [{ id: 'a', target: '#a', content: { title: 'A', body: { slot: 'x' } } }],
          },
          { autoStart: true },
        );
        return { tour };
      },
      components: { Status, TourProvider },
      template: '<TourProvider :tour="tour"><Status /><b v-tour="\'a\'">t</b></TourProvider>',
    });
    const app = createSSRApp(App);
    app.use(TourvanePlugin);
    const html = await renderToString(app);
    // Only the app's own markup (inside Vue's fragment markers): no overlay, no attributes.
    expect(html).toBe('<!--[--><!--[--><span id="status">idle</span><b>t</b><!--]--><!--]-->');
  });
});
