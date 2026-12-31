import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import chalk from 'chalk';
import errorTypes from '../../shared/errors/error-types';

const urlCache = new Map<string, any>();

export function getCachedRemoteStylesheet(url: string): any {
  return urlCache.get(url);
}

export function cacheRemoteStylesheet(url: string, value: any): void {
  urlCache.set(url, value);
}

export function clearRemoteStylesheetUrlCache(): void {
  urlCache.clear();
}

function getRemoteStylesheetCacheDirectory(): string {
  const base =
    process.env.BATFISH_CACHE_DIR || path.join(os.tmpdir(), 'batfish-cache');
  return path.join(base, 'stylesheets');
}

function getRemoteStylesheetCacheFile(url: string): string {
  const hash = crypto.createHash('sha1').update(url).digest('hex');
  return path.join(getRemoteStylesheetCacheDirectory(), `${hash}.json`);
}

export function getCacheControlMaxAgeMs(cacheControl: any): number {
  if (typeof cacheControl !== 'string') return 0;
  if (/(?:^|,)\s*(?:no-cache|no-store)\b/i.test(cacheControl)) return 0;
  const match = /(?:^|,)\s*max-age=(\d+)/i.exec(cacheControl);
  if (!match) return 0;
  const seconds = Number(match[1]);
  return Number.isFinite(seconds) ? seconds * 1000 : 0;
}

async function readRemoteStylesheetCache(url: string): Promise<any> {
  try {
    const content = await fs.promises.readFile(
      getRemoteStylesheetCacheFile(url),
      'utf8'
    );
    const entry = JSON.parse(content);
    if (
      entry &&
      entry.url === url &&
      typeof entry.body === 'string' &&
      entry.headers &&
      typeof entry.headers === 'object'
    ) {
      return entry;
    }
  } catch (error) {
    // Missing or unreadable cache entries are treated as cache misses.
  }
  return undefined;
}

async function writeRemoteStylesheetCache(
  url: string,
  body: string,
  headers: any
): Promise<void> {
  const cacheHeaders: Record<string, string> = {};
  ['etag', 'last-modified', 'cache-control'].forEach((name: string) => {
    if (typeof headers[name] === 'string') {
      cacheHeaders[name] = headers[name];
    }
  });
  if (Object.keys(cacheHeaders).length === 0) return;
  try {
    const cacheFile = getRemoteStylesheetCacheFile(url);
    await fs.promises.mkdir(path.dirname(cacheFile), { recursive: true });
    await fs.promises.writeFile(
      cacheFile,
      JSON.stringify({
        url,
        body,
        headers: cacheHeaders,
        storedAt: Date.now()
      })
    );
  } catch (error) {
    // Cache writes are best-effort and must never fail the build.
  }
}

async function fetchRemoteStylesheet(
  url: string,
  cachedEntry: any
): Promise<{ body: string; headers: any }> {
  const cachedHeaders = cachedEntry ? cachedEntry.headers : {};
  const requestHeaders: Record<string, string> = {};
  if (cachedHeaders.etag) {
    requestHeaders['if-none-match'] = cachedHeaders.etag;
  }
  if (cachedHeaders['last-modified']) {
    requestHeaders['if-modified-since'] = cachedHeaders['last-modified'];
  }
  let response: any;
  try {
    // Only remote stylesheets that miss the disk cache need the HTTP client.
    const gotModule = await import('got');
    const got = gotModule.default || gotModule;
    response = await got(url, {
      headers: requestHeaders,
      throwHttpErrors: false
    });
  } catch (error) {
    throw new errorTypes.ConfigValidationError(
      `Stylesheet at ${chalk.yellow(url)} could not be downloaded.`
    );
  }
  if (response.statusCode === 304 && cachedEntry) {
    return { body: cachedEntry.body, headers: cachedHeaders };
  }
  if (
    response.statusCode !== undefined &&
    (response.statusCode < 200 || response.statusCode >= 300)
  ) {
    throw new errorTypes.ConfigValidationError(
      `Stylesheet at ${chalk.yellow(url)} could not be downloaded.`
    );
  }
  const responseHeaders = response.headers || {};
  await writeRemoteStylesheetCache(url, response.body, responseHeaders);
  return { body: response.body, headers: responseHeaders };
}

/**
 * Fetch a remote stylesheet using the in-process processed cache, a fresh disk
 * cache entry when Cache-Control allows it, or an HTTP revalidation request.
 */
export async function loadRemoteStylesheet(
  url: string
): Promise<{ body: string; headers: any }> {
  const diskEntry = await readRemoteStylesheetCache(url);
  const maxAgeMs = diskEntry
    ? getCacheControlMaxAgeMs(diskEntry.headers['cache-control'])
    : 0;
  const diskEntryIsFresh =
    diskEntry &&
    maxAgeMs > 0 &&
    typeof diskEntry.storedAt === 'number' &&
    Date.now() - diskEntry.storedAt < maxAgeMs;

  if (diskEntryIsFresh) {
    return { body: diskEntry.body, headers: diskEntry.headers };
  }
  return fetchRemoteStylesheet(url, diskEntry);
}
