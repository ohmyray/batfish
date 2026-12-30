import { Context, Service } from 'cordis';
import { createLazyModule } from '../helpers/lazy';
import type { BatfishConfig, BatfishOptions } from '@israyyo/batfish-types';

const loadInlineCss = createLazyModule<any>(
  () => import('../../build/css/inline-css')
);
const loadBuildHtml = createLazyModule<any>(
  () => import('../../build/html/build-html')
);
const loadGenerateSitemap = createLazyModule<any>(
  () => import('../../build/output/generate-sitemap')
);

export default class BatfishHtml extends Service {
  private readonly serviceContext: Context;

  constructor(ctx: Context) {
    super(ctx, 'batfishHtml');
    this.serviceContext = ctx;
  }

  preloadBuild(): void {
    setImmediate(() => {
      loadBuildHtml().catch(() => {});
    });
  }

  preloadInlineCss(): void {
    setImmediate(() => {
      loadInlineCss().catch(() => {});
    });
  }

  async build(
    config: BatfishConfig,
    cssFilename?: string,
    options?: any
  ): Promise<any> {
    this.serviceContext.emit('batfish/html/before', config);
    try {
      const buildHtml = await loadBuildHtml();
      if (options !== undefined) {
        return await buildHtml(config, cssFilename, options);
      }
      return await buildHtml(config, cssFilename);
    } finally {
      this.serviceContext.emit('batfish/html/after', config);
    }
  }

  async inlineCss(
    outputDirectory: string,
    cssFilename: string,
    options: BatfishOptions
  ): Promise<void> {
    const inlineCss = await loadInlineCss();
    return inlineCss(outputDirectory, cssFilename, options);
  }

  async generateSitemap(config: BatfishConfig): Promise<void> {
    const generateSitemap = await loadGenerateSitemap();
    return generateSitemap(config);
  }
}
