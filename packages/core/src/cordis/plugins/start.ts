import type { Context } from 'cordis';

const startPlugin = {
  name: 'batfish-start',
  inject: ['batfishDevServer'],
  apply(ctx: Context): Promise<void> {
    return ctx.batfishDevServer.start();
  }
};

export default startPlugin;
