'use strict';
import type {
  BatfishCompilerStats,
  BatfishConfig
} from '@israyyo/batfish-types';

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import mapWithConcurrency from '../shared/map-with-concurrency';

const CLIENT_CACHE_VERSION = 'v1';
const CLIENT_CACHE_DIRECTORY = 'client-cache';
const MAX_CACHED_CLIENT_BUNDLES = 2;

interface ClientCacheFile {
  path: string;
  size: number;
}

interface ClientCacheManifest {
  version: string;
  files: ClientCacheFile[];
  chunkHashes: Record<string, string>;
  routeManifest: string;
}

export interface RestoredClientArtifacts {
  chunkHashes: Record<string, string>;
}

function getClientCacheRoot(batfishConfig: BatfishConfig): string {
  return path.join(
    batfishConfig.temporaryDirectory,
    CLIENT_CACHE_DIRECTORY,
    CLIENT_CACHE_VERSION
  );
}

function getClientCacheDirectory(
  batfishConfig: BatfishConfig,
  key: string
): string {
  return path.join(getClientCacheRoot(batfishConfig), key);
}

function isSafeRelativePath(filePath: string): boolean {
  if (!filePath || path.isAbsolute(filePath)) return false;
  const normalized = filePath.replace(/\\/g, '/');
  return normalized.split('/').every((part) => part !== '..' && part !== '');
}

function normalizeRelativePath(filePath: string): string {
  return filePath.replace(/\\/g, '/');
}

function getClientAssetNames(stats: BatfishCompilerStats): string[] {
  const names = new Set<string>();
  const collect = (assets: unknown) => {
    if (!assets || typeof assets !== 'object') return;
    if (Array.isArray(assets)) {
      assets.forEach((asset: any) => {
        if (asset && typeof asset.name === 'string') names.add(asset.name);
      });
      return;
    }
    Object.keys(assets).forEach((name) => names.add(name));
  };
  try {
    const compilation: any = (stats as any).compilation;
    if (compilation) {
      if (typeof compilation.getAssets === 'function') {
        collect(compilation.getAssets());
      }
      collect(compilation.assets);
    }
  } catch (error) {
    // Fall through to the manifest-only cache; reuse will simply be skipped
    // when the client output list cannot be determined.
  }
  names.add('assets.json');
  return Array.from(names)
    .map(normalizeRelativePath)
    .filter(isSafeRelativePath)
    .sort();
}

async function computeClientCacheKey(
  assetsDirectory: string,
  fileNames: string[]
): Promise<string | undefined> {
  try {
    const hash = crypto.createHash('sha256');
    hash.update(CLIENT_CACHE_VERSION);
    for (const fileName of fileNames) {
      const filePath = path.join(assetsDirectory, fileName);
      const content = await fs.promises.readFile(filePath);
      hash.update(fileName);
      hash.update('\0');
      hash.update(String(content.length));
      hash.update('\0');
      hash.update(content);
      hash.update('\0');
    }
    return hash.digest('hex');
  } catch (error) {
    return undefined;
  }
}

async function readManifest(
  directory: string
): Promise<ClientCacheManifest | undefined> {
  try {
    const raw = await fs.promises.readFile(
      path.join(directory, 'manifest.json'),
      'utf8'
    );
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      parsed.version !== CLIENT_CACHE_VERSION ||
      !Array.isArray(parsed.files) ||
      !parsed.chunkHashes ||
      typeof parsed.chunkHashes !== 'object' ||
      typeof parsed.routeManifest !== 'string'
    ) {
      return undefined;
    }
    const files: ClientCacheFile[] = [];
    for (const file of parsed.files) {
      if (
        !file ||
        typeof file.path !== 'string' ||
        !isSafeRelativePath(file.path) ||
        typeof file.size !== 'number' ||
        !Number.isFinite(file.size)
      ) {
        return undefined;
      }
      files.push({ path: normalizeRelativePath(file.path), size: file.size });
    }
    const chunkHashes: Record<string, string> = {};
    Object.keys(parsed.chunkHashes).forEach((name) => {
      const value = parsed.chunkHashes[name];
      if (typeof value === 'string') chunkHashes[name] = value;
    });
    return {
      version: CLIENT_CACHE_VERSION,
      files,
      chunkHashes,
      routeManifest: parsed.routeManifest
    };
  } catch (error) {
    return undefined;
  }
}

async function isManifestComplete(
  directory: string,
  manifest: ClientCacheManifest
): Promise<boolean> {
  if (manifest.files.length === 0) return false;
  const checks = await mapWithConcurrency(manifest.files, 16, async (file) => {
    try {
      const stat = await fs.promises.stat(path.join(directory, file.path));
      return stat.isFile() && stat.size === file.size;
    } catch (error) {
      return false;
    }
  });
  return checks.every(Boolean);
}

