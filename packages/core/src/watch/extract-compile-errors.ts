import path from 'node:path';
import type { BatfishDevCompileError } from '@israyyo/batfish-types';

const MAX_ERRORS = 20;
const MAX_MESSAGE_LENGTH = 20000;
// Strip ANSI color sequences in case a custom stats.toString fallback is used.
const ANSI_PATTERN = new RegExp(
  String.fromCharCode(27) + '\\[[0-?]*[ -/]*[@-~]',
  'g'
);

function normalisePath(value: string): string {
  return value.replace(/\\/g, '/');
}

function stripLoaderChain(candidate: string): string {
  // Rspack module identifiers can be a `loader!loader!resource` chain.
  const resource = candidate.includes('!')
    ? candidate.slice(candidate.lastIndexOf('!') + 1)
    : candidate;
  return resource.trim();
}

function resolveErrorFile(error: any): string | undefined {
  const candidates = [error?.moduleName, error?.moduleIdentifier, error?.file];
  for (const candidate of candidates) {
    if (typeof candidate !== 'string' || candidate.length === 0) continue;
    const rawResource = stripLoaderChain(candidate);
    if (!rawResource) continue;
    // Leave virtual module identifiers such as `builtin:swc-loader` intact.
    if (
      /^[a-zA-Z][a-zA-Z0-9+.-]+:/.test(rawResource) &&
      !/^[a-zA-Z]:[\\/]/.test(rawResource)
    ) {
      return rawResource;
    }
    // Vue SFC and similar loaders append request queries to the resource.
    const resource = rawResource.split('?')[0].split('#')[0];
    if (!resource) continue;
    const absolute = path.isAbsolute(resource)
      ? path.normalize(resource)
      : path.resolve(process.cwd(), resource);
    const relative = path.relative(process.cwd(), absolute);
    if (relative && !relative.startsWith('..') && !path.isAbsolute(relative)) {
      return normalisePath(relative);
    }
    return normalisePath(absolute);
  }
  return undefined;
}

function cleanMessage(value: unknown): string {
  return String(value ?? '')
    .replace(ANSI_PATTERN, '')
    .trim()
    .slice(0, MAX_MESSAGE_LENGTH);
}

/**
 * Normalise Rspack compilation errors into the serialisable payload sent to
 * the development browser overlay.
 */
export function extractCompileErrors(stats: any): BatfishDevCompileError[] {
  if (!stats) return [];
  let errors: BatfishDevCompileError[] = [];

  if (typeof stats.toJson === 'function') {
    try {
      const json = stats.toJson({
        all: false,
        errors: true,
        errorDetails: true,
        colors: false
      });
      const rawErrors =
        json && typeof json === 'object' && Array.isArray((json as any).errors)
          ? (json as any).errors
          : [];
      errors = rawErrors
        .map((error: any): BatfishDevCompileError | undefined => {
          const message = cleanMessage(
            typeof error === 'string'
              ? error
              : error?.message || error?.formatted || ''
          );
          if (!message) return undefined;
          const file = resolveErrorFile(error);
          const code = typeof error?.code === 'string' ? error.code : undefined;
          return file
            ? { message, file, ...(code ? { code } : {}) }
            : { message, ...(code ? { code } : {}) };
        })
        .filter(
          (
            error: BatfishDevCompileError | undefined
          ): error is BatfishDevCompileError => Boolean(error)
        );
    } catch {
      errors = [];
    }
  }

  if (
    errors.length === 0 &&
    typeof stats.toString === 'function' &&
    stats.toString !== Object.prototype.toString
  ) {
    try {
      const text = cleanMessage(
        stats.toString({
          all: false,
          errors: true,
          errorDetails: true,
          colors: false
        })
      );
      if (text) errors = [{ message: text }];
    } catch {
      errors = [];
    }
  }

  return errors.slice(0, MAX_ERRORS);
}

/**
 * Normalise PostCSS stylesheet compilation errors into the serialisable
 * payload sent to the development browser overlay.
 */
export function extractStyleCompileErrors(
  error: any
): BatfishDevCompileError[] {
  if (!error) return [];
  const original =
    error.originalError && typeof error.originalError === 'object'
      ? error.originalError
      : error;
  let message = cleanMessage(original.message || error.message || error)
    .replace(/^PostCSS error:\s*/, '')
    .trim();
  if (!message) return [];
  // The code frame follows the file location; keep the location relative to
  // the file heading instead of repeating an absolute path in the message.
  if (typeof original.file === 'string' && original.file) {
    for (const candidate of [
      original.file,
      original.file.replace(/\\/g, '/')
    ]) {
      if (message.startsWith(candidate + ':')) {
        message = message.slice(candidate.length + 1).trim();
        break;
      }
    }
  }
  const file =
    resolveErrorFile(original) ||
    (original !== error ? resolveErrorFile(error) : undefined);
  const rawName = original.name || error.name;
  const code =
    typeof rawName === 'string' && rawName && rawName !== 'Error'
      ? rawName
      : undefined;
  return [
    file
      ? { message, file, ...(code ? { code } : {}) }
      : { message, ...(code ? { code } : {}) }
  ];
}
