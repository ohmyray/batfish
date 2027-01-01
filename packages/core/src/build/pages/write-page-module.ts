import type { BatfishConfig, BatfishPageData } from '@israyyo/batfish-types';

import fs from 'node:fs';
import path from 'path';
import pTry from 'p-try';
import writeFileIfChanged from '../../shared/fs/write-file-if-changed';
import { normalizePath } from '../../shared/utils/normalize-path';

export type PageModuleContentCache = Map<string, string>;

// Create a JS module for a page, which will be written to the file system.
// It requires the page's component and includes the page's injected data.
// This is the module that will by built into an async bundle by Webpack,
// loaded when the page is requested by Router.
// Return Promise resolves with the absolute path to the written module.
function writePageModule(
  batfishConfig: BatfishConfig,
  pageData: BatfishPageData,
  contentCache?: PageModuleContentCache,
  version?: string
) {
  return pTry(() => {
    const pageFileName =
      pageData.path === '/'
        ? '_.js'
        : pageData.path.slice(0, -1).replace(/\//g, '_') + '.js';
    const filePath = path.join(batfishConfig.cacheDir, pageFileName);

    const pageFrontMatter = pageData.frontMatter;
    const props = {
      frontMatter: pageFrontMatter
    };

    const modulePath = normalizePath(pageData.filePath);
    const importPath = version
      ? `${modulePath}?batfish-watch=${encodeURIComponent(version)}`
      : modulePath;
    const content = `
      import PageModule from ${JSON.stringify(importPath)};
      const Page = PageModule.default || PageModule;
      export const component = Page;
      export const props = ${JSON.stringify(props, null, 2)};
    `;

    // The temporary directory may have been cleared while the cache survived.
    if (contentCache?.get(filePath) === content && fs.existsSync(filePath)) {
      return Promise.resolve(filePath);
    }
    return writeFileIfChanged(filePath, content).then(() => {
      if (contentCache) contentCache.set(filePath, content);
      return filePath;
    });
  });
}

export default writePageModule;
