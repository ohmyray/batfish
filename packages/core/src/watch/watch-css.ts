import type {
  BatfishConfig,
  BatfishDevCompileError,
  BatfishWatcherOptions
} from '@israyyo/batfish-types';

import chokidar from 'chokidar';
import appendTaskTime from '../shared/time/append-task-time';
import compileStylesheets from '../build/css/compile-stylesheets';
import now from '../shared/time/now';
import { isEmpty } from '../shared/utils/helpers';
import { extractStyleCompileErrors } from './extract-compile-errors';

function flattenStylesheets(styles: BatfishConfig['styles']): string[] {
  return styles.flatMap((stylesheet) =>
    Array.isArray(stylesheet) ? flattenStylesheets(stylesheet) : [stylesheet]
  );
}

const AWAIT_WRITE_FINISH = {
  stabilityThreshold: 100,
  pollInterval: 20
};

export interface WatchCssDependencies {
  compile?: (
    config: BatfishConfig,
    outDir?: string,
    cache?: Map<string, any>
  ) => Promise<string | undefined>;
  handleStyleErrors?: (errors: BatfishDevCompileError[]) => void;
}

function watchCss(
  batfishConfig: BatfishConfig,
  options: BatfishWatcherOptions,
  dependencies?: WatchCssDependencies
) {
  const { onError, onNotification, onReload } = options;
  const compile = dependencies?.compile
    ? dependencies.compile
    : (config: BatfishConfig, outDir?: string, cache?: Map<string, any>) =>
        compileStylesheets(config, outDir, cache);
  if (isEmpty(batfishConfig.styles)) return;

  // Chokidar cannot watch remote URLs.
  const localStylesheets = flattenStylesheets(batfishConfig.styles).filter(
    (stylesheet) => !/^https?:\/\//i.test(stylesheet)
  );
  if (isEmpty(localStylesheets)) return;

  const cssWatcher = chokidar.watch(localStylesheets, {
    awaitWriteFinish: AWAIT_WRITE_FINISH
  });
  const stylesheetCache = new Map();
  let inFlight = false;
  let pending = false;
  let styleErrorActive = false;
  const reportStyleErrors = (errors: BatfishDevCompileError[]) => {
    if (dependencies?.handleStyleErrors) {
      dependencies.handleStyleErrors(errors);
    } else if (onReload) {
      onReload({ type: 'overlay', errors });
    }
  };
  const recompile = () => {
    if (inFlight) {
      pending = true;
      return;
    }
    inFlight = true;
    const startTime = now();
    compile(batfishConfig, undefined, stylesheetCache).then(
      () => {
        inFlight = false;
        if (styleErrorActive) {
          styleErrorActive = false;
          reportStyleErrors([]);
        }
        if (onNotification !== undefined) {
          onNotification(appendTaskTime('CSS compiled', startTime));
        }
        if (onReload) {
          onReload({ type: 'css' });
        }
        if (pending) {
          pending = false;
          recompile();
        }
      },
      (error: any) => {
        inFlight = false;
        styleErrorActive = true;
        onError(error);
        reportStyleErrors(extractStyleCompileErrors(error));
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
