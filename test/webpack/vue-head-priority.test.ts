// @vitest-environment jsdom
import {
  createApp,
  defineComponent,
  h,
  nextTick,
  reactive,
  ref,
  shallowRef
} from 'vue';
import { useBatfishHead } from '../../packages/webpack/src/public/vue-head';
import {
  BATFISH_VUE_HEAD_KEY,
  createInitialVueHeadState
} from '../../packages/webpack/src/vue/head-state';

function mountWithState(rootComponent: any) {
  const state = reactive(createInitialVueHeadState());
  const Root = defineComponent({
    setup() {
      return () => h(rootComponent);
    }
  });
  const container = document.createElement('div');
  document.body.appendChild(container);
  const app = createApp(Root);
  app.provide(BATFISH_VUE_HEAD_KEY, state);
  app.mount(container);
  return {
    state,
    container,
    unmount() {
      app.unmount();
      container.remove();
    }
  };
}

describe('useBatfishHead client ownership', () => {
  test('prefers the page hook, tracks reactive updates, and clears on unmount', async () => {
    const pageTitle = ref('Page A');
    const Layout = defineComponent({
      setup() {
        useBatfishHead(() => ({
          title: 'Layout default',
          meta: [{ name: 'description', content: 'Layout description' }]
        }));
        return () => h('div', 'layout');
      }
    });
    const Page = defineComponent({
      setup() {
        useBatfishHead(() => ({
          title: pageTitle.value,
          meta: [{ name: 'description', content: 'Page description' }]
        }));
        return () => h(Layout);
      }
    });
    const mounted = mountWithState(Page);
    await nextTick();

    expect(mounted.state.title).toBe('Page A');
    expect(mounted.state.meta).toEqual([
      { name: 'description', content: 'Page description' }
    ]);

    pageTitle.value = 'Page B';
    await nextTick();
    expect(mounted.state.title).toBe('Page B');

    mounted.unmount();
    await nextTick();
    expect(mounted.state.title).toBe('');
    expect(mounted.state.meta).toEqual([]);
  });

  test('promotes the next page hook after client-side navigation', async () => {
    const firstTitle = ref('First');
    const PageOne = defineComponent({
      name: 'PageOne',
      setup() {
        useBatfishHead(() => ({ title: firstTitle.value }));
        return () => h('main', 'one');
      }
    });
    const PageTwo = defineComponent({
      name: 'PageTwo',
      setup() {
        useBatfishHead(() => ({ title: 'Second' }));
        return () => h('main', 'two');
      }
    });
    const state = reactive(createInitialVueHeadState());
    const current = shallowRef<any>(PageOne);
    const Root = defineComponent({
      setup() {
        return () => h(current.value);
      }
    });
    const container = document.createElement('div');
    document.body.appendChild(container);
    const app = createApp(Root);
    app.provide(BATFISH_VUE_HEAD_KEY, state);
    app.mount(container);
    await nextTick();
    expect(state.title).toBe('First');

    current.value = PageTwo;
    await nextTick();
    expect(state.title).toBe('Second');
    expect(state.meta).toEqual([]);

    app.unmount();
    container.remove();
    await nextTick();
    expect(state.title).toBe('');
  });

  test('uses a layout hook when the page has no hook', async () => {
    const Layout = defineComponent({
      setup() {
        useBatfishHead(() => ({ title: 'Layout only' }));
        return () => h('div', 'layout');
      }
    });
    const Page = defineComponent({
      setup() {
        return () => h(Layout);
      }
    });
    const mounted = mountWithState(Page);
    await nextTick();
    expect(mounted.state.title).toBe('Layout only');
    mounted.unmount();
  });
});
