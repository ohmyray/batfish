import { createRequire } from 'node:module';
import type {
  BatfishConfig,
  BatfishWatcherOptions
} from '@israyyo/batfish-types';

import fs from 'fs';
import os from 'os';
import path from 'path';
import walkFiles from '../../shared/fs/walk-files';
import loadGlobby from '../../shared/fs/load-globby';
import appendTaskTime from '../../shared/time/append-task-time';
import { removePath } from '../../shared/fs/remove-path';
import now from '../../shared/time/now';
import mapWithConcurrency from '../../shared/utils/map-with-concurrency';

const require = createRequire(import.meta.url);

// Match cpy's ignoreJunk behavior without paying its module-loading cost.
const JUNK_FILE = /^(?:\.DS_Store|Thumbs\.db|ehthumbs\.db|Desktop\.ini)$/i;
const PAGE_SOURCE_EXTENSIONS = new Set(['.js', '.jsx', '.ts', '.tsx', '.md']);

function compilesVue(batfishConfig: BatfishConfig): boolean {
  return (
    batfishConfig.framework === 'vue' || Boolean(batfishConfig.vue?.islands)
  );
}

function getPageSourceExtensions(batfishConfig: BatfishConfig): Set<string> {
  const extensions = new Set(PAGE_SOURCE_EXTENSIONS);
  if (compilesVue(batfishConfig)) extensions.add('.vue');
  return extensions;
}

async function copyRelativeFiles(
  files: string[],
  outDir: string,
  srcDir: string
): Promise<string[]> {
  const copyable = files.filter((file) => !JUNK_FILE.test(path.basename(file)));
  if (copyable.length === 0) return [];

  const concurrency = Math.max(2, Math.min(32, (os.cpus().length || 1) * 2));
  // Many assets often share one directory; create each destination directory
  // once instead of issuing a recursive mkdir for every file.
  const createdDirectories = new Map<string, Promise<void>>();
  const ensureDirectory = (directory: string): Promise<void> => {
    let promise = createdDirectories.get(directory);
    if (!promise) {
      promise = fs.promises.mkdir(directory, { recursive: true }).then(
        () => undefined,
        (error) => {
          createdDirectories.delete(directory);
          throw error;
        }
      );
      createdDirectories.set(directory, promise);
    }
    return promise;
  };
  let copyFlags: number | undefined;
  try {
    copyFlags = fs.constants.COPYFILE_FICLONE;
  } catch (error) {
    copyFlags = undefined;
  }
  await mapWithConcurrency(copyable, concurrency, async (relativePath) => {
    const sourcePath = path.resolve(srcDir, relativePath);
    const destinationPath = path.join(outDir, relativePath);
    await ensureDirectory(path.dirname(destinationPath));
    if (copyFlags === undefined) {
      await fs.promises.copyFile(sourcePath, destinationPath);
    } else {
      await fs.promises.copyFile(sourcePath, destinationPath, copyFlags);
    }
  });
  return copyable;
}

function getNonPageFileGlob(batfishConfig: BatfishConfig) {
  // Don't copy pages files, which are already incorporated into
  // the build in other ways.
  let glob = [
    '**/*.*',
    '!**/*.js',
    '!**/*.jsx',
    '!**/*.ts',
    '!**/*.tsx',
    '!**/*.md'
  ];
  if (compilesVue(batfishConfig)) glob.push('!**/*.vue');
  // Copy unprocessed page files directly, unless they are ignored.
  if (batfishConfig.pages?.copy !== undefined) {
    glob = glob.concat(batfishConfig.pages?.copy);
  }
  const ignoreGlob = !batfishConfig.pages?.ignore
    ? []
    : batfishConfig.pages?.ignore.map((g: any) => `!${g}`);
  glob = glob.concat(ignoreGlob);
  return glob;
}

