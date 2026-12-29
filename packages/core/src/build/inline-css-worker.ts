'use strict';

import { parentPort, workerData } from 'worker_threads';
import postcss from 'postcss';
import { createCssHtmlFilter } from '../config/postcss-html-filter';
import inlineCssPage from './inline-css-page';

type InlineCssWorkerData = {
  htmlPaths: string[];
  cssPath: string;
  cssContent: string;
  minified: boolean;
};

const PAGE_BATCH_SIZE = 32;

// A worker script invoked by inline-css.js
async function inlineCssWorker() {
  const { htmlPaths, cssPath, cssContent, minified } =
    workerData as InlineCssWorkerData;
  const cssRoot = postcss.parse(cssContent, { from: cssPath });
  const filterCss = createCssHtmlFilter(cssRoot, { cssPath });
  // Overlap file reads/writes for a batch of pages; filtering itself runs
  // synchronously in this worker.
  for (let i = 0; i < htmlPaths.length; i += PAGE_BATCH_SIZE) {
    await Promise.all(
      htmlPaths
        .slice(i, i + PAGE_BATCH_SIZE)
        .map((htmlPath) =>
          inlineCssPage(htmlPath, cssPath, filterCss, minified)
        )
    );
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
