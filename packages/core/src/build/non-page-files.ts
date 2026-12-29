'use strict';
import type {
  BatfishConfig,
  BatfishWatcherOptions
} from '@israyyo/batfish-types';

import fs from 'fs';
import os from 'os';
import path from 'path';
import walkFiles from '../shared/walk-files';
import loadGlobby from '../shared/load-globby';
import appendTaskTime from '../shared/append-task-time';
import { removePath } from '../shared/remove-path';
import now from '../shared/now';

// Match cpy's ignoreJunk behavior without paying its module-loading cost.
const JUNK_FILE = /^(?:\.DS_Store|Thumbs\.db|ehthumbs\.db|Desktop\.ini)$/i;
const PAGE_SOURCE_EXTENSIONS = new Set(['.js', '.jsx', '.ts', '.tsx', '.md']);

async function copyRelativeFiles(
  files: string[],
  outputDirectory: string,
  pagesDirectory: string
): Promise<void> {
  const copyable = files.filter((file) => !JUNK_FILE.test(path.basename(file)));
  if (copyable.length === 0) return;

  const concurrency = Math.min(
    copyable.length,
    Math.max(2, (os.cpus().length || 1) * 2)
  );
  let nextIndex = 0;
  const workers = Array.from({ length: concurrency }, async () => {
    while (nextIndex < copyable.length) {
      const relativePath = copyable[nextIndex++];
      const sourcePath = path.resolve(pagesDirectory, relativePath);
      const destinationPath = path.join(outputDirectory, relativePath);
      await fs.promises.mkdir(path.dirname(destinationPath), {
        recursive: true
      });
      await fs.promises.copyFile(sourcePath, destinationPath);
    }
  });
  await Promise.all(workers);
}

function getNonPageFileGlob(batfishConfig: BatfishConfig) {
  // Don't copy pages files, which are already incorporated into
  // the build in other ways.
  let glob = [
    '**/*.*',
    '!**/*.js',
    '!**/*.jsx',
    '!**/*.ts',
    '!**/*.tsx',
    '!**/*.md'
  ];
  // Copy unprocessed page files directly, unless they are ignored.
  if (batfishConfig.unprocessedPageFiles !== undefined) {
    glob = glob.concat(batfishConfig.unprocessedPageFiles);
  }
  const ignoreGlob = !batfishConfig.ignoreWithinPagesDirectory
    ? []
    : batfishConfig.ignoreWithinPagesDirectory.map((g: any) => `!${g}`);
  glob = glob.concat(ignoreGlob);
  return glob;
}

async function copy(batfishConfig: BatfishConfig) {
  const ignore = batfishConfig.ignoreWithinPagesDirectory || [];
  if (!batfishConfig.unprocessedPageFiles && ignore.length === 0) {
    const files = await walkFiles(batfishConfig.pagesDirectory, {
      filter: ({ entryName }) => {
        if (!entryName.includes('.') || JUNK_FILE.test(entryName)) return false;
        return !PAGE_SOURCE_EXTENSIONS.has(path.extname(entryName));
      }
    });
    await copyRelativeFiles(
      files,
      batfishConfig.outputDirectory,
      batfishConfig.pagesDirectory
    );
    return;
  }
  const globby = loadGlobby();
  const nonPageFiles = await globby('**/*.*', {
    cwd: batfishConfig.pagesDirectory,
    ignore: ['**/*.js', '**/*.jsx', '**/*.ts', '**/*.tsx', '**/*.md', ...ignore]
  });
  const unprocessedPageFiles = batfishConfig.unprocessedPageFiles
    ? await globby(batfishConfig.unprocessedPageFiles, {
        cwd: batfishConfig.pagesDirectory,
        ignore
      })
    : [];
  const files = Array.from(new Set([...nonPageFiles, ...unprocessedPageFiles]));
  await copyRelativeFiles(
    files,
    batfishConfig.outputDirectory,
    batfishConfig.pagesDirectory
  );
}

function watch(batfishConfig: BatfishConfig, options: BatfishWatcherOptions) {
  // Watchers only run in development, so keep their dependencies out of the
  // startup path for builds and one-shot commands.
  const chokidar = require('chokidar');
  const { onError, onNotification, onReload } = options;

  const nonPageFileGlob = getNonPageFileGlob(batfishConfig);

  const watcher = chokidar.watch(nonPageFileGlob, {
    ignoreInitial: true,
    cwd: batfishConfig.pagesDirectory,
    awaitWriteFinish: {
      stabilityThreshold: 100,
      pollInterval: 20
    }
  });

  const handleChangeAdd = (filename: string) => {
    const startTime = now();
    loadGlobby()([filename], {
      cwd: batfishConfig.pagesDirectory,
      ignore: batfishConfig.ignoreWithinPagesDirectory || []
    })
      .then((files) =>
        copyRelativeFiles(
          files,
          batfishConfig.outputDirectory,
          batfishConfig.pagesDirectory
        )
      )
      .then(() => {
        if (onNotification !== undefined) {
          onNotification(appendTaskTime(`${filename} copied`, startTime));
        }
        if (onReload) onReload({ type: 'reload', path: filename });
      }, onError);
  };

  const handleUnlink = (filename: string) => {
    const startTime = now();
    removePath(filename, { cwd: batfishConfig.outputDirectory }).then(() => {
      if (onNotification !== undefined) {
        onNotification(appendTaskTime(`${filename} deleted`, startTime));
      }
      if (onReload) onReload({ type: 'reload', path: filename });
    }, onError);
  };

  watcher.on('change', handleChangeAdd);
  watcher.on('add', handleChangeAdd);
  watcher.on('unlink', handleUnlink);
  watcher.on('error', onError);

  return () => {
    if (typeof watcher.close === 'function') {
      watcher.close();
    }
  };
}

export default { copy, watch };
