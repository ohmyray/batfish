import fs from 'node:fs';
import path from 'node:path';

const MAX_CONFIG_DEPENDENCIES = 200;
const CONFIG_DEPENDENCY_EXTENSIONS = [
  '.ts',
  '.tsx',
  '.mts',
  '.cts',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.json'
];
const CONFIG_SOURCE_EXTENSIONS = new Set([
  '.ts',
  '.tsx',
  '.mts',
  '.cts',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs'
]);

type JsToken = {
  type: 'ident' | 'string' | 'number' | 'punctuation';
  value: string;
};

function isIdentStart(char: string): boolean {
  return /[A-Za-z_$]/.test(char);
}

function isIdentPart(char: string): boolean {
  return /[A-Za-z0-9_$]/.test(char);
}

function isDigit(char: string): boolean {
  return char >= '0' && char <= '9';
}

function readQuotedString(
  source: string,
  start: number
): { value: string; next: number } {
  const quote = source[start];
  let value = '';
  let index = start + 1;
  while (index < source.length) {
    const char = source[index];
    if (char === '\\') {
      const next = source[index + 1];
      if (next === undefined) break;
      if (next === '\r') {
        index += source[index + 2] === '\n' ? 3 : 2;
        continue;
      }
      if (next === '\n') {
        index += 2;
        continue;
      }
      const escapes: Record<string, string> = {
        n: '\n',
        r: '\r',
        t: '\t',
        b: '\b',
        f: '\f',
        v: '\v',
        '0': '\0'
      };
      value += escapes[next] ?? next;
      index += 2;
      continue;
    }
    if (char === quote) {
      return { value, next: index + 1 };
    }
    value += char;
    index += 1;
  }
  return { value, next: source.length };
}

function skipTemplateExpression(source: string, start: number): number {
  let index = start;
  let depth = 1;
  while (index < source.length && depth > 0) {
    const char = source[index];
    if (char === '"' || char === "'") {
      index = readQuotedString(source, index).next;
      continue;
    }
    if (char === '`') {
      index = readTemplateString(source, index).next;
      continue;
    }
    if (char === '/' && source[index + 1] === '/') {
      const end = source.indexOf('\n', index + 2);
      index = end === -1 ? source.length : end + 1;
      continue;
    }
    if (char === '/' && source[index + 1] === '*') {
      const end = source.indexOf('*/', index + 2);
      index = end === -1 ? source.length : end + 2;
      continue;
    }
    if (char === '{') depth += 1;
    else if (char === '}') depth -= 1;
    index += 1;
  }
  return index;
}

function readTemplateString(
  source: string,
  start: number
): { value: string; plain: boolean; next: number } {
  let value = '';
  let plain = true;
  let index = start + 1;
  while (index < source.length) {
    const char = source[index];
    if (char === '\\') {
      const next = source[index + 1];
      if (next === undefined) break;
      if (next === '\r') {
        index += source[index + 2] === '\n' ? 3 : 2;
        continue;
      }
      if (next === '\n') {
        index += 2;
        continue;
      }
      value += next;
      index += 2;
      continue;
    }
    if (char === '`') {
      return { value, plain, next: index + 1 };
    }
    if (char === '$' && source[index + 1] === '{') {
      plain = false;
      index = skipTemplateExpression(source, index + 2);
      continue;
    }
    value += char;
    index += 1;
  }
  return { value, plain, next: source.length };
}

function skipRegexLiteral(source: string, start: number): number {
  let index = start + 1;
  let inCharacterClass = false;
  while (index < source.length) {
    const char = source[index];
    if (char === '\\') {
      index += 2;
      continue;
    }
    if (char === '[') inCharacterClass = true;
    else if (char === ']') inCharacterClass = false;
    else if (char === '/' && !inCharacterClass) {
      index += 1;
      while (/[a-z]/i.test(source[index] || '')) index += 1;
      return index;
    } else if (char === '\n' || char === '\r') {
      return index;
    }
    index += 1;
  }
  return source.length;
}

