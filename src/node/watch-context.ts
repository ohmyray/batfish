'use strict';

import chokidar from 'chokidar';
import writeContextModule from './write-context-module';
import constants from './constants';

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
  let inFlight = false;
  let pending = false;
  const rebuildPages = () => {
    if (inFlight) {
      pending = true;
      return;
    }
    inFlight = true;
    writeContextModule(batfishConfig)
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
