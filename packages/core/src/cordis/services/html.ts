'use strict';

import { Context, Service } from 'cordis';
import { createLazyModule } from './lazy';
import type { BatfishConfig, BatfishOptions } from '@israyyo/batfish-types';

const loadInlineCss = createLazyModule<any>(
  () => import('../../build/inline-css')
);
const loadBuildHtml = createLazyModule<any>(
  () => import('../../build/build-html')
);
const loadGenerateSitemap = createLazyModule<any>(
  () => import('../../build/generate-sitemap')
);

export default class BatfishHtml extends Service {
  constructor(ctx: Context) {
    super(ctx, 'batfishHtml');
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

  build(config: BatfishConfig, cssFilename?: string): Promise<void> {
    return loadBuildHtml().then((buildHtml) => buildHtml(config, cssFilename));
  }

  inlineCss(
    outputDirectory: string,
    cssFilename: string,
    options: BatfishOptions
  ): Promise<void> {
    return loadInlineCss().then((inlineCss) =>
      inlineCss(outputDirectory, cssFilename, options)
    );
  }

  generateSitemap(config: BatfishConfig): Promise<void> {
    return loadGenerateSitemap().then((generateSitemap) =>
      generateSitemap(config)
    );
  }
}
