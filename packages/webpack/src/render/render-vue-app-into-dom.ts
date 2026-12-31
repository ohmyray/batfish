import { createApp, createSSRApp } from 'vue';
import type { App } from 'vue';

let mountedApp: App | null = null;

export interface RenderVueAppIntoDomOptions {
  hydrate?: boolean;
}

/**
 * Mount the Vue application into the existing Batfish document container.
 * Uses `createSSRApp` in production so the static HTML is hydrated in place.
 */
export function renderVueAppIntoDom(
  RootComponent: any,
  options: RenderVueAppIntoDomOptions = {}
) {
  const container = document.getElementById('batfish-content');
  if (!container || mountedApp) return;
  mountedApp = options.hydrate
    ? createSSRApp(RootComponent)
    : createApp(RootComponent);
  mountedApp.mount(container);
}
