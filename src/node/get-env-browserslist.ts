'use strict';

export default function getEnvBrowserslist(
  prodBrowserslist: any,
  devBrowserslist: any,
  isProduction: any
) {
  if (devBrowserslist === false || isProduction) {
    return prodBrowserslist;
  }
  return devBrowserslist;
}
