import { Service } from 'cordis';
import type { Context } from 'cordis';
import type {
  BatfishConfig,
  BatfishOutputContract
} from '@israyyo/batfish-types';

/**
 * Production-only output plugin. Owns final output tasks after the bundles
 * and pages have been produced (sitemap generation and temporary cleanup).
 */
export default class BatfishOutput
  extends Service
  implements BatfishOutputContract
{
  static inject = [
    'batfishConfig',
    'batfishReporter',
    'batfishHtml',
    'batfishWorkspace'
  ];

  private readonly serviceContext: Context;

  constructor(ctx: Context) {
    super(ctx, 'batfishOutput');
    this.serviceContext = ctx;
  }

  generateSitemap(config: BatfishConfig): Promise<void> {
    return this.serviceContext.batfishHtml.generateSitemap(config);
  }

  cleanUpTempFiles(config: BatfishConfig): Promise<void> {
    return this.serviceContext.batfishWorkspace.cleanUpTempFiles(config);
  }
}
