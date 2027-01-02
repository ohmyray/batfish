import fs from 'node:fs';
import path from 'node:path';

const MAX_STYLESHEET_DEPENDENCIES = 200;

function isCssWhitespace(char: string): boolean {
  return (
    char === ' ' ||
    char === '\t' ||
    char === '\n' ||
    char === '\r' ||
    char === '\f'
  );
}

function readCssEscape(
  css: string,
  index: number
): { value: string; next: number } {
  // `index` points at the character after the backslash.
  const char = css[index];
  if (char === undefined) return { value: '', next: index };
  if (char === '\n') return { value: '', next: index + 1 };
  if (char === '\r') {
    return { value: '', next: css[index + 1] === '\n' ? index + 2 : index + 1 };
  }
  const hexMatch = /^[0-9a-fA-F]{1,6}/.exec(css.slice(index));
  if (hexMatch) {
    const codePoint = parseInt(hexMatch[0], 16);
    let next = index + hexMatch[0].length;
    if (next < css.length && isCssWhitespace(css[next])) {
      if (css[next] === '\r' && css[next + 1] === '\n') {
        next += 2;
      } else {
        next += 1;
      }
    }
    return {
      value:
        codePoint > 0 && codePoint <= 0x10ffff
          ? String.fromCodePoint(codePoint)
          : '\uFFFD',
      next
    };
  }
  return { value: char, next: index + 1 };
}

function readCssString(
  css: string,
  start: number
): { value: string; next: number } | undefined {
  const quote = css[start];
  if (quote !== '"' && quote !== "'") return undefined;
  let value = '';
  let index = start + 1;
  while (index < css.length) {
    const char = css[index];
    if (char === '\\') {
      const escape = readCssEscape(css, index + 1);
      value += escape.value;
      index = escape.next;
      continue;
    }
    if (char === quote) {
      return { value, next: index + 1 };
    }
    value += char;
    index += 1;
  }
  return undefined;
}

function unescapeCssValue(value: string): string {
  let result = '';
  let index = 0;
  while (index < value.length) {
    if (value[index] === '\\') {
      const escape = readCssEscape(value, index + 1);
      result += escape.value;
      index = escape.next;
      continue;
    }
    result += value[index];
    index += 1;
  }
  return result;
}

function parseImportSpecifier(params: string): string | undefined {
  let index = 0;
  while (index < params.length && isCssWhitespace(params[index])) index += 1;
  const first = params[index];
  if (first === '"' || first === "'") {
    const parsed = readCssString(params, index);
    return parsed && parsed.value ? parsed.value : undefined;
  }
  if (!/^url\s*\(/i.test(params.slice(index))) return undefined;
  const open = params.indexOf('(', index);
  if (open === -1) return undefined;
  index = open + 1;
  while (index < params.length && isCssWhitespace(params[index])) index += 1;
  if (params[index] === '"' || params[index] === "'") {
    const parsed = readCssString(params, index);
    return parsed && parsed.value ? parsed.value : undefined;
  }
  let value = '';
  while (index < params.length) {
    const char = params[index];
    if (char === '\\') {
      value += '\\';
      if (index + 1 < params.length) value += params[index + 1];
      index += 2;
      continue;
    }
    if (char === ')') break;
    value += char;
    index += 1;
  }
  const trimmed = value.trim();
  return trimmed ? unescapeCssValue(trimmed) : undefined;
}

/**
 * Extract local specifiers from CSS `@import` rules without requiring a full
 * PostCSS parse, so the watch mode dependency scan also works while a source
 * file is temporarily invalid.
 */
export function extractCssImportSpecifiers(css: string): string[] {
  const specifiers: string[] = [];
  let index = 0;
  while (index < css.length) {
    const char = css[index];
    if (char === '/' && css[index + 1] === '*') {
      const end = css.indexOf('*/', index + 2);
      index = end === -1 ? css.length : end + 2;
      continue;
    }
    if (char === '"' || char === "'") {
      const parsed = readCssString(css, index);
      index = parsed ? parsed.next : css.length;
      continue;
    }
    if (
      char === '@' &&
      css.slice(index + 1, index + 7).toLowerCase() === 'import' &&
      (index + 7 >= css.length || !/[a-zA-Z0-9_-]/.test(css[index + 7]))
    ) {
      let cursor = index + 7;
      let params = '';
      let parenDepth = 0;
      while (cursor < css.length) {
        const current = css[cursor];
        if (current === '/' && css[cursor + 1] === '*') {
          const end = css.indexOf('*/', cursor + 2);
          cursor = end === -1 ? css.length : end + 2;
          continue;
        }
        if (current === '"' || current === "'") {
          const parsed = readCssString(css, cursor);
          if (parsed) {
            params += css.slice(cursor, parsed.next);
            cursor = parsed.next;
            continue;
          }
        }
        if (current === '(') {
          parenDepth += 1;
        } else if (current === ')' && parenDepth > 0) {
          parenDepth -= 1;
        } else if ((current === ';' || current === '{') && parenDepth === 0) {
          break;
        }
        params += current;
        cursor += 1;
      }
      const specifier = parseImportSpecifier(params);
      if (specifier && !specifiers.includes(specifier)) {
        specifiers.push(specifier);
      }
      index = cursor;
      continue;
    }
    index += 1;
  }
  return specifiers;
}

export function resolveStylesheetImport(
  fromFile: string,
  specifier: string
): string | undefined {
  const trimmed = specifier.trim();
  if (
    !trimmed ||
    /^(?:[a-z][a-z\d+\-.]*:|\/\/|#)/i.test(trimmed) ||
    /^[\\/]/.test(trimmed)
  ) {
    return undefined;
  }
  const withoutSuffix = trimmed.replace(/[?#].*$/, '');
  if (!withoutSuffix) return undefined;
  let decoded = withoutSuffix;
  try {
    decoded = decodeURIComponent(withoutSuffix);
  } catch {}
  return path.resolve(path.dirname(path.resolve(fromFile)), decoded);
}

/**
 * Recursively collect local stylesheet files referenced through `@import`.
 * Missing local targets are included so the watcher can start watching their
 * parent directory and pick them up when they are created.
 */
export function collectStylesheetDependencies(roots: string[]): string[] {
  const dependencies = new Set<string>();
  const visited = new Set<string>();
  const visit = (filename: string) => {
    if (visited.size >= MAX_STYLESHEET_DEPENDENCIES) return;
    const resolvedFile = path.resolve(filename);
    if (visited.has(resolvedFile)) return;
    visited.add(resolvedFile);
    let css: string;
    try {
      css = fs.readFileSync(resolvedFile, 'utf8');
    } catch {
      return;
    }
    for (const specifier of extractCssImportSpecifiers(css)) {
      const dependency = resolveStylesheetImport(resolvedFile, specifier);
      if (!dependency) continue;
      const resolvedDependency = path.resolve(dependency);
      dependencies.add(resolvedDependency);
      visit(resolvedDependency);
    }
  };
  for (const root of roots) visit(root);
  return [...dependencies];
}
