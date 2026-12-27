'use strict';

import inlineCssPage from './inline-css-page';

// A worker script invoked by inline-css.js
function inlineCssWorker(
  htmlPath: any,
  cssPath: any,
  cssContent: string,
  minified: boolean,
  callback: any
) {
  inlineCssPage(htmlPath, cssPath, cssContent, minified).then(
    () => {
      callback();
    },
    (error: any) => {
      callback(error);
    }
  );
}

export default inlineCssWorker;
