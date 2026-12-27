'use strict';

export default function getEnvBrowserslist(
  prodBrowserslist,
  devBrowserslist,
  isProduction
) {
  if (devBrowserslist === false || isProduction) {
    return prodBrowserslist;
  }
  return devBrowserslist;
}
