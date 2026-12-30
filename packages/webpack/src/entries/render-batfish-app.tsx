import React from 'react';
import { findMatchingRoute } from '../app/routing/find-matching-route';
import { renderAppIntoDom } from '../render/render-app-into-dom';
import { BatfishApp } from '../app/components/batfish-app';

// The initialization of any Batfish app.
// Get the current page and render it, wrapped in the user's ApplicationWrapper
// component.

const rawPath = window.location.pathname;
const startingPath = /\/$/.test(rawPath) ? rawPath : rawPath + '/';
const matchingRoute = findMatchingRoute(startingPath);
matchingRoute.getPage().then(
  (pageModule: any) => {
    renderAppIntoDom(
      <BatfishApp startingPath={startingPath} pageModule={pageModule} />
    );
  },
  (error: any) => {
    console.error('Failed to load the initial Batfish page.', error);
  }
);
