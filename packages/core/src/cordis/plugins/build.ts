import type { Context } from 'cordis';

const buildPlugin = {
  name: 'batfish-build',
  inject: ['batfishBuildOrchestrator'],
  apply(ctx: Context): Promise<void> {
    return ctx.batfishBuildOrchestrator.run();
  }
};

export default buildPlugin;
