import { Context, Service } from 'cordis';
import fs from 'fs';
import path from 'path';
import { createLazyModule } from '../helpers/lazy';
import toOutputRelativePath from '../helpers/output-path';
import { slash } from '../../shared/utils/normalize-path';
import {
  createWatcherOptions,
  registerWatcherCleanup
} from '../helpers/watch-events';
import type {
  BatfishConfig,
  BatfishRegisterCompiledAssetsOptions,
  BatfishWatcherOptions
} from '@israyyo/batfish-types';

const loadNonPageFiles = createLazyModule<any>(
  () => import('../../build/output/non-page-files')
);

function normalizeAssetPath(file: string): string {
  return slash(file);
}

export default class BatfishAssets extends Service {
  static inject = ['batfishReporter', 'batfishAssetRegistry'];
  private readonly serviceContext: Context;
  private readonly publicAssetDisposers = new Map<string, () => void>();

  constructor(ctx: Context) {
    super(ctx, 'batfishAssets');
    this.serviceContext = ctx;
    ctx.effect(() => {
      const clear = () => {
        this.disposePublicAssets();
      };
      const off = ctx.on('batfish/build/before', () => {
        this.publicAssetDisposers.clear();
      });
      return () => {
        off();
        clear();
      };
    });
  }

  private registerPublicAssets(files: string[]): void {
    for (const file of files) {
      const path = normalizeAssetPath(file);
      this.publicAssetDisposers.get(path)?.();
      const dispose = this.serviceContext.batfishAssetRegistry.register({
        kind: 'public',
        source: 'batfishAssets',
        path
      });
      this.publicAssetDisposers.set(path, dispose);
    }
  }

  private disposePublicAsset(file: string): void {
    const path = normalizeAssetPath(file);
    this.publicAssetDisposers.get(path)?.();
    this.publicAssetDisposers.delete(path);
  }

  private disposePublicAssets(): void {
    for (const dispose of this.publicAssetDisposers.values()) {
      dispose();
    }
    this.publicAssetDisposers.clear();
  }

  async copy(config: BatfishConfig): Promise<void> {
    const nonPageFiles = await loadNonPageFiles();
    const copied = await nonPageFiles.copy(config);
    if (Array.isArray(copied)) {
      this.registerPublicAssets(copied);
    }
  }

  registerCompiledAssets(options: BatfishRegisterCompiledAssetsOptions): void {
    const { outDir, assetsDirectory, cssFilename } = options;
    const files: string[] = [];
    const visit = (directory: string, relativeDirectory: string) => {
      let entries: fs.Dirent[];
      try {
        entries = fs.readdirSync(directory, { withFileTypes: true });
      } catch (error) {
        return;
      }
      for (const entry of entries) {
        const relativePath = relativeDirectory
          ? `${relativeDirectory}/${entry.name}`
          : entry.name;
        if (entry.isDirectory()) {
          visit(path.join(directory, entry.name), relativePath);
        } else if (entry.isFile()) {
          files.push(relativePath);
        }
      }
    };
    visit(assetsDirectory, '');
    files.sort();
    const cssRelative = cssFilename
      ? toOutputRelativePath(outDir, cssFilename)
      : undefined;
    for (const relativePath of files) {
      const outputRelative = toOutputRelativePath(
        outDir,
        path.join(assetsDirectory, relativePath)
      );
      const isStylesheet = cssRelative === outputRelative;
      this.serviceContext.batfishAssetRegistry.register({
        kind: isStylesheet ? 'stylesheet' : 'client',
        source: isStylesheet ? 'batfishStylesheets' : 'batfishWebpack',
        path: outputRelative
      });
    }
  }

  async watch(
    config: BatfishConfig,
    options?: Partial<BatfishWatcherOptions>
  ): Promise<(() => void) | undefined> {
    const nonPageFiles = await loadNonPageFiles();
    let stopped = false;
    const stop = nonPageFiles.watch(config, {
      ...createWatcherOptions(this.serviceContext, options),
      onCopied: (files: string[]) => {
        if (!stopped) this.registerPublicAssets(files);
      },
      onDeleted: (file: string) => {
        if (!stopped) this.disposePublicAsset(file);
      }
    });
    const stopWatching = () => {
      if (stopped) return;
      stopped = true;
      stop?.();
      this.disposePublicAssets();
    };
    return registerWatcherCleanup(this.serviceContext, stopWatching);
  }
}
