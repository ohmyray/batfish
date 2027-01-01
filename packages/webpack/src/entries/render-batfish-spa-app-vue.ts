import { batfishContext } from 'batfish-internal/context';
import {
  renderVueAppIntoDom,
  updateVueAppPageModule
} from '../render/render-vue-app-into-dom';
import { createBatfishVueRoot } from '../vue/create-vue-root';
import { setupBatfishHmr } from '../render/hmr-client';

function createAndMountRoute() {
  const matchingRoute = batfishContext.routes[0];
  return Promise.resolve(matchingRoute.getPage()).then((pageModule: any) => {
    const root = createBatfishVueRoot({
      pageModule,
      spa: true
    });
    renderVueAppIntoDom(root, { hydrate: false });
  });
}

function refreshCurrentRoute() {
  const matchingRoute = batfishContext.routes[0];
  return Promise.resolve(matchingRoute.getPage()).then((pageModule: any) => {
    if (updateVueAppPageModule(pageModule)) return;
    const root = createBatfishVueRoot({
      pageModule,
      spa: true
    });
    renderVueAppIntoDom(root, { hydrate: false });
  });
}

// @ts-ignore Rspack provides import.meta.webpackHot in development HMR builds.
const hmr = import.meta.webpackHot as any;
if (hmr) {
  hmr.accept();
}
setupBatfishHmr({ hot: hmr, refresh: refreshCurrentRoute });
createAndMountRoute();
