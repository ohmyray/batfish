'use strict';
import type { BatfishConfig } from '@israyyo/batfish-types';

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import walkFiles from '../shared/walk-files';

const CACHE_VERSION = 'v1';
const CACHE_DIRECTORY = 'html-cache';

export interface HtmlCacheKeyInput {
  clientHash?: string;
  staticHash?: string;
  assets?: unknown;
  cssFilename?: string;
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return Object.fromEntries(
      Object.keys(record)
        .sort()
        .map((key) => [key, canonicalize(record[key])])
    );
  }
  return value;
}

function hashFileContents(filePaths: string[]): string[] {
  return filePaths.map((filePath) => {
    try {
      return `${filePath}:${crypto
        .createHash('sha256')
        .update(fs.readFileSync(filePath))
        .digest('hex')}`;
    } catch {
      return `${filePath}:missing`;
    }
  });
}

function getCacheRoot(batfishConfig: BatfishConfig): string {
  return path.join(
    batfishConfig.temporaryDirectory,
    CACHE_DIRECTORY,
    CACHE_VERSION
  );
}

export function computeHtmlCacheKey(
  batfishConfig: BatfishConfig,
  input: HtmlCacheKeyInput
): string {
  let cssHash = '';
  if (input.cssFilename) {
    try {
      cssHash = crypto
        .createHash('sha256')
        .update(fs.readFileSync(input.cssFilename))
        .digest('hex');
    } catch {
      cssHash = 'missing';
    }
  }
  const inlineJs = (batfishConfig.inlineJs || []).map((entry) => ({
    filename: entry.filename,
    uglify: entry.uglify,
    contents: hashFileContents([entry.filename])
  }));
  const payload = {
    version: CACHE_VERSION,
    outputDirectory: path.resolve(batfishConfig.outputDirectory),
    siteBasePath: batfishConfig.siteBasePath,
    publicAssetsPath: batfishConfig.publicAssetsPath,
    production: batfishConfig.production,
    spa: batfishConfig.spa,
    staticHtmlInlineDeferCss: batfishConfig.staticHtmlInlineDeferCss,
    inlineJs,
    cssFilename: input.cssFilename ? path.basename(input.cssFilename) : '',
    cssHash,
    assets: input.assets || null,
    clientHash: input.clientHash || '',
    staticHash: input.staticHash || ''
  };
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(canonicalize(payload)))
    .digest('hex');
}

async function copyHtmlFiles(
  sourceDirectory: string,
  destinationDirectory: string,
  files: string[]
): Promise<void> {
  await Promise.all(
    files.map(async (relativePath) => {
      const source = path.join(sourceDirectory, relativePath);
      const destination = path.join(destinationDirectory, relativePath);
      await fs.promises.mkdir(path.dirname(destination), { recursive: true });
      await fs.promises.copyFile(source, destination);
    })
  );
}

export async function restoreHtmlCache(
  batfishConfig: BatfishConfig,
  key: string
): Promise<boolean> {
  const cacheDirectory = path.join(getCacheRoot(batfishConfig), key);
  if (!fs.existsSync(cacheDirectory)) return false;
  const htmlFiles = await walkFiles(cacheDirectory, {
    filter: ({ relativePath }) => relativePath.endsWith('.html')
  });
  if (htmlFiles.length === 0) return false;
  await copyHtmlFiles(cacheDirectory, batfishConfig.outputDirectory, htmlFiles);
  return true;
}

export async function saveHtmlCache(
  batfishConfig: BatfishConfig,
  key: string
): Promise<void> {
  const htmlFiles = await walkFiles(batfishConfig.outputDirectory, {
    filter: ({ relativePath }) => relativePath.endsWith('.html')
  });
  if (htmlFiles.length === 0) return;
  const cacheRoot = getCacheRoot(batfishConfig);
  const cacheDirectory = path.join(cacheRoot, key);
  await fs.promises.rm(cacheDirectory, { recursive: true, force: true });
  await copyHtmlFiles(batfishConfig.outputDirectory, cacheDirectory, htmlFiles);
  // Keep only the two most recent cache entries so stale HTML never grows
  // without bound.
  const entries = await fs.promises.readdir(cacheRoot, {
    withFileTypes: true
  });
  const directories = entries.filter((entry) => entry.isDirectory());
  if (directories.length > 2) {
    const withTimes = await Promise.all(
      directories.map(async (entry) => {
        const directoryPath = path.join(cacheRoot, entry.name);
        const stat = await fs.promises.stat(directoryPath);
        return { name: entry.name, mtimeMs: stat.mtimeMs };
      })
    );
    withTimes.sort((a, b) => b.mtimeMs - a.mtimeMs);
    await Promise.all(
      withTimes.slice(2).map((entry) =>
        fs.promises.rm(path.join(cacheRoot, entry.name), {
          recursive: true,
          force: true
        })
      )
    );
  }
}
