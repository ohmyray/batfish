import React from 'react';
import { batfishContext } from 'batfish-internal/context';
import { prefixUrl } from '@israyyo/batfish/modules/prefix-url';
import { renderAppIntoDom } from '../render/render-app-into-dom';
import { BatfishSpaApp } from '../app/components/batfish-spa-app';

const { siteBasePath, siteOrigin } = batfishContext.selectedConfig;
prefixUrl._configure(siteBasePath, siteOrigin);

const matchingRoute = batfishContext.routes[0];

matchingRoute.getPage().then((pageModule: any) => {
  renderAppIntoDom(<BatfishSpaApp pageModule={pageModule} />);
});
