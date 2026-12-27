'use strict';

export default function stripSiteBasePath(siteBasePath: any) {
  return (req: any, res: any, next: any) => {
    if (req.url.startsWith(siteBasePath)) {
      req.url = req.url.replace(siteBasePath, '') || '/';
    }
    next();
  };
}
