/*---
title: Vue TSX
description: A typed TSX page rendered by the Vue renderer with reactive state and client-side hydration.
---*/
import { defineComponent, ref, type PropType } from 'vue';
import { prefixUrl } from '@israyyo/batfish/modules/prefix-url';
import SiteLayout from '../components/site-layout.vue';

interface FrontMatter {
  title?: string;
  description?: string;
  [key: string]: unknown;
}

interface PageLocation {
  pathname?: string;
}

export default defineComponent({
  name: 'VueTsxPage',
  props: {
    frontMatter: {
      type: Object as PropType<FrontMatter>,
      default: () => ({})
    },
    location: {
      type: Object as PropType<PageLocation>,
      default: () => ({ pathname: '/' })
    }
  },
  setup(props) {
    const count = ref(0);
    const step = ref(1);

    function increment() {
      count.value += step.value;
    }

    function reset() {
      count.value = 0;
      step.value = 1;
    }

    return () => {
      const frontMatter = props.frontMatter || {};
      const location = props.location || { pathname: '/' };

      return (
        <SiteLayout frontMatter={frontMatter} location={location}>
          <div class="batfish-markdown">
            <p>
              This page is a real <code>.tsx</code> Vue component. Batfish
              compiles its JSX with the Vue JSX Babel plugin and TypeScript
              types are stripped at build time, so it renders with Vue SSR and
              hydrates in the browser just like a <code>.vue</code> page.
            </p>

            <div class="demo-grid">
              <div class="demo-card">
                <p class="demo-card-label">Count</p>
                <p
                  class="demo-card-value"
                  data-testid="tsx-count"
                  aria-live="polite"
                >
                  {count.value}
                </p>
              </div>
              <div class="demo-card">
                <p class="demo-card-label">Doubled</p>
                <p
                  class="demo-card-value"
                  data-testid="tsx-doubled"
                  aria-live="polite"
                >
                  {count.value * 2}
                </p>
              </div>
              <div class="demo-card">
                <p class="demo-card-label">Step</p>
                <p class="demo-card-value" data-testid="tsx-step">
                  {step.value}
                </p>
              </div>
            </div>

            <div class="demo-actions">
              <button
                class="demo-button demo-button--primary"
                type="button"
                data-testid="tsx-increment"
                onClick={increment}
              >
                Add {step.value}
              </button>
              <button
                class={[
                  'demo-button',
                  { 'demo-button--selected': step.value === 2 }
                ]}
                type="button"
                data-testid="tsx-step-2"
                aria-pressed={step.value === 2}
                onClick={() => {
                  step.value = 2;
                }}
              >
                Step = 2
              </button>
              <button
                class={[
                  'demo-button',
                  { 'demo-button--selected': step.value === 5 }
                ]}
                type="button"
                data-testid="tsx-step-5"
                aria-pressed={step.value === 5}
                onClick={() => {
                  step.value = 5;
                }}
              >
                Step = 5
              </button>
              <button
                class="demo-button"
                type="button"
                data-testid="tsx-reset"
                onClick={reset}
              >
                Reset
              </button>
            </div>

            <p class="demo-note">
              Rendered at <code>{location.pathname}</code> and emitted as{' '}
              <code>_batfish_site/tsx-page/index.html</code>. Compare it with
              the <a href={prefixUrl('/interactive/')}>Interactive SFC</a> page
              or return to <a href={prefixUrl('/markdown/')}>Markdown in Vue</a>
              .
            </p>
          </div>
        </SiteLayout>
      );
    };
  }
});
