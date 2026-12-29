'use strict';

const fs = require('node:fs');
const path = require('node:path');

const frameCss = fs.readFileSync(
  path.join(__dirname, 'demo-frame.css'),
  'utf8'
);

// Wraps an example HTML fragment into a standalone demo page and emits it as
// an asset. The module exports the public URL that an <iframe> can point to.
module.exports = function exampleIframeLoader(source) {
  const options =
    typeof this.getOptions === 'function'
      ? this.getOptions()
      : this.query && typeof this.query === 'object'
        ? this.query
        : {};
  const basename = path
    .basename(this.resourcePath)
    .replace(/\.html$/i, '');
  const filename = `${basename}-demo.html`;
  const body = String(source).replace(/\r\n/g, '\n').trim();
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Example preview</title>
  <style>${frameCss}</style>
</head>
<body>
${body}
</body>
</html>
`;
  this.emitFile(filename, html);
  const publicPath = options.publicPath || '/assets/';
  const normalizedBase = publicPath.endsWith('/')
    ? publicPath
    : `${publicPath}/`;
  return `export default ${JSON.stringify(`${normalizedBase}${filename}`)};`;
};