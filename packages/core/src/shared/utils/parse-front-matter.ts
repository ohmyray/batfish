import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

type FrontMatter = Record<string, any>;

function loadJsYaml(): any {
  const jsYamlModule = require('js-yaml');
  return jsYamlModule.default || jsYamlModule;
}

function loadGrayMatter(): any {
  const grayMatterModule = require('gray-matter');
  return grayMatterModule.default || grayMatterModule;
}

// Parse quoted YAML scalars conservatively. Any escape or trailing content we
// don't understand returns undefined so the full js-yaml parser handles it.
function parseDoubleQuoted(value: string): string | undefined {
  if (value[0] !== '"') return undefined;
  let index = 1;
  while (index < value.length) {
    const char = value[index];
    if (char === '\\') {
      index += 2;
      continue;
    }
    if (char === '"') break;
    index += 1;
  }
  if (index >= value.length) return undefined;
  const rest = value.slice(index + 1).trim();
  if (rest && !rest.startsWith('#')) return undefined;
  try {
    return JSON.parse(value.slice(0, index + 1));
  } catch (error) {
    return undefined;
  }
}

function parseSingleQuoted(value: string): string | undefined {
  if (value[0] !== "'") return undefined;
  let result = '';
  let index = 1;
  let closed = false;
  while (index < value.length) {
    const char = value[index];
    if (char === "'") {
      if (value[index + 1] === "'") {
        result += "'";
        index += 2;
        continue;
      }
      closed = true;
      index += 1;
      break;
    }
    result += char;
    index += 1;
  }
  if (!closed) return undefined;
  const rest = value.slice(index).trim();
  if (rest && !rest.startsWith('#')) return undefined;
  return result;
}

function isComplexPlainValue(value: string): boolean {
  if (!value) return true;
  if (/^[-?:,[\]{}#&*!|>'"%@`]/.test(value)) return true;
  if (/[,[\]{}#&*!|>%@`]/.test(value)) return true;
  if (/:\s/.test(value)) return true;
  if (value.includes('\\')) return true;
  // Dates, times, binary/octal/hex numbers, and other coercions are left to
  // js-yaml so their exact YAML 1.2 semantics stay intact.
  if (/^\d{4}-\d{1,2}-\d{1,2}(?:[Tt\s]|$)/.test(value)) return true;
  if (/^0[xob]/i.test(value)) return true;
  if (/^0\d/.test(value)) return true;
  if (value.includes('_')) return true;
  return false;
}

function parsePlainScalar(value: string): any {
  if (value === 'true' || value === 'True' || value === 'TRUE') return true;
  if (value === 'false' || value === 'False' || value === 'FALSE') return false;
  if (
    value === 'null' ||
    value === 'Null' ||
    value === 'NULL' ||
    value === '~'
  ) {
    return null;
  }
  if (/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value)) {
    return Number(value);
  }
  return value;
}

// Fast parser for the common flat `key: scalar` front matter used by most
// pages. Returning undefined delegates the input to js-yaml, which keeps full
// YAML semantics (nested objects, block scalars, flow collections, comments,
// anchors, dates, etc.) without loading js-yaml for simple pages.
function parseSimpleFrontMatter(raw: string): FrontMatter | undefined {
  const result: FrontMatter = {};
  const lines = raw.split(/\r?\n/);
  for (const line of lines) {
    if (/^\s*$/.test(line) || /^\s*#/.test(line)) continue;
    if (/^\s/.test(line)) return undefined;
    const match = /^([A-Za-z_][A-Za-z0-9_-]*):(?:[ \t]*(.*))?$/.exec(line);
    if (!match) return undefined;
    const key = match[1];
    if (Object.prototype.hasOwnProperty.call(result, key)) return undefined;
    const rawValue = (match[2] || '').trim();
    if (!rawValue) return undefined;

    let value: any;
    if (rawValue[0] === '"') {
      value = parseDoubleQuoted(rawValue);
      if (value === undefined) return undefined;
    } else if (rawValue[0] === "'") {
      value = parseSingleQuoted(rawValue);
      if (value === undefined) return undefined;
    } else if (isComplexPlainValue(rawValue)) {
      return undefined;
    } else {
      value = parsePlainScalar(rawValue);
    }
    result[key] = value;
  }
  return result;
}

function parseFrontMatter(
  content: string,
  delims: [string, string]
): FrontMatter {
  let source = content;
  if (source.charCodeAt(0) === 0xfeff) source = source.slice(1);
  const open = delims[0];
  const close = `\n${delims[1]}`;
  if (
    !source.startsWith(open) ||
    source.charAt(open.length) === open.slice(-1)
  ) {
    return {};
  }
  let matterText = source.slice(open.length);
  const newlineIndex = matterText.search(/\r?\n/);
  const languageLine =
    newlineIndex === -1 ? matterText : matterText.slice(0, newlineIndex);
  const language = languageLine.trim().toLowerCase();
  if (language && language !== 'yaml' && language !== 'yml') {
    return loadGrayMatter()(content, { delims }).data;
  }
  if (language) matterText = matterText.slice(languageLine.length);
  const closeIndex = matterText.indexOf(close);
  const raw = closeIndex === -1 ? matterText : matterText.slice(0, closeIndex);
  if (raw.replace(/^\s*#[^\n]+/gm, '').trim() === '') return {};
  const simple = parseSimpleFrontMatter(raw);
  if (simple !== undefined) return simple;
  return loadJsYaml().safeLoad(raw);
}

export default parseFrontMatter;
