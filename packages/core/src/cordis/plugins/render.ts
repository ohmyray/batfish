import { Service } from 'cordis';
import type { Context } from 'cordis';
import type {
  BatfishConfig,
  BatfishHtmlBuildResult,
  BatfishRenderContract,
  BatfishRenderOptions
} from '@israyyo/batfish-types';
import toOutputRelativePath from '../helpers/output-path';

/**
 * Built-in render plugin. Owns static HTML rendering and registers rendered
 * pages as output assets; lifecycle broadcasts are emitted through the event
 * bus around the render call.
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
