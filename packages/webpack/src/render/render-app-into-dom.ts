import ReactDOM from 'react-dom';
import { captureServerVueIslands } from '../public/vue-island-registry';

let root: any;

export function renderAppIntoDom(AppElement: any) {
  const container = document.getElementById('batfish-content');
  if (!container) return;
  captureServerVueIslands(container);
  const reactDom: any = ReactDOM;
  const hydrate =
    !process.env.DEV_SERVER &&
    !process.env.BATFISH_SPA &&
    !process.env.BATFISH_STATIC_STUB;
  if (hydrate && reactDom.hydrateRoot) {
    if (!root) {
      root = reactDom.hydrateRoot(container, AppElement);
    } else {
      root.render(AppElement);
    }
    return;
  }
  if (reactDom.createRoot) {
    if (!root) root = reactDom.createRoot(container);
    root.render(AppElement);
    return;
  }
  const render =
    hydrate && reactDom.hydrate ? reactDom.hydrate : reactDom.render;
  render(AppElement, container);
}
