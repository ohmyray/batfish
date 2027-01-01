import path from 'path';
import { slash } from '../../packages/core/src/shared/utils/normalize-path';

// Snapshots use POSIX separators so they are identical on Windows and macOS.
// Project root paths are replaced with <PROJECT_ROOT>.
const rootPattern = slash(path.join(__dirname, '../..'))
  .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  .replace(/^([A-Za-z]):/, '[A-Za-z]:');
const rootRegExp = new RegExp(rootPattern, 'gi');
const rootTestRegExp = new RegExp(rootPattern, 'i');

const normalizeSeparators = slash;

// RegExp#source escapes `/` as `\/`, and Windows path separators are escaped
// as `\\`. Unescape both before matching the normalized project root.
const normalizeRegExpSource = (source: string) =>
  source.replace(/\\\//g, '/').replace(/\\\\/g, '/');

function replaceRoot(value: string) {
  rootRegExp.lastIndex = 0;
  return value.replace(rootRegExp, '<PROJECT_ROOT>');
}

function normalizeString(value: string) {
  return replaceRoot(normalizeSeparators(value)).replace(
    /^file:\/\/\/<PROJECT_ROOT>/,
    'file://<PROJECT_ROOT>'
  );
}

function normalizeRegExp(value: RegExp) {
  return `/${replaceRoot(normalizeRegExpSource(value.source))}/${value.flags}`;
}

// Normalize project paths in snapshots, including escaped and RegExp forms.
export default {
  print: (value: any, serialize: any) => {
    if (value instanceof RegExp) {
      return normalizeRegExp(value);
    }
    return serialize(normalizeString(value));
  },
  test: (value: any) => {
    if (typeof value === 'string') {
      return rootTestRegExp.test(normalizeSeparators(value));
    }
    if (value instanceof RegExp) {
      return rootTestRegExp.test(normalizeRegExpSource(value.source));
    }
    return false;
  }
};
