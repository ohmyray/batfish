import React from 'react';
import { batfishContext } from 'batfish-internal/context';
import { renderAppIntoDom } from './render-app-into-dom.js';
import { BatfishSpaApp } from './batfish-spa-app.js';

const matchingRoute = batfishContext.routes[0];

matchingRoute.getPage().then((pageModule) => {
  renderAppIntoDom(<BatfishSpaApp pageModule={pageModule} />);
});