function canStartRegex(tokens: JsToken[]): boolean {
  const previous = tokens[tokens.length - 1];
  if (!previous) return true;
  if (previous.type === 'ident') {
    return [
      'return',
      'case',
      'throw',
      'typeof',
      'void',
      'delete',
      'in',
      'of',
      'new',
      'yield',
      'await'
    ].includes(previous.value);
  }
  if (previous.type === 'punctuation') {
    return ![')', ']', '}'].includes(previous.value);
  }
  return false;
}

function tokenizeSource(source: string): JsToken[] {
  const tokens: JsToken[] = [];
  let index = 0;
  while (index < source.length) {
    const char = source[index];
    if (/\s/.test(char)) {
      index += 1;
      continue;
    }
    if (char === '/' && source[index + 1] === '/') {
      const end = source.indexOf('\n', index + 2);
      index = end === -1 ? source.length : end + 1;
      continue;
    }
    if (char === '/' && source[index + 1] === '*') {
      const end = source.indexOf('*/', index + 2);
      index = end === -1 ? source.length : end + 2;
      continue;
    }
    if (char === '/' && canStartRegex(tokens)) {
      index = skipRegexLiteral(source, index);
      continue;
    }
    if (char === '"' || char === "'") {
      const parsed = readQuotedString(source, index);
      tokens.push({ type: 'string', value: parsed.value });
      index = parsed.next;
      continue;
    }
    if (char === '`') {
      const parsed = readTemplateString(source, index);
      if (parsed.plain) {
        tokens.push({ type: 'string', value: parsed.value });
      }
      index = parsed.next;
      continue;
    }
    if (isIdentStart(char)) {
      const start = index;
      index += 1;
      while (index < source.length && isIdentPart(source[index])) index += 1;
      tokens.push({ type: 'ident', value: source.slice(start, index) });
      continue;
    }
    if (isDigit(char)) {
      const start = index;
      index += 1;
      while (index < source.length && /[A-Za-z0-9._]/.test(source[index])) {
        index += 1;
      }
      tokens.push({ type: 'number', value: source.slice(start, index) });
      continue;
    }
    tokens.push({ type: 'punctuation', value: char });
    index += 1;
  }
  return tokens;
}

function findImportFromSpecifier(
  tokens: JsToken[],
  start: number
): string | undefined {
  let braceDepth = 0;
  let parenDepth = 0;
  const limit = Math.min(tokens.length, start + 300);
  for (let index = start; index < limit; index += 1) {
    const token = tokens[index];
    if (token.type === 'punctuation') {
      if (token.value === '{') braceDepth += 1;
      else if (token.value === '}') braceDepth = Math.max(0, braceDepth - 1);
      else if (token.value === '(') parenDepth += 1;
      else if (token.value === ')') parenDepth = Math.max(0, parenDepth - 1);
      else if (token.value === ';' && braceDepth === 0 && parenDepth === 0) {
        return undefined;
      }
      continue;
    }
    if (
      token.type === 'ident' &&
      token.value === 'from' &&
      braceDepth === 0 &&
      parenDepth === 0
    ) {
      const next = tokens[index + 1];
      if (next && next.type === 'string') return next.value;
    }
  }
  return undefined;
}

/**
 * Extract local-looking module specifiers from JavaScript or TypeScript source
 * without requiring a full parser, so config dependency watching still works
 * while the configuration file is temporarily invalid.
 */
export function extractConfigImportSpecifiers(source: string): string[] {
  const tokens = tokenizeSource(source);
  const specifiers: string[] = [];
  const add = (value: string | undefined) => {
    if (value && !specifiers.includes(value)) specifiers.push(value);
  };
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (token.type !== 'ident') continue;
    if (token.value === 'import') {
      const next = tokens[index + 1];
      if (!next) continue;
      if (next.type === 'string') {
        add(next.value);
        continue;
      }
      if (next.type === 'punctuation' && next.value === '(') {
        const argument = tokens[index + 2];
        if (argument && argument.type === 'string') add(argument.value);
        continue;
      }
      add(findImportFromSpecifier(tokens, index + 1));
      continue;
    }
    if (token.value === 'export') {
      const next = tokens[index + 1];
      const startsReExport =
        next &&
        ((next.type === 'punctuation' &&
          (next.value === '{' || next.value === '*')) ||
          (next.type === 'ident' &&
            next.value === 'type' &&
            tokens[index + 2]?.type === 'punctuation' &&
            (tokens[index + 2]!.value === '{' ||
              tokens[index + 2]!.value === '*')));
      if (startsReExport) {
        add(findImportFromSpecifier(tokens, index + 1));
      }
      continue;
    }
    if (token.value === 'require') {
      const previous = tokens[index - 1];
      if (previous && previous.value === '.') continue;
      const open = tokens[index + 1];
      if (open && open.type === 'punctuation' && open.value === '(') {
        const argument = tokens[index + 2];
        if (argument && argument.type === 'string') add(argument.value);
      }
    }
  }
  return specifiers;
}

