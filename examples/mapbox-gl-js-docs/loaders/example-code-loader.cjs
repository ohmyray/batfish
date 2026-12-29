'use strict';

// Turns an example HTML fragment into a raw string export. Paired with the
// `?iframe` loader below, this mirrors the two custom loaders in the
// downstream mapbox-gl-js-docs build.
module.exports = function exampleCodeLoader(source) {
  const sourceText = String(source).replace(/\r\n/g, '\n').trim();
  return `export default ${JSON.stringify(sourceText)};`;
};