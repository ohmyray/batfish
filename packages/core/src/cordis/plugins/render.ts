import { Service } from 'cordis';
import type { Context } from 'cordis';
import fs from 'fs';
import type {
  BatfishConfig,
  BatfishHtmlBuildResult,
  BatfishPageCachePlan,
  BatfishPageCachePlanInput,
  BatfishRenderContract,
  BatfishRenderOptions
} from '@israyyo/batfish-types';
import toOutputRelativePath from '../helpers/output-path';

const loadHtmlCache = () => import('../../build/cache/html-cache');

/**
 * Built-in render plugin. Owns static HTML rendering, incremental page-cache
 * planning, rendered page asset registration, and lifecycle broadcasts.
 */
export default class RenderPlugin
  extends Service
  implements BatfishRenderContract
{
  static inject = ['batfishHtml', 'batfishAssetRegistry', 'batfishEvents'];

  private readonly serviceContext: Context;

  constructor(ctx: Context) {
    super(ctx, 'batfishRender');
    this.serviceContext = ctx;
  }

  async planPageCache(
    input: BatfishPageCachePlanInput
  ): Promise<BatfishPageCachePlan> {
    const {
      config,
      cssFilename,
      clientChunkHashes,
      assetsDirectory,
      shouldInlineCss,
      deferStaticCompilation
    } = input;
    let assets: any;
    try {
      assets = JSON.parse(
        await fs.promises.readFile(assetsDirectory + '/assets.json', 'utf8')
      );
    } catch (error) {
      assets = undefined;
    }
    const htmlCache = await loadHtmlCache();
    const routes = await htmlCache.readRouteManifest(config);
    const cssUrlPlaceholder = htmlCache.shouldUsePageCacheCssUrlPlaceholder(
      config,
      cssFilename
    );
    const routeKeys = htmlCache.computePageCacheKeys(config, {
      clientChunkHashes,
      assets,
      cssFilename,
      cssUrlPlaceholder,
      routes
    });
    const plan: BatfishPageCachePlan = {
      routes,
      pageCacheComplete: false,
      templateCacheComplete: false
    };
    if (Object.keys(routeKeys).length === 0) {
      return plan;
    }
    const cacheDirectory = htmlCache.getPageCacheDirectory(config);
    const pageCache: NonNullable<BatfishPageCachePlan['pageCache']> = {
      cacheDirectory,
      routeKeys
    };
    plan.pageCache = pageCache;
    if (shouldInlineCss) {
      const templateCacheDirectory =
        htmlCache.getPageTemplateCacheDirectory(config);
      const templateRouteKeys = htmlCache.computePageCacheKeys(config, {
        clientChunkHashes,
        assets,
        cssFilename,
        cssUrlPlaceholder: true,
        routes
      });
      if (Object.keys(templateRouteKeys).length > 0) {
        pageCache.templateCacheDirectory = templateCacheDirectory;
        pageCache.templateRouteKeys = templateRouteKeys;
        pageCache.inlineCssTemplate = true;
        if (deferStaticCompilation) {
          plan.templateCacheComplete = await htmlCache.isPageCacheComplete(
            templateCacheDirectory,
            templateRouteKeys,
            routes
          );
        }
        await htmlCache.prunePageCache(
          templateCacheDirectory,
          templateRouteKeys
        );
      }
    }
    if (deferStaticCompilation) {
      plan.pageCacheComplete = await htmlCache.isPageCacheComplete(
        cacheDirectory,
        routeKeys,
        routes
      );
    }
    await htmlCache.prunePageCache(cacheDirectory, routeKeys);
    return plan;
  }

  async render(
    config: BatfishConfig,
    cssFilename?: string,
    options?: BatfishRenderOptions
  ): Promise<BatfishHtmlBuildResult | undefined> {
    const { batfishEvents, batfishHtml, batfishAssetRegistry } =
      this.serviceContext;
    await batfishEvents.emit('batfish/render/before', config, cssFilename);
    let result: BatfishHtmlBuildResult | undefined;
    try {
      result =
        options !== undefined
          ? await batfishHtml.build(config, cssFilename, options)
          : await batfishHtml.build(config, cssFilename);
      if (result && Array.isArray(result.renderedPages)) {
        for (const page of result.renderedPages) {
          batfishAssetRegistry.register({
            kind: 'html',
            source: 'batfishHtml',
            path: toOutputRelativePath(config.outputDirectory, page.filePath),
            route: page.routePath
          });
        }
      }
      return result;
    } finally {
      await batfishEvents.emit('batfish/render/after', config, result);
    }
  }
}
