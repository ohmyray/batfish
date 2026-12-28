'use strict';

import fs from 'fs';
import globby from 'globby';
import pify from 'pify';
import workerFarm from 'worker-farm';
import wrapError from './wrap-error';
import errorTypes from './error-types';
import inlineCssPage from './inline-css-page';

// Starting a worker farm spawns a child process per CPU and costs several
// hundred milliseconds. Sites with up to 16 pages are faster in-process.
const IN_PROCESS_PAGE_THRESHOLD = 16;

// When errors emerge from the worker farm, they retain their name but lose
// their type.
function reTypeError(error: any) {
  if (error.name === 'CssCompilationError') {
    return wrapError(error, errorTypes.CssCompilationError, {
      originalError: error.originalError
    });
  }
  return error;
}

// Inline CSS in static HTML pages.
// Small numbers of pages are processed in-process; larger sites are divided
// up according to the number of cpus available and processed by child
// processes.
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
  ]).then(([htmlPaths, cssContent]: [any, string]) => {
    if (htmlPaths.length <= IN_PROCESS_PAGE_THRESHOLD) {
      return Promise.all(
        htmlPaths.map((htmlPath: any) => {
          notifyPage(htmlPath);
          return inlineCssPage(
            htmlPath,
            cssPath,
            cssContent,
            Boolean(minified)
          );
        })
      ).then(() => {});
    }

    const workers = workerFarm(require.resolve('./inline-css-worker'));
    return Promise.all(
      htmlPaths.map((htmlPath: any) => {
        return new Promise<void>(
          (resolve: any, reject: (reason?: any) => void) => {
            notifyPage(htmlPath);
            const done = (error: any, output: any) => {
              if (error) return reject(error);
              if (output && verbose) onNotification?.(output);
              resolve();
            };
            workers(htmlPath, cssPath, cssContent, Boolean(minified), done);
          }
        );
      })
    )
      .then(
        () => {},
        (error: any) => {
          throw reTypeError(error);
        }
      )
      .finally(() => {
        workerFarm.end(workers);
      });
  });
}

export default inlineCss;
