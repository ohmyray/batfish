/* oxlint-disable react/refs -- The island id and server markup must be selected synchronously during render to match the server HTML before effects run. */
import React, { useEffect, useRef } from 'react';
import { createApp, createSSRApp, h, reactive } from 'vue';
import {
  consumeClientVueIsland,
  getVueIslandSsrPlaceholder,
  registerVueIslandForSsr
} from './vue-island-registry';

/** Props accepted by the React `VueIsland` bridge component. */
export interface VueIslandProps {
  /** A Vue component imported from an `.vue` SFC or a Vue component object. */
  component: any;
  /** Reactive props passed to the mounted Vue component. */
  props?: Record<string, any>;
  /** Wrapper element class name. */
  className?: string;
  /** Element used as the mount container. Defaults to `div`. */
  as?: string;
  /** Additional attributes rendered on the wrapper element. */
  [key: string]: any;
}

/**
 * Mount a Vue component inside a React page.
 *
 * During static rendering Batfish renders the Vue component with Vue SSR and
 * injects its markup into the wrapper element. On the client, the existing
 * markup is hydrated with a Vue SSR app in `useEffect`, and later prop updates
 * are synchronized without remounting Vue. Enable `vue.islands` in
 * `batfish.config.*` and install the Vue compiler dependencies.
 */
export function VueIsland(props: VueIslandProps) {
  const { component, props: vueProps, className, as, ...rest } = props;
  const containerRef = useRef<HTMLElement | null>(null);
  const stateRef = useRef<Record<string, any> | null>(null);
  const islandIdRef = useRef<number | null>(null);
  const ssrHtmlRef = useRef<string | undefined>(undefined);
  const hydratedRef = useRef(false);
  const Tag = (as || 'div') as any;

  if (islandIdRef.current === null) {
    const serverId = registerVueIslandForSsr(component, vueProps);
    if (serverId !== null) {
      islandIdRef.current = serverId;
      ssrHtmlRef.current = getVueIslandSsrPlaceholder(serverId);
    } else {
      const clientIsland = consumeClientVueIsland();
      islandIdRef.current = clientIsland.id;
      ssrHtmlRef.current = clientIsland.ssrHtml;
    }
  }

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !component) return;
    const state = reactive({ ...(vueProps || {}) });
    stateRef.current = state;
    const rootComponent = {
      name: 'BatfishVueIslandRoot',
      render: () => h(component, state)
    };
    const shouldHydrate = Boolean(ssrHtmlRef.current) && !hydratedRef.current;
    const app = shouldHydrate
      ? createSSRApp(rootComponent)
      : createApp(rootComponent);
    hydratedRef.current = true;
    app.mount(container);
    return () => {
      app.unmount();
      stateRef.current = null;
    };
    // Props updates are synced by the effect below without remounting Vue.
    // Re-mount only when the Vue component or wrapper element changes.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [component, Tag]);

  useEffect(() => {
    const state = stateRef.current;
    if (!state) return;
    const nextProps = vueProps || {};
    Object.keys(nextProps).forEach((key) => {
      state[key] = nextProps[key];
    });
    Object.keys(state).forEach((key) => {
      if (!(key in nextProps)) {
        // Reset removed props so Vue falls back to the prop default instead of
        // keeping a stale value from an earlier render.
        state[key] = undefined;
      }
    });
  }, [vueProps]);

  const wrapperProps: Record<string, any> = {
    ref: containerRef,
    className,
    'data-batfish-vue-island': 'true',
    ...rest
  };
  if (ssrHtmlRef.current !== undefined) {
    wrapperProps.dangerouslySetInnerHTML = { __html: ssrHtmlRef.current };
    return React.createElement(Tag, wrapperProps);
  }
  return React.createElement(Tag, wrapperProps, null);
}

export default VueIsland;