async function copy(batfishConfig: BatfishConfig): Promise<string[]> {
  const ignore = batfishConfig.pages?.ignore || [];
  const pageSourceExtensions = getPageSourceExtensions(batfishConfig);
  if (!batfishConfig.pages?.copy && ignore.length === 0) {
    const files = await walkFiles(batfishConfig.srcDir, {
      filter: ({ entryName }) => {
        if (!entryName.includes('.') || JUNK_FILE.test(entryName)) return false;
        return !pageSourceExtensions.has(path.extname(entryName));
      }
    });
    return copyRelativeFiles(files, batfishConfig.outDir, batfishConfig.srcDir);
  }
  const globby = loadGlobby();
  const nonPageFiles = await globby('**/*.*', {
    cwd: batfishConfig.srcDir,
    ignore: [
      '**/*.js',
      '**/*.jsx',
      '**/*.ts',
      '**/*.tsx',
      '**/*.md',
      ...(compilesVue(batfishConfig) ? ['**/*.vue'] : []),
      ...ignore
    ]
  });
  const unprocessedPageFiles = batfishConfig.pages?.copy
    ? await globby(batfishConfig.pages?.copy, {
        cwd: batfishConfig.srcDir,
        ignore
      })
    : [];
  const files = Array.from(new Set([...nonPageFiles, ...unprocessedPageFiles]));
  return copyRelativeFiles(files, batfishConfig.outDir, batfishConfig.srcDir);
}

interface NonPageFileWatchHooks {
  onCopied?: (files: string[]) => void;
  onDeleted?: (filename: string) => void;
}

function toAssetPath(filename: string): string {
  return path.posix
    .normalize(filename.replace(/\\/g, '/'))
    .replace(/^\.\//, '');
}

function isNonPageFileIgnored(filename: string): boolean {
  return JUNK_FILE.test(path.basename(filename));
}

function watch(
  batfishConfig: BatfishConfig,
  options: BatfishWatcherOptions & NonPageFileWatchHooks
) {
  // Watchers only run in development, so keep their dependencies out of the
  // startup path for builds and one-shot commands.
  const chokidar = require('chokidar');
  const { onError, onNotification, onReload } = options;

  const nonPageFileGlob = getNonPageFileGlob(batfishConfig);

  const watcher = chokidar.watch(nonPageFileGlob, {
    ignoreInitial: true,
    cwd: batfishConfig.srcDir,
    ignored: isNonPageFileIgnored,
    awaitWriteFinish: {
      stabilityThreshold: 100,
      pollInterval: 20
    }
  });
  const ready = new Promise<void>((resolve) => {
    watcher.once('ready', () => resolve());
  });

  const handleChangeAdd = (filename: string) => {
    const startTime = now();
    const copyPromise = batfishConfig.pages?.ignore?.length
      ? loadGlobby()([filename], {
          cwd: batfishConfig.srcDir,
          ignore: batfishConfig.pages?.ignore
        }).then((files) =>
          copyRelativeFiles(files, batfishConfig.outDir, batfishConfig.srcDir)
        )
      : copyRelativeFiles(
          [filename],
          batfishConfig.outDir,
          batfishConfig.srcDir
        );
    copyPromise.then((files) => {
      const copied = Array.isArray(files) ? files : [filename];
      if (copied.length === 0) return;
      options.onCopied?.(copied);
      if (onNotification !== undefined) {
        onNotification(appendTaskTime(`${filename} copied`, startTime));
      }
      if (onReload) {
        onReload({
          type: 'asset',
          path: toAssetPath(copied[0]),
          action: 'change'
        });
      }
    }, onError);
  };

  const handleUnlink = (filename: string) => {
    const startTime = now();
    const outputPath = path.join(batfishConfig.outDir, filename);
    // Ignored and junk files were never copied, so deleting them must not
    // trigger a browser reload.
    if (!fs.existsSync(outputPath)) return;
    removePath(filename, { cwd: batfishConfig.outDir }).then(() => {
      options.onDeleted?.(filename);
      if (onNotification !== undefined) {
        onNotification(appendTaskTime(`${filename} deleted`, startTime));
      }
      if (onReload) {
        onReload({
          type: 'asset',
          path: toAssetPath(filename),
          action: 'unlink'
        });
      }
    }, onError);
  };

  watcher.on('change', handleChangeAdd);
  watcher.on('add', handleChangeAdd);
  watcher.on('unlink', handleUnlink);
  watcher.on('error', onError);

  const stop: (() => unknown) & { ready?: Promise<void> } = () => {
    if (typeof watcher.close === 'function') {
      return watcher.close();
    }
  };
  stop.ready = ready;
  return stop;
}

export default { copy, watch };
