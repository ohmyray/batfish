import type { BatfishBuildOrchestratorContract } from '@israyyo/batfish-types';

import { Service } from 'cordis';
import type { Context } from 'cordis';
import { runBuildLifecycle } from '../helpers/build-lifecycle';

export default class BatfishBuildOrchestrator
  extends Service
  implements BatfishBuildOrchestratorContract
{
  static inject = [
    'batfishConfig',
    'batfishReporter',
    'batfishWorkspace',
    'batfishWebpack',
    'batfishStylesheets',
    'batfishAssets',
    'batfishHtml',
    'batfishRender',
    'batfishOptimize',
    'batfishEco',
    'batfishOutput',
    'batfishAssetRegistry',
    'batfishBuildCache',
    'batfishPerformance'
  ];

  private readonly serviceContext: Context;

  constructor(ctx: Context) {
    super(ctx, 'batfishBuildOrchestrator');
    this.serviceContext = ctx;
  }

  run(): Promise<void> {
    const ctx = this.serviceContext;
    return runBuildLifecycle({
      configService: ctx.batfishConfig,
      reporter: ctx.batfishReporter,
      workspace: ctx.batfishWorkspace,
      webpack: ctx.batfishWebpack,
      stylesheets: ctx.batfishStylesheets,
      assets: ctx.batfishAssets,
      html: ctx.batfishHtml,
      render: ctx.batfishRender,
      optimize: ctx.batfishOptimize,
      eco: ctx.batfishEco,
      output: ctx.batfishOutput,
      buildCache: ctx.batfishBuildCache,
      performance: ctx.batfishPerformance,
      emitBeforeBuild: (config) => ctx.emit('batfish/build/before', config),
      emitAfterBuild: (config) => ctx.emit('batfish/build/after', config)
    });
  }
}
