'use strict';

export function stripUrlPrefix(url: string, prefix: string) {
  if (!prefix) return url;
  if (url === prefix) return '/';
  if (url.startsWith(prefix + '/')) {
    return url.slice(prefix.length) || '/';
  }
  return url;
}

export default function stripSiteBasePath(siteBasePath: string) {
  return (req: any, res: any, next: any) => {
    req.url = stripUrlPrefix(req.url, siteBasePath);
    next();
  };
}
