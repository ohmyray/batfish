'use strict';

import chokidar from 'chokidar';
import appendTaskTime from './append-task-time';
import compileStylesheets from './compile-stylesheets';
import now from './now';
import { isEmpty } from './utils';

const AWAIT_WRITE_FINISH = {
  stabilityThreshold: 100,
  pollInterval: 20
};

function watchCss(
  batfishConfig: BatfishConfig,
  options: BatfishWatcherOptions
) {
  const { onError, onNotification } = options;
  if (isEmpty(batfishConfig.stylesheets)) return;

  // Chokidar cannot watch remote URLs.
  const localStylesheets = batfishConfig.stylesheets.filter(
    (stylesheet: string) => !/^https?:\/\//i.test(stylesheet)
  );
  if (isEmpty(localStylesheets)) return;

  const cssWatcher = chokidar.watch(localStylesheets, {
    awaitWriteFinish: AWAIT_WRITE_FINISH
  });
  const stylesheetCache = new Map();
  let inFlight = false;
  let pending = false;
  const recompile = () => {
    if (inFlight) {
      pending = true;
      return;
    }
    inFlight = true;
    const startTime = now();
    compileStylesheets(batfishConfig, undefined, stylesheetCache).then(
      () => {
        inFlight = false;
        if (onNotification !== undefined) {
          onNotification(appendTaskTime('CSS compiled', startTime));
        }
        if (pending) {
          pending = false;
          recompile();
        }
      },
      (error: any) => {
        inFlight = false;
        onError(error);
        if (pending) {
          pending = false;
          recompile();
        }
      }
    );
  };
  cssWatcher.on('change', recompile);
  cssWatcher.on('add', recompile);
  cssWatcher.on('unlink', recompile);
  cssWatcher.on('error', onError);

  return () => {
    if (typeof cssWatcher.close === 'function') {
      cssWatcher.close();
    }
  };
}

export default watchCss;
