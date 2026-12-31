import { Service } from 'cordis';
import type { Context } from 'cordis';
import type {
  BatfishConfig,
  BatfishContentContract,
  BatfishPageData
} from '@israyyo/batfish-types';
import type {
  PagesDataCache,
  GetPagesDataOptions
} from '../../build/pages/get-pages-data';
import type { WriteContextModuleOptions } from '../../build/pages/write-context-module';
import type { PageModuleContentCache } from '../../build/pages/write-page-module';
import { createLazyModule } from '../helpers/lazy';
import type { BatfishWatchContextOptions } from '@israyyo/batfish-types';

const loadGetPagesData = createLazyModule<any>(
  () => import('../../build/pages/get-pages-data')
);
const loadCreatePagesDataCache = createLazyModule<any>(() =>
  import('../../build/pages/get-pages-data').then((module) => ({
    default: module.createPagesDataCache
  }))
);
const loadWriteContextModule = createLazyModule<any>(
  () => import('../../build/pages/write-context-module')
);
const loadWatchContext = createLazyModule<any>(
  () => import('../../watch/watch-context')
);

function getContextKey(config: BatfishConfig): string {
  return [
    config.pagesDirectory,
    config.outputDirectory,
    config.temporaryDirectory
  ].join('|');
}

/**
 * Built-in content plugin: owns page discovery caches and context module
 * generation. Consumers inject `batfishContent`; unmount removes the service
 * and its caches/listeners through Cordis effects.
 */
export default class ContentPlugin
  extends Service
  implements BatfishContentContract
{
  static inject = ['batfishReporter', 'batfishPages'];

  private readonly serviceContext: Context;
  private pagesDataCache: PagesDataCache | undefined;
  private pageModuleCache: PageModuleContentCache = new Map();
  private contextPromises = new Map<string, Promise<string>>();
  private disposed = false;

  constructor(ctx: Context) {
    super(ctx, 'batfishContent');
    this.serviceContext = ctx;
    ctx.effect(() => {
      const off = ctx.on('batfish/build/before', () => {
        this.resetBuildCache();
      });
      return () => {
        off();
        this.resetBuildCache();
        this.disposed = true;
      };
    });
    ctx.effect(() => {
      const unregister = ctx.batfishPages.registerStrategy(
        'filesystem',
        async (config, options) => {
          const getPagesData = await loadGetPagesData();
          const pagesDataCache = await this.ensurePagesDataCache();
          return getPagesData(config, {
            cache: pagesDataCache,
            changedPageFiles: options.changedPageFiles
          });
        }
      );
      return unregister;
    });
  }

  get isDisposed(): boolean {
    return this.disposed;
  }

  get cacheEntryCount(): number {
    return this.pagesDataCache?.entries.size ?? 0;
  }

  private async ensurePagesDataCache(): Promise<PagesDataCache> {
    if (!this.pagesDataCache) {
      const createPagesDataCache = await loadCreatePagesDataCache();
      this.pagesDataCache = createPagesDataCache();
    }
    return this.pagesDataCache!;
  }

  private resetBuildCache(): void {
    this.contextPromises.clear();
    this.pageModuleCache.clear();
    if (this.pagesDataCache) {
      this.pagesDataCache.entries.clear();
      this.pagesDataCache.initialized = false;
    }
  }

  async writeContextModule(
    config: BatfishConfig,
    options?: WriteContextModuleOptions
  ): Promise<string> {
    const key = getContextKey(config);
    if (!options) {
      const cached = this.contextPromises.get(key);
      if (cached) return cached;
    }
    this.serviceContext.emit('batfish/content/before', config);
    const writeContextModule = await loadWriteContextModule();
    const pagesDataCache = await this.ensurePagesDataCache();
    const writeOptions: WriteContextModuleOptions = Object.assign(
      {
        pagesDataCache,
        pageModuleCache: this.pageModuleCache
      },
      options || {},
      {
        discoverPages: () =>
          this.serviceContext.batfishPages.discover(config, {
            changedPageFiles: options?.changedPageFiles
          })
      }
    );
    const promise = writeContextModule(config, writeOptions);
    if (!options) {
      this.contextPromises.set(
        key,
        promise.catch((error: any) => {
          this.contextPromises.delete(key);
          throw error;
        })
      );
    }
    try {
      const result = await promise;
      this.serviceContext.emit('batfish/content/after', config);
      return result;
    } catch (error) {
      this.serviceContext.emit('batfish/content/after', config);
      throw error;
    }
  }

  async getPagesData(
    config: BatfishConfig,
    options?: GetPagesDataOptions
  ): Promise<Record<string, BatfishPageData>> {
    return this.serviceContext.batfishPages.discover(config, {
      changedPageFiles: options?.changedPageFiles
    });
  }

  async watchContext(
    config: BatfishConfig,
    options: BatfishWatchContextOptions
  ): Promise<() => void> {
    const watchContext = await loadWatchContext();
    const stop = watchContext(config, options, this);
    if (typeof stop === 'function') {
      this.serviceContext.effect(() => () => stop());
    }
    return stop;
  }
}
