import React from 'react';
import { findMatchingRoute } from '../app/routing/find-matching-route';
import { renderAppIntoDom } from '../render/render-app-into-dom';
import { BatfishApp } from '../app/components/batfish-app';
import { setupBatfishHmr } from '../render/hmr-client';

// The initialization of any Batfish app.
// Get the current page and render it, wrapped in the user's ApplicationWrapper
// component.

function getStartingPath(): string {
  const rawPath = window.location.pathname;
  return /\/$/.test(rawPath) ? rawPath : rawPath + '/';
}

function loadCurrentRoute() {
  const startingPath = getStartingPath();
  const matchingRoute = findMatchingRoute(startingPath);
  return Promise.resolve(matchingRoute.getPage()).then(
    (pageModule: any) => {
      renderAppIntoDom(
        <BatfishApp startingPath={startingPath} pageModule={pageModule} />
      );
    },
    (error: any) => {
      console.error('Failed to load the initial Batfish page.', error);
    }
  );
}

// @ts-ignore Rspack provides import.meta.webpackHot in development HMR builds.
const hmr = import.meta.webpackHot as any;
if (hmr) {
  hmr.accept();
}
setupBatfishHmr({ hot: hmr, refresh: loadCurrentRoute });
loadCurrentRoute();
