import { findMatchingRoute } from '../app/routing/find-matching-route';
import { renderVueAppIntoDom } from '../render/render-vue-app-into-dom';
import { createBatfishVueRoot } from '../vue/create-vue-root';

// Vue counterpart of the standard Batfish client entry.
const rawPath = window.location.pathname;
const startingPath = /\/$/.test(rawPath) ? rawPath : rawPath + '/';
const matchingRoute = findMatchingRoute(startingPath);
matchingRoute.getPage().then(
  (pageModule: any) => {
    const root = createBatfishVueRoot({
      startingPath,
      pageModule
    });
    renderVueAppIntoDom(root.component, {
      hydrate: !process.env.DEV_SERVER && !process.env.BATFISH_STATIC_STUB
    });
  },
  (error: any) => {
    console.error('Failed to load the initial Batfish page.', error);
  }
);