async function copyFileWithCloneHint(
  source: string,
  destination: string
): Promise<void> {
  await fs.promises.mkdir(path.dirname(destination), { recursive: true });
  let cloneFlags: number | undefined;
  try {
    cloneFlags = fs.constants.COPYFILE_FICLONE;
  } catch (error) {
    cloneFlags = undefined;
  }
  if (cloneFlags === undefined) {
    await fs.promises.copyFile(source, destination);
    return;
  }
  try {
    await fs.promises.copyFile(source, destination, cloneFlags);
  } catch (error) {
    await fs.promises.copyFile(source, destination);
  }
}

async function pruneOldCaches(
  batfishConfig: BatfishConfig,
  keepKey: string
): Promise<void> {
  try {
    const root = getClientCacheRoot(batfishConfig);
    const entries = await fs.promises.readdir(root, { withFileTypes: true });
    const directories = entries.filter(
      (entry) => entry.isDirectory() && entry.name !== keepKey
    );
    if (directories.length <= MAX_CACHED_CLIENT_BUNDLES - 1) return;
    const withTimes = await Promise.all(
      directories.map(async (entry) => {
        const directoryPath = path.join(root, entry.name);
        const stat = await fs.promises.stat(directoryPath);
        return { name: entry.name, mtimeMs: stat.mtimeMs };
      })
    );
    withTimes.sort((a, b) => b.mtimeMs - a.mtimeMs);
    const stale = withTimes.slice(MAX_CACHED_CLIENT_BUNDLES - 1);
    await mapWithConcurrency(stale, 16, (entry) =>
      fs.promises.rm(path.join(root, entry.name), {
        recursive: true,
        force: true
      })
    );
  } catch (error) {
    // Pruning is best-effort; stale cache directories never affect builds.
  }
}

export async function saveClientArtifacts(options: {
  batfishConfig: BatfishConfig;
  assetsDirectory: string;
  stats: BatfishCompilerStats;
  chunkHashes: Record<string, string>;
}): Promise<string | undefined> {
  const { batfishConfig, assetsDirectory, stats, chunkHashes } = options;
  const fileNames = getClientAssetNames(stats);
  const key = await computeClientCacheKey(assetsDirectory, fileNames);
  if (!key) return undefined;
  const directory = getClientCacheDirectory(batfishConfig, key);
  const existingManifest = await readManifest(directory);
  if (
    !(
      existingManifest &&
      (await isManifestComplete(directory, existingManifest))
    )
  ) {
    const temporary = `${directory}.${process.pid}.${Math.random()
      .toString(36)
      .slice(2)}.tmp`;
    try {
      await fs.promises.rm(temporary, { recursive: true, force: true });
      await fs.promises.mkdir(temporary, { recursive: true });
      const files: ClientCacheFile[] = [];
      for (const fileName of fileNames) {
        const source = path.join(assetsDirectory, fileName);
        const stat = await fs.promises.stat(source);
        if (!stat.isFile()) continue;
        await copyFileWithCloneHint(source, path.join(temporary, fileName));
        files.push({ path: fileName, size: stat.size });
      }
      let routeManifest: string;
      try {
        routeManifest = await fs.promises.readFile(
          path.join(batfishConfig.temporaryDirectory, 'batfish-routes.json'),
          'utf8'
        );
      } catch (error) {
        await fs.promises
          .rm(temporary, { recursive: true, force: true })
          .catch(() => {});
        return undefined;
      }
      const manifest: ClientCacheManifest = {
        version: CLIENT_CACHE_VERSION,
        files,
        chunkHashes,
        routeManifest
      };
      await fs.promises.writeFile(
        path.join(temporary, 'manifest.json'),
        JSON.stringify(manifest)
      );
      await fs.promises.rm(directory, { recursive: true, force: true });
      await fs.promises.rename(temporary, directory);
    } catch (error) {
      await fs.promises
        .rm(temporary, { recursive: true, force: true })
        .catch(() => {});
      return undefined;
    }
  }
  await pruneOldCaches(batfishConfig, key);
  return key;
}

export async function restoreClientArtifacts(options: {
  batfishConfig: BatfishConfig;
  key: string;
  assetsDirectory: string;
}): Promise<RestoredClientArtifacts | undefined> {
  const { batfishConfig, key, assetsDirectory } = options;
  if (!key || !isSafeRelativePath(key)) return undefined;
  const directory = getClientCacheDirectory(batfishConfig, key);
  const manifest = await readManifest(directory);
  if (!manifest || !(await isManifestComplete(directory, manifest))) {
    return undefined;
  }
  try {
    const hasAssetsManifest = manifest.files.some(
      (file) => file.path === 'assets.json'
    );
    if (!hasAssetsManifest) return undefined;
    await mapWithConcurrency(manifest.files, 16, (file) =>
      copyFileWithCloneHint(
        path.join(directory, file.path),
        path.join(assetsDirectory, file.path)
      )
    );
    await fs.promises.mkdir(batfishConfig.temporaryDirectory, {
      recursive: true
    });
    await fs.promises.writeFile(
      path.join(batfishConfig.temporaryDirectory, 'batfish-routes.json'),
      manifest.routeManifest
    );
    return { chunkHashes: manifest.chunkHashes };
  } catch (error) {
    return undefined;
  }
}
