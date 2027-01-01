import React from 'react';
import { batfishContext } from 'batfish-internal/context';
import { prefixUrl } from '@israyyo/batfish/modules/prefix-url';
import { renderAppIntoDom } from '../render/render-app-into-dom';
import { BatfishSpaApp } from '../app/components/batfish-spa-app';
import { setupBatfishHmr } from '../render/hmr-client';

const { base, origin } = batfishContext.selectedConfig;
prefixUrl._configure(base, origin);

function loadCurrentRoute() {
  const matchingRoute = batfishContext.routes[0];
  return Promise.resolve(matchingRoute.getPage()).then((pageModule: any) => {
    renderAppIntoDom(<BatfishSpaApp pageModule={pageModule} />);
  });
}

// @ts-ignore Rspack provides import.meta.webpackHot in development HMR builds.
const hmr = import.meta.webpackHot as any;
if (hmr) {
  hmr.accept();
}
setupBatfishHmr({ hot: hmr, refresh: loadCurrentRoute });
loadCurrentRoute();
