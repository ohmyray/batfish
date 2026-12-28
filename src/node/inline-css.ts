'use strict';

import fs from 'fs';
import os from 'os';
import path from 'path';
import postcss from 'postcss';
import globby from 'globby';
import pify from 'pify';
import { Worker } from 'worker_threads';
import wrapError from './wrap-error';
import errorTypes from './error-types';
import inlineCssPage from './inline-css-page';

// Starting a worker pool costs tens of milliseconds in every thread (module
// loading and postcss/cheerio initialization). Sites with up to 16 pages are
// faster in-process.
const IN_PROCESS_PAGE_THRESHOLD = 16;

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
  // Keep at least a few pages per worker so startup cost is amortized.
  const workerCount = Math.min(
    os.cpus().length,
    Math.max(1, Math.ceil(htmlPaths.length / 6))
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
function inlineCss(htmlRoot: any, cssPath: any, options: BatfishOptions) {
  const { onNotification, verbose, minified } = options;
  // fast-glob treats backslashes as escapes on Windows.
  const pagesGlob = '**/*.html';

  const notifyPage = (htmlPath: any) => {
    if (verbose) {
      onNotification?.(`Inline CSS for ${htmlPath}.`);
    }
  };

  // Read CSS once instead of once per HTML page in every worker.
  return Promise.all([
    globby(pagesGlob, { cwd: htmlRoot, absolute: true }),
    pify(fs.readFile)(cssPath, 'utf8')
  ]).then(([foundHtmlPaths, cssContent]: [any, string]) => {
    // globby returns POSIX separators even on Windows; normalize so emitted
    // notification paths use the platform's native separators.
    const htmlPaths = foundHtmlPaths.map((htmlPath: string) =>
      path.normalize(htmlPath)
    );
    if (htmlPaths.length <= IN_PROCESS_PAGE_THRESHOLD) {
      const cssRoot = postcss.parse(cssContent, { from: cssPath });
      return Promise.all(
        htmlPaths.map((htmlPath: any) => {
          notifyPage(htmlPath);
          return inlineCssPage(htmlPath, cssPath, cssRoot, Boolean(minified));
        })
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
