import { Context, Service } from 'cordis';
import { createLazyModule } from '../helpers/lazy';
import {
  createWatcherOptions,
  registerWatcherCleanup
} from '../helpers/watch-events';
import type {
  BatfishConfig,
  BatfishWatcherOptions
} from '@israyyo/batfish-types';

const loadNonPageFiles = createLazyModule<any>(
  () => import('../../build/output/non-page-files')
);

function normalizeAssetPath(file: string): string {
  return file.replace(/\\/g, '/');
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
