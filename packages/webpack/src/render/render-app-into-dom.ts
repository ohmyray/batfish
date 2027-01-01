import ReactDOM from 'react-dom';
import { captureServerVueIslands } from '../public/vue-island-registry';

const ROOT_KEY = '__batfishReactRoot';

function getStoredRoot(container: HTMLElement): any {
  return (container as any)[ROOT_KEY];
}

function storeRoot(container: HTMLElement, root: any): void {
  (container as any)[ROOT_KEY] = root;
}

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
    let root = getStoredRoot(container);
    if (!root) {
      root = reactDom.hydrateRoot(container, AppElement);
      storeRoot(container, root);
    } else {
      root.render(AppElement);
    }
    return;
  }
  if (reactDom.createRoot) {
    let root = getStoredRoot(container);
    if (!root) {
      root = reactDom.createRoot(container);
      storeRoot(container, root);
    }
    root.render(AppElement);
    return;
  }
  const render =
    hydrate && reactDom.hydrate ? reactDom.hydrate : reactDom.render;
  render(AppElement, container);
}
