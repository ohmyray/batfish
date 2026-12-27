'use strict';

import cpy from 'cpy';
import del from 'del';
import chokidar from 'chokidar';
import appendTaskTime from './append-task-time';
import now from './now';

function getNonPageFileGlob(batfishConfig: BatfishConfig) {
  // Don't copy pages files, which are already incorporated into
  // the build in other ways.
  let glob = ['**/*.*', '!**/*.js', '!**/*.md'];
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

function copy(batfishConfig: BatfishConfig) {
  const nonPageFileGlob = getNonPageFileGlob(batfishConfig);
  return cpy(nonPageFileGlob, batfishConfig.outputDirectory, {
    cwd: batfishConfig.pagesDirectory,
    parents: true
  });
}

function watch(batfishConfig: BatfishConfig, options: BatfishWatcherOptions) {
  const { onError, onNotification } = options;

  const nonPageFileGlob = getNonPageFileGlob(batfishConfig);

  const watcher = chokidar.watch(nonPageFileGlob, {
    ignoreInitial: true,
    cwd: batfishConfig.pagesDirectory
  });

  const handleChangeAdd = (filename: string) => {
    const startTime = now();
    cpy(filename, batfishConfig.outputDirectory, {
      parents: true,
      cwd: batfishConfig.pagesDirectory
    }).then(() => {
      if (onNotification !== undefined) {
        onNotification(appendTaskTime(`${filename} copied`, startTime));
      }
    }, onError);
  };

  const handleUnlink = (filename: string) => {
    const startTime = now();
    del(filename, { cwd: batfishConfig.outputDirectory }).then(() => {
      if (onNotification !== undefined) {
        onNotification(appendTaskTime(`${filename} deleted`, startTime));
      }
    }, onError);
  };

  watcher.on('change', handleChangeAdd);
  watcher.on('add', handleChangeAdd);
  watcher.on('unlink', handleUnlink);
  watcher.on('error', onError);
}

export default { copy, watch };
