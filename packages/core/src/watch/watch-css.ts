import type {
  BatfishConfig,
  BatfishDevCompileError,
  BatfishWatcherOptions
} from '@israyyo/batfish-types';

import fs from 'node:fs';
import path from 'node:path';
import chokidar from 'chokidar';
import isGlob from 'is-glob';
import appendTaskTime from '../shared/time/append-task-time';
import compileStylesheets from '../build/css/compile-stylesheets';
import { collectStylesheetDependencies } from '../build/css/stylesheet-dependencies';
import now from '../shared/time/now';
import { isEmpty } from '../shared/utils/helpers';
import { extractStyleCompileErrors } from './extract-compile-errors';

function flattenStylesheets(styles: BatfishConfig['styles']): string[] {
  return styles.flatMap((stylesheet) =>
    Array.isArray(stylesheet) ? flattenStylesheets(stylesheet) : [stylesheet]
  );
}

function normalizeWatchPath(file: string): string {
  const resolved = path.resolve(file);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

interface CssWatchPlan {
  targets: string[];
  trackedPaths: Set<string>;
  rootPaths: Set<string>;
}

function createWatchPlan(localStylesheets: string[]): CssWatchPlan {
  const targets = new Set<string>(localStylesheets);
  const trackedPaths = new Set<string>();
  const rootPaths = new Set<string>();
  const existingRoots: string[] = [];
  for (const stylesheet of localStylesheets) {
    const key = normalizeWatchPath(stylesheet);
    trackedPaths.add(key);
    rootPaths.add(key);
    try {
      if (fs.statSync(stylesheet).isFile()) existingRoots.push(stylesheet);
    } catch {}
  }
  for (const dependency of collectStylesheetDependencies(existingRoots)) {
    trackedPaths.add(normalizeWatchPath(dependency));
    try {
      if (fs.statSync(dependency).isFile()) {
        targets.add(dependency);
        continue;
      }
    } catch {}
    const directory = path.dirname(dependency);
    try {
      if (fs.statSync(directory).isDirectory()) targets.add(directory);
    } catch {}
  }
  return { targets: [...targets], trackedPaths, rootPaths };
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

  const hasGlobRoots = localStylesheets.some((stylesheet) =>
    isGlob(stylesheet)
  );
  let watchPlan = createWatchPlan(localStylesheets);
  let currentTargets = new Set(watchPlan.targets);
  const cssWatcher = chokidar.watch(watchPlan.targets, {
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
  const refreshWatchPlan = () => {
    const nextPlan = createWatchPlan(localStylesheets);
    watchPlan = nextPlan;
    const nextTargets = new Set(nextPlan.targets);
    const added = nextPlan.targets.filter(
      (target) => !currentTargets.has(target)
    );
    const removed = [...currentTargets].filter(
      (target) => !nextTargets.has(target)
    );
    if (added.length > 0 && typeof (cssWatcher as any).add === 'function') {
      (cssWatcher as any).add(added);
    }
    if (
      removed.length > 0 &&
      typeof (cssWatcher as any).unwatch === 'function'
    ) {
      (cssWatcher as any).unwatch(removed);
    }
    currentTargets = nextTargets;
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
  const handleStylesheetEvent = (changedPath?: string) => {
    if (typeof changedPath === 'string' && changedPath.length > 0) {
      const key = normalizeWatchPath(changedPath);
      const isGlobStylesheet =
        hasGlobRoots && path.extname(changedPath).toLowerCase() === '.css';
      if (!watchPlan.trackedPaths.has(key) && !isGlobStylesheet) return;
      if (!watchPlan.rootPaths.has(key)) {
        stylesheetCache.clear();
      }
    }
    refreshWatchPlan();
    recompile();
  };
  cssWatcher.on('change', handleStylesheetEvent);
  cssWatcher.on('add', handleStylesheetEvent);
  cssWatcher.on('unlink', handleStylesheetEvent);
  cssWatcher.on('error', onError);

  return () => {
    if (typeof cssWatcher.close === 'function') {
      cssWatcher.close();
    }
  };
}

export default watchCss;
