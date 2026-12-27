declare module 'batfish-internal/context' {
  export const batfishContext: {
    selectedConfig: {
      siteBasePath: string;
      siteOrigin: string;
      hijackLinks: boolean;
      manageScrollRestoration: boolean;
    };
    routes: any[];
    notFoundRoute: any;
  };
}

declare module 'batfish-internal/application-wrapper' {
  import type { ComponentType } from 'react';
  const ApplicationWrapper: ComponentType<any>;
  export default ApplicationWrapper;
}
