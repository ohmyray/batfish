import { findMatchingRoute } from '../app/routing/find-matching-route';
import {
  renderVueAppIntoDom,
  updateVueAppPageModule
} from '../render/render-vue-app-into-dom';
import { createBatfishVueRoot } from '../vue/create-vue-root';
import { setupBatfishHmr } from '../render/hmr-client';

// Vue counterpart of the standard Batfish client entry.
function getStartingPath(): string {
  const rawPath = window.location.pathname;
  return /\/$/.test(rawPath) ? rawPath : rawPath + '/';
}

function createAndMountRoute() {
  const startingPath = getStartingPath();
  const matchingRoute = findMatchingRoute(startingPath);
  return Promise.resolve(matchingRoute.getPage()).then(
    (pageModule: any) => {
      const root = createBatfishVueRoot({
        startingPath,
        pageModule
      });
      renderVueAppIntoDom(root, {
        hydrate: !process.env.DEV_SERVER && !process.env.BATFISH_STATIC_STUB
      });
    },
    (error: any) => {
      console.error('Failed to load the initial Batfish page.', error);
    }
  );
}

function refreshCurrentRoute() {
  const startingPath = getStartingPath();
  const matchingRoute = findMatchingRoute(startingPath);
  return Promise.resolve(matchingRoute.getPage()).then(
    (pageModule: any) => {
      if (updateVueAppPageModule(pageModule)) return;
      const root = createBatfishVueRoot({
        startingPath,
        pageModule
      });
      renderVueAppIntoDom(root, {
        hydrate: !process.env.DEV_SERVER && !process.env.BATFISH_STATIC_STUB
      });
    },
    (error: any) => {
      console.error('Failed to refresh the Batfish page after HMR.', error);
    }
  );
}

// @ts-ignore Rspack provides import.meta.webpackHot in development HMR builds.
const hmr = import.meta.webpackHot as any;
if (hmr) {
  hmr.accept();
}
setupBatfishHmr({ hot: hmr, refresh: refreshCurrentRoute });
createAndMountRoute();
