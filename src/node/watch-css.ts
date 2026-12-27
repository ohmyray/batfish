'use strict';

import _ from 'lodash';
import chokidar from 'chokidar';
import appendTaskTime from './append-task-time';
import compileStylesheets from './compile-stylesheets';
import now from './now';

function watchCss(batfishConfig: BatfishConfig, options: BatfishWatcherOptions) {
  const { onError, onNotification } = options;
  if (_.isEmpty(batfishConfig.stylesheets)) return;

  const cssWatcher = chokidar.watch(batfishConfig.stylesheets);
  cssWatcher.on('change', () => {
    let startTime = now();
    compileStylesheets(batfishConfig).then(() => {
      if (onNotification !== undefined) {
        onNotification(appendTaskTime('CSS compiled', startTime));
      }
    }, onError);
  });
  cssWatcher.on('error', onError);
}

export default watchCss;
