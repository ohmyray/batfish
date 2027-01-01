/*---
title: TSX page
description: A page authored as a Vue TSX component.
---*/
import { defineComponent, type PropType } from 'vue';
import DocsLayout from '../../components/docs-layout.vue';
import { prefixUrl } from '@israyyo/batfish/modules/prefix-url';

interface FrontMatter {
  title?: string;
  description?: string;
  [key: string]: unknown;
}

interface PageLocation {
  pathname?: string;
}

export default defineComponent({
  name: 'VueTsxExamplePage',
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
    return () => {
      const frontMatter = props.frontMatter || {};
      const location = props.location || { pathname: '/' };

      return (
        <DocsLayout frontMatter={frontMatter} location={location}>
          <div class="batfish-markdown">
            <p class="vue-page-note">
              This route is rendered from a <code>.tsx</code> Vue component
              using Vue JSX, Vue SSR, and client-side hydration in the Batfish
              Vue renderer.
            </p>
            <p>
              Current path: <code>{location.pathname}</code>
            </p>
            <p>
              Return to the <a href={prefixUrl('/')}>introduction</a>.
            </p>
          </div>
        </DocsLayout>
      );
    };
  }
});
