'use strict';

const path = require('path');

const rootPattern = path
  .join(__dirname, '../..')
  .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  .replace(/^([A-Za-z]):/, '[A-Za-z]:')
  .replace(/\\\\/g, '\\\\{1,4}');
const rootRegExp = new RegExp(rootPattern, 'gi');
const rootTestRegExp = new RegExp(rootPattern, 'i');

function normalize(value: string) {
  rootRegExp.lastIndex = 0;
  return value.replace(rootRegExp, '<PROJECT_ROOT>');
}

// Normalize project paths in snapshots, including escaped and RegExp forms.
module.exports = {
  print: (value: any, serialize: any) => {
    if (value instanceof RegExp) {
      return `/${normalize(value.source)}/${value.flags}`;
    }
    return serialize(normalize(value));
  },
  test: (value: any) => {
    if (typeof value === 'string') return rootTestRegExp.test(value);
    if (value instanceof RegExp) return rootTestRegExp.test(value.source);
    return false;
  }
};
