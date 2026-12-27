'use strict';

import chokidar from 'chokidar';
import writeContextModule from './write-context-module';
import constants from './constants';

// Rebuild the context module when there are changes that would require that.
function watchContext(batfishConfig: BatfishConfig, options: BatfishOptions & { onError: BatfishErrorHandler }) {
  const pageWatcher = chokidar.watch(`**/*.${constants.PAGE_EXT_GLOB}`, {
    ignoreInitial: true,
    cwd: batfishConfig.pagesDirectory
  });
  const rebuildPages = () => {
    writeContextModule(batfishConfig).catch(options.onError);
  };
  pageWatcher.on('change', rebuildPages);
  pageWatcher.on('unlink', rebuildPages);
  pageWatcher.on('add', rebuildPages);
  pageWatcher.on('error', options.onError);
}

export default watchContext;
