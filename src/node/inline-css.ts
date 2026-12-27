'use strict';

import path from 'path';
import globby from 'globby';
import workerFarm from 'worker-farm';
const workers = workerFarm(require.resolve('./inline-css-worker'));
import wrapError from './wrap-error';
import errorTypes from './error-types';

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
// The pages are divided up according to the number of cpus available,
// then each group of pages is processed by a child process.
// Returned Promise resolves when all the inlining is complete.
function inlineCss(htmlRoot: any, cssPath: any, options: BatfishOptions) {
  const { onNotification, verbose } = options;
  // This number is determined below, after the glob is analyzed.
  let totalHtmlFiles: number;
  let processesStarted = 0;
  // Accumulate errors and log them all at the end.
  const processPage = (htmlPath: any) => {
    processesStarted += 1;
    const isLastChunk = processesStarted === totalHtmlFiles;
    return new Promise<void>((resolve: any, reject: (reason?: any) => void) => {
      if (verbose) {
        onNotification?.(`Inline CSS for ${htmlPath}.`);
      }
      workers(htmlPath, cssPath, (error: any, output: any) => {
        if (isLastChunk) {
          workerFarm.end(workers);
        }
        if (error) {
          return reject(error);
        }
        if (output && verbose) {
          onNotification?.(output);
        }
        resolve();
      });
    });
  };

  const pagesGlob = path.join(htmlRoot, '**/*.html');

  return globby(pagesGlob)
    .then((htmlPaths: any) => {
      totalHtmlFiles = htmlPaths.length;
      return Promise.all(htmlPaths.map(processPage));
    })
    .then(
      () => {},
      (error: any) => {
        throw reTypeError(error);
      }
    );
}

export default inlineCss;