function isLocalSpecifier(specifier: string): boolean {
  return (
    specifier === '.' ||
    specifier === '..' ||
    specifier.startsWith('./') ||
    specifier.startsWith('../') ||
    path.isAbsolute(specifier)
  );
}

function isIgnoredPath(filename: string): boolean {
  return filename
    .split(/[\\/]+/)
    .some((segment) => segment.toLowerCase() === 'node_modules');
}

function existingFile(filename: string): boolean {
  try {
    return fs.statSync(filename).isFile();
  } catch {
    return false;
  }
}

function existingDirectory(filename: string): boolean {
  try {
    return fs.statSync(filename).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Resolve one module specifier relative to the importing config file. Existing
 * files return a single concrete path; missing local targets return the
 * candidate filenames that could satisfy the import so the supervisor can watch
 * for their creation.
 */
export function resolveConfigImport(
  fromFile: string,
  specifier: string
): string[] {
  const trimmed = specifier.trim();
  if (!trimmed) return [];
  const withoutSuffix = trimmed.replace(/[?#].*$/, '');
  if (!withoutSuffix) return [];
  let decoded = withoutSuffix;
  try {
    decoded = decodeURIComponent(withoutSuffix);
  } catch {}
  if (!isLocalSpecifier(decoded)) return [];
  const base = path.resolve(path.dirname(path.resolve(fromFile)), decoded);
  if (isIgnoredPath(base)) return [];

  if (existingFile(base)) return [base];
  for (const extension of CONFIG_DEPENDENCY_EXTENSIONS) {
    const candidate = `${base}${extension}`;
    if (existingFile(candidate)) return [candidate];
  }
  if (existingDirectory(base)) {
    for (const extension of CONFIG_DEPENDENCY_EXTENSIONS) {
      const candidate = path.join(base, `index${extension}`);
      if (existingFile(candidate)) return [candidate];
    }
  }

  if (path.extname(base)) return [base];
  const missingCandidates = [
    base,
    ...CONFIG_DEPENDENCY_EXTENSIONS.map((extension) => `${base}${extension}`),
    ...CONFIG_DEPENDENCY_EXTENSIONS.map((extension) =>
      path.join(base, `index${extension}`)
    )
  ];
  return missingCandidates.filter((candidate) => !isIgnoredPath(candidate));
}

/**
 * Recursively collect local files imported by a Batfish configuration module,
 * including missing candidates so creating an imported file can retry loading
 * a previously failed configuration.
 */
export function collectConfigDependencies(configPath: string): string[] {
  const root = path.resolve(configPath);
  const dependencies = new Set<string>();
  const visited = new Set<string>();
  const visit = (filename: string) => {
    if (
      visited.size >= MAX_CONFIG_DEPENDENCIES ||
      dependencies.size >= MAX_CONFIG_DEPENDENCIES * 4 ||
      visited.has(filename)
    ) {
      return;
    }
    visited.add(filename);
    let source: string;
    try {
      source = fs.readFileSync(filename, 'utf8');
    } catch {
      return;
    }
    for (const specifier of extractConfigImportSpecifiers(source)) {
      for (const candidate of resolveConfigImport(filename, specifier)) {
        const resolved = path.resolve(candidate);
        if (resolved === root) continue;
        dependencies.add(resolved);
        if (
          existingFile(resolved) &&
          CONFIG_SOURCE_EXTENSIONS.has(path.extname(resolved).toLowerCase())
        ) {
          visit(resolved);
        }
      }
    }
  };
  visit(root);
  return [...dependencies];
}
