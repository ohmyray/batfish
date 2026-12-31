import { batfishContext } from 'batfish-internal/context';
import { renderVueAppIntoDom } from '../render/render-vue-app-into-dom';
import { createBatfishVueRoot } from '../vue/create-vue-root';

const matchingRoute = batfishContext.routes[0];
matchingRoute.getPage().then((pageModule: any) => {
  const root = createBatfishVueRoot({
    pageModule,
    spa: true
  });
  renderVueAppIntoDom(root.component, { hydrate: false });
});
