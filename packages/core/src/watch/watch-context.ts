'use strict';
import type {
  BatfishConfig,
  BatfishErrorHandler,
  BatfishOptions
} from '@israyyo/batfish-types';

import chokidar from 'chokidar';
import { createPagesDataCache } from '../build/get-pages-data';
import type { PageModuleContentCache } from '../build/write-page-module';
import writeContextModule from '../build/write-context-module';
import constants from '../shared/constants';

const AWAIT_WRITE_FINISH = {
  stabilityThreshold: 100,
  pollInterval: 20
};

// Rebuild the context module when there are changes that would require that.
function watchContext(
  batfishConfig: BatfishConfig,
  options: BatfishOptions & { onError: BatfishErrorHandler }
) {
  const pageWatcher = chokidar.watch(`**/*.${constants.PAGE_EXT_GLOB}`, {
    ignoreInitial: true,
    cwd: batfishConfig.pagesDirectory,
    awaitWriteFinish: AWAIT_WRITE_FINISH
  });
  // Reuse per-file page metadata and generated page modules between watch
  // rebuilds, so changing one page doesn't re-read and re-parse every page.
  const pagesDataCache = createPagesDataCache();
  const pageModuleCache: PageModuleContentCache = new Map();
  let inFlight = false;
  let pending = false;
  const rebuildPages = () => {
    if (inFlight) {
      pending = true;
      return;
    }
    inFlight = true;
    writeContextModule(batfishConfig, {
      pagesDataCache,
      pageModuleCache
    })
      .catch(options.onError)
      .then(() => {
        inFlight = false;
        if (pending) {
          pending = false;
          rebuildPages();
        }
      });
  };
  pageWatcher.on('change', rebuildPages);
  pageWatcher.on('unlink', rebuildPages);
  pageWatcher.on('add', rebuildPages);
  pageWatcher.on('error', options.onError);

  return () => {
    if (typeof pageWatcher.close === 'function') {
      pageWatcher.close();
    }
  };
}

export default watchContext;
