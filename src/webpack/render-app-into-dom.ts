import { createRoot, hydrateRoot } from 'react-dom/client';

export function renderAppIntoDom(AppElement: any) {
  const container = document.getElementById('batfish-content');
  if (!container) return;
  if (process.env.DEV_SERVER) {
    createRoot(container).render(AppElement);
  } else {
    hydrateRoot(container, AppElement);
  }
}
