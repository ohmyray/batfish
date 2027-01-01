import type {
  BatfishConfig,
  BatfishErrorHandler,
  BatfishOptions
} from '@israyyo/batfish-types';

import chokidar from 'chokidar';
import path from 'path';
import { createPagesDataCache } from '../build/pages/get-pages-data';
import type { PageModuleContentCache } from '../build/pages/write-page-module';
import writeContextModule from '../build/pages/write-context-module';
import type { WriteContextModuleOptions } from '../build/pages/write-context-module';
import { getPageExtGlob } from '@israyyo/batfish-types';

export interface WatchContextContentProvider {
  writeContextModule(
    config: BatfishConfig,
    options?: WriteContextModuleOptions
  ): Promise<string>;
}

const AWAIT_WRITE_FINISH = {
  stabilityThreshold: 100,
  pollInterval: 20
};

export interface WatchContextOptions extends BatfishOptions {
  onError: BatfishErrorHandler;
}

// Rebuild the context module when there are changes that would require that.
function watchContext(
  batfishConfig: BatfishConfig,
  options: WatchContextOptions,
  content?: WatchContextContentProvider
) {
  const pageWatcher = chokidar.watch(
    `**/*.${getPageExtGlob(batfishConfig.framework)}`,
    {
      ignoreInitial: true,
      cwd: batfishConfig.srcDir,
      awaitWriteFinish: AWAIT_WRITE_FINISH
    }
  );
  // Reuse per-file page metadata and generated page modules between watch
  // rebuilds, so changing one page doesn't re-read and re-parse every page.
  const pagesDataCache = content ? undefined : createPagesDataCache();
  const pageModuleCache: PageModuleContentCache | undefined = content
    ? undefined
    : new Map();
  let inFlight = false;
  let pendingFullRescan = false;
  const pendingChangedFiles = new Set<string>();
  const rebuildPages = (filename?: string) => {
    if (typeof filename === 'string' && filename) {
      pendingChangedFiles.add(path.resolve(batfishConfig.srcDir, filename));
    } else {
      // Calls without a filename (including manual triggers) must rescan
      // every page so callers never rely on a stale cache.
      pendingFullRescan = true;
    }
    if (inFlight) return;
    inFlight = true;
    const fullRescan = pendingFullRescan;
    const changedFiles = Array.from(pendingChangedFiles);
    pendingFullRescan = false;
    pendingChangedFiles.clear();
    const writeOptions: WriteContextModuleOptions = {};
    if (!content) {
      writeOptions.pagesDataCache = pagesDataCache;
      writeOptions.pageModuleCache = pageModuleCache;
    }
    if (!fullRescan) {
      writeOptions.changedPageFiles = changedFiles;
    }
    const writeOperation = content
      ? content.writeContextModule(batfishConfig, writeOptions)
      : writeContextModule(batfishConfig, writeOptions);
    writeOperation.catch(options.onError).then(() => {
      inFlight = false;
      if (pendingFullRescan || pendingChangedFiles.size > 0) {
        rebuildPages();
      }
    });
  };
  pageWatcher.on('change', (filename: string) => {
    rebuildPages(filename);
  });
  pageWatcher.on('unlink', (filename: string) => {
    rebuildPages(filename);
  });
  pageWatcher.on('add', (filename: string) => {
    rebuildPages(filename);
  });
  pageWatcher.on('error', options.onError);

  return () => {
    if (typeof pageWatcher.close === 'function') {
      pageWatcher.close();
    }
  };
}

export default watchContext;
