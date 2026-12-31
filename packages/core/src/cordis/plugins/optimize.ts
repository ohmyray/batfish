import { Service } from 'cordis';
import type { Context } from 'cordis';
import type {
  BatfishOptimizeContract,
  BatfishOptimizeOptions,
  BatfishOptimizeResult
} from '@israyyo/batfish-types';
import appendTaskTime from '../../shared/time/append-task-time';
import now from '../../shared/time/now';
import { capitalize } from '../../shared/utils/helpers';

const loadHtmlCache = () => import('../../build/cache/html-cache');

/**
 * Built-in optimize plugin. Owns post-render HTML optimizations: optional CSS
 * inlining and finalizing the incremental HTML page cache. The orchestrator
 * remains responsible for progress weights and incremental build state.
 */
export default class OptimizePlugin
  extends Service
  implements BatfishOptimizeContract
{
  static inject = [
    'batfishConfig',
    'batfishReporter',
    'batfishHtml',
    'batfishEvents'
  ];

  private readonly serviceContext: Context;

  constructor(ctx: Context) {
    super(ctx, 'batfishOptimize');
    this.serviceContext = ctx;
  }

  async optimize(
    options: BatfishOptimizeOptions
  ): Promise<BatfishOptimizeResult> {
    const { batfishEvents, batfishReporter, batfishHtml } = this.serviceContext;
    await batfishEvents.emit('batfish/optimize/before', options);
    const result: BatfishOptimizeResult = {
      inlineCssPerformed: false,
      finalizedPageCache: false
    };
    try {
      const {
        config,
        cssFilename,
        renderedFiles,
        renderedPages,
        manifestJs,
        cssUrl,
        cssUrlPlaceholder,
        templateInlineCssApplied,
        pageCacheDirectory,
        shouldInlineCss
      } = options;
      const hasRenderedPages = !renderedFiles || renderedFiles.length > 0;
      if (shouldInlineCss && hasRenderedPages && !templateInlineCssApplied) {
        const description = 'inlining CSS in static HTML';
        batfishReporter.notify(`${capitalize(description)} ...`);
        const startTime = now();
        if (cssFilename) {
          const inlineOptions: any = {
            verbose: config.verbose,
            minified: config.production,
            onNotification: (message: string) => batfishReporter.notify(message)
          };
          if (renderedFiles) inlineOptions.onlyFiles = renderedFiles;
          await batfishHtml.inlineCss(
            config.outputDirectory,
            cssFilename,
            inlineOptions
          );
        }
        batfishReporter.notify(
          appendTaskTime(`Finished ${description}`, startTime)
        );
        result.inlineCssPerformed = true;
      }
      if (
        pageCacheDirectory &&
        renderedFiles &&
        manifestJs !== undefined &&
        !templateInlineCssApplied
      ) {
        const htmlCache = await loadHtmlCache();
        await htmlCache.finalizeRenderedHtml({
          cacheDirectory: pageCacheDirectory,
          entries: renderedPages,
          renderedFiles,
          manifestJs,
          cssUrl,
          cssUrlPlaceholder
        });
        result.finalizedPageCache = true;
      }
      return result;
    } finally {
      await batfishEvents.emit('batfish/optimize/after', options, result);
    }
  }
}
