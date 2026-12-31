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

async function copyRelativeFiles(
  files: string[],
  outputDirectory: string,
  pagesDirectory: string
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
    const sourcePath = path.resolve(pagesDirectory, relativePath);
    const destinationPath = path.join(outputDirectory, relativePath);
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
  // Copy unprocessed page files directly, unless they are ignored.
  if (batfishConfig.unprocessedPageFiles !== undefined) {
    glob = glob.concat(batfishConfig.unprocessedPageFiles);
  }
  const ignoreGlob = !batfishConfig.ignoreWithinPagesDirectory
    ? []
    : batfishConfig.ignoreWithinPagesDirectory.map((g: any) => `!${g}`);
  glob = glob.concat(ignoreGlob);
  return glob;
}

async function copy(batfishConfig: BatfishConfig): Promise<string[]> {
  const ignore = batfishConfig.ignoreWithinPagesDirectory || [];
  if (!batfishConfig.unprocessedPageFiles && ignore.length === 0) {
    const files = await walkFiles(batfishConfig.pagesDirectory, {
      filter: ({ entryName }) => {
        if (!entryName.includes('.') || JUNK_FILE.test(entryName)) return false;
        return !PAGE_SOURCE_EXTENSIONS.has(path.extname(entryName));
      }
    });
    return copyRelativeFiles(
      files,
      batfishConfig.outputDirectory,
      batfishConfig.pagesDirectory
    );
  }
  const globby = loadGlobby();
  const nonPageFiles = await globby('**/*.*', {
    cwd: batfishConfig.pagesDirectory,
    ignore: ['**/*.js', '**/*.jsx', '**/*.ts', '**/*.tsx', '**/*.md', ...ignore]
  });
  const unprocessedPageFiles = batfishConfig.unprocessedPageFiles
    ? await globby(batfishConfig.unprocessedPageFiles, {
        cwd: batfishConfig.pagesDirectory,
        ignore
      })
    : [];
  const files = Array.from(new Set([...nonPageFiles, ...unprocessedPageFiles]));
  return copyRelativeFiles(
    files,
    batfishConfig.outputDirectory,
    batfishConfig.pagesDirectory
  );
}

interface NonPageFileWatchHooks {
  onCopied?: (files: string[]) => void;
  onDeleted?: (filename: string) => void;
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
    cwd: batfishConfig.pagesDirectory,
    awaitWriteFinish: {
      stabilityThreshold: 100,
      pollInterval: 20
    }
  });

  const handleChangeAdd = (filename: string) => {
    const startTime = now();
    const copyPromise = batfishConfig.ignoreWithinPagesDirectory?.length
      ? loadGlobby()([filename], {
          cwd: batfishConfig.pagesDirectory,
          ignore: batfishConfig.ignoreWithinPagesDirectory
        }).then((files) =>
          copyRelativeFiles(
            files,
            batfishConfig.outputDirectory,
            batfishConfig.pagesDirectory
          )
        )
      : copyRelativeFiles(
          [filename],
          batfishConfig.outputDirectory,
          batfishConfig.pagesDirectory
        );
    copyPromise.then((files) => {
      options.onCopied?.(Array.isArray(files) ? files : [filename]);
      if (onNotification !== undefined) {
        onNotification(appendTaskTime(`${filename} copied`, startTime));
      }
      if (onReload) onReload({ type: 'reload', path: filename });
    }, onError);
  };

  const handleUnlink = (filename: string) => {
    const startTime = now();
    removePath(filename, { cwd: batfishConfig.outputDirectory }).then(() => {
      options.onDeleted?.(filename);
      if (onNotification !== undefined) {
        onNotification(appendTaskTime(`${filename} deleted`, startTime));
      }
      if (onReload) onReload({ type: 'reload', path: filename });
    }, onError);
  };

  watcher.on('change', handleChangeAdd);
  watcher.on('add', handleChangeAdd);
  watcher.on('unlink', handleUnlink);
  watcher.on('error', onError);

  return () => {
    if (typeof watcher.close === 'function') {
      watcher.close();
    }
  };
}

export default { copy, watch };
