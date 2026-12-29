'use strict';
import type { BatfishOptions } from '@israyyo/batfish-types';

import fs from 'fs';
import os from 'os';
import path from 'path';
import postcss from 'postcss';
import walkFiles from '../shared/walk-files';
import mapWithConcurrency, {
  DEFAULT_IO_CONCURRENCY
} from '../shared/map-with-concurrency';
import pify from 'pify';
import { Worker } from 'worker_threads';
import wrapError from '../shared/wrap-error';
import errorTypes from '../shared/error-types';
import { createCssHtmlFilter } from '../config/postcss-html-filter';
import inlineCssPage from './inline-css-page';

// Starting a worker pool costs tens of milliseconds per thread (module
// loading and postcss/htmlparser2 initialization). With the lightweight page
// filter, a large range of sites is faster in a single process; only switch to
// workers once the pages and stylesheet are heavy enough to amortize startup.
const MIN_CSS_SIZE_FOR_WORK_ESTIMATE = 24 * 1024;
const IN_PROCESS_WORK_BUDGET = 800 * MIN_CSS_SIZE_FOR_WORK_ESTIMATE;
const MAX_WORKERS = 4;

// When errors emerge from a worker, they retain their name but lose their
// prototype chain.
function reTypeError(error: any) {
  if (error && error.name === 'CssCompilationError') {
    return wrapError(error, errorTypes.CssCompilationError, {
      originalError: error
    });
  }
  return error;
}

function inlineCssWithWorkers(
  htmlPaths: string[],
  cssPath: string,
  cssContent: string,
  minified: boolean
) {
  // Keep enough pages per worker so startup cost is amortized.
  const workerCount = Math.min(
    os.cpus().length,
    MAX_WORKERS,
    Math.max(2, Math.ceil(htmlPaths.length / 300))
  );
  const buckets: string[][] = Array.from({ length: workerCount }, () => []);
  htmlPaths.forEach((htmlPath, index) => {
    buckets[index % workerCount].push(htmlPath);
  });

  const workers: Worker[] = [];
  const workerPromises = buckets.map((workerHtmlPaths) => {
    return new Promise<void>((resolve, reject) => {
      const worker = new Worker(require.resolve('./inline-css-worker'), {
        workerData: {
          htmlPaths: workerHtmlPaths,
          cssPath,
          cssContent,
          minified
        }
      });
      workers.push(worker);
      let settled = false;
      worker.on('message', (message: any) => {
        if (settled) return;
        settled = true;
        if (message && message.error) {
          const serialized = message.error;
          const error: any = new Error(
            serialized.message || 'Inline CSS worker failed'
          );
          error.name = serialized.name || 'Error';
          if (serialized.stack) error.stack = serialized.stack;
          reject(reTypeError(error));
          return;
        }
        resolve();
      });
      worker.on('error', (error: any) => {
        if (settled) return;
        settled = true;
        reject(reTypeError(error));
      });
      worker.on('exit', (code: number) => {
        if (settled) return;
        settled = true;
        if (code === 0) {
          resolve();
        } else {
          reject(new Error(`Inline CSS worker exited with code ${code}`));
        }
      });
    });
  });

  return Promise.all(workerPromises)
    .finally(() => {
      return Promise.all(workers.map((worker) => worker.terminate())).then(
        () => {}
      );
    })
    .then(() => {});
}

// Inline CSS in static HTML pages.
// Small numbers of pages are processed in-process; larger sites are divided
// up according to the number of cpus available and processed by worker threads.
// Returned Promise resolves when all the inlining is complete.
function inlineCss(
  htmlRoot: any,
  cssPath: any,
  options: BatfishOptions & { onlyFiles?: string[] }
) {
  const { onNotification, verbose, minified, onlyFiles } = options;
  const notifyPage = (htmlPath: any) => {
    if (verbose) {
      onNotification?.(`Inline CSS for ${htmlPath}.`);
    }
  };

  if (Array.isArray(onlyFiles) && onlyFiles.length === 0) {
    return Promise.resolve();
  }

  // Read CSS once instead of once per HTML page in every worker.
  const htmlPathsPromise: Promise<string[]> = Array.isArray(onlyFiles)
    ? Promise.resolve(
        onlyFiles.map((filePath) =>
          path.normalize(path.resolve(htmlRoot, filePath))
        )
      )
    : walkFiles(htmlRoot, {
        filter: ({ relativePath }) => relativePath.endsWith('.html')
      }).then((foundHtmlPaths: string[]) =>
        foundHtmlPaths.map((relativePath: string) =>
          path.normalize(path.resolve(htmlRoot, relativePath))
        )
      );
  return Promise.all([
    htmlPathsPromise,
    pify(fs.readFile)(cssPath, 'utf8')
  ]).then(([htmlPaths, cssContent]: [string[], string]) => {
    const estimatedWork =
      htmlPaths.length *
      Math.max(cssContent.length, MIN_CSS_SIZE_FOR_WORK_ESTIMATE);
    if (estimatedWork <= IN_PROCESS_WORK_BUDGET || os.cpus().length <= 1) {
      const cssRoot = postcss.parse(cssContent, { from: cssPath });
      const filterCss = createCssHtmlFilter(cssRoot, { cssPath });
      htmlPaths.forEach(notifyPage);
      return mapWithConcurrency(
        htmlPaths,
        DEFAULT_IO_CONCURRENCY,
        (htmlPath: string) =>
          inlineCssPage(htmlPath, cssPath, filterCss, Boolean(minified))
      ).then(() => {});
    }

    htmlPaths.forEach(notifyPage);
    return inlineCssWithWorkers(
      htmlPaths,
      cssPath,
      cssContent,
      Boolean(minified)
    );
  });
}

export default inlineCss;
