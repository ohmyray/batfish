import { createApp, createSSRApp } from 'vue';
import type { App } from 'vue';

const APP_KEY = '__batfishVueApp';
const ROOT_KEY = '__batfishVueRoot';

export interface RenderVueAppIntoDomOptions {
  hydrate?: boolean;
}

/**
 * Mount the Vue application into the existing Batfish document container.
 * Uses `createSSRApp` in production so the static HTML is hydrated in place.
 * In development HMR builds a new call replaces the previous mounted app.
 */
export function renderVueAppIntoDom(
  RootComponentOrInstance: any,
  options: RenderVueAppIntoDomOptions = {}
) {
  const container = document.getElementById('batfish-content');
  if (!container) return;
  const existingApp = (container as any)[APP_KEY] as App | null;
  if (existingApp) {
    try {
      existingApp.unmount();
    } catch (error) {}
    (container as any)[APP_KEY] = null;
    (container as any)[ROOT_KEY] = null;
  }
  const isRootInstance =
    RootComponentOrInstance &&
    typeof RootComponentOrInstance === 'object' &&
    typeof RootComponentOrInstance.component !== 'undefined';
  const RootComponent = isRootInstance
    ? RootComponentOrInstance.component
    : RootComponentOrInstance;
  const app = options.hydrate
    ? createSSRApp(RootComponent)
    : createApp(RootComponent);
  (container as any)[APP_KEY] = app;
  if (isRootInstance) {
    (container as any)[ROOT_KEY] = RootComponentOrInstance;
  }
  app.mount(container);
}

/**
 * Ask the mounted Vue root to swap its page module without remounting the
 * application. Returns true when a mounted root handled the request.
 */
export function updateVueAppPageModule(pageModule: any): boolean {
  if (typeof document === 'undefined') return false;
  const container = document.getElementById('batfish-content');
  if (!container) return false;
  const root = (container as any)[ROOT_KEY];
  if (!root || typeof root.updatePageModule !== 'function') return false;
  root.updatePageModule(pageModule);
  return true;
}
