import React, { useEffect, useRef } from 'react';
import { createApp, h, reactive } from 'vue';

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
 * The island renders an empty mount container during static rendering and
 * mounts its Vue runtime in `useEffect`, so it is safe to use in React pages
 * that are statically rendered by Batfish. Enable `vue.islands` in
 * `batfish.config.*` and install the Vue compiler dependencies.
 */
export function VueIsland(props: VueIslandProps) {
  const { component, props: vueProps, className, as, ...rest } = props;
  const containerRef = useRef<HTMLElement | null>(null);
  const stateRef = useRef<Record<string, any> | null>(null);
  const Tag = (as || 'div') as any;

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !component) return;
    const state = reactive({ ...(vueProps || {}) });
    stateRef.current = state;
    const app = createApp({
      name: 'BatfishVueIslandRoot',
      render: () => h(component, state)
    });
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
  return React.createElement(
    Tag,
    {
      ref: containerRef,
      className,
      'data-batfish-vue-island': 'true',
      ...rest
    },
    null
  );
}

export default VueIsland;
