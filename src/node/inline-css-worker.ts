'use strict';

import { parentPort, workerData } from 'worker_threads';
import postcss from 'postcss';
import inlineCssPage from './inline-css-page';

type InlineCssWorkerData = {
  htmlPaths: string[];
  cssPath: string;
  cssContent: string;
  minified: boolean;
};

// A worker script invoked by inline-css.js
async function inlineCssWorker() {
  const { htmlPaths, cssPath, cssContent, minified } =
    workerData as InlineCssWorkerData;
  const cssRoot = postcss.parse(cssContent, { from: cssPath });
  for (const htmlPath of htmlPaths) {
    await inlineCssPage(htmlPath, cssPath, cssRoot, minified);
  }
}

if (parentPort) {
  inlineCssWorker().then(
    () => {
      parentPort?.postMessage({ ok: true });
    },
    (error: any) => {
      parentPort?.postMessage({
        error: {
          name: error && error.name,
          message: error && error.message,
          stack: error && error.stack
        }
      });
    }
  );
}
