export default function getEnvBrowserslist(
  prodBrowserslist: any,
  devBrowsers: any,
  isProduction: any
) {
  if (devBrowsers === false || isProduction) {
    return prodBrowserslist;
  }
  return devBrowsers;
}
