'use strict';

import type { Context } from 'cordis';
import serverInitMessage from '../../server/server-init-message';

const serveStaticPlugin = {
  name: 'batfish-serve-static',
  inject: ['batfishConfig', 'batfishReporter', 'batfishServer'],
  async apply(ctx: Context): Promise<void> {
    const configService = ctx.batfishConfig;
    const batfishConfig = configService.config;
    const reporter = ctx.batfishReporter;

    try {
      const checkPort = ctx.batfishServer.checkPort(
        batfishConfig.port,
        (message) => reporter.notify(message)
      );
      const [pagesData, actualPort]: any = await Promise.all([
        ctx.batfishServer.getPagesData(batfishConfig),
        checkPort
      ]);
      const server = await ctx.batfishServer.createStaticServer(
        batfishConfig,
        pagesData
      );
      ctx.effect(() => () => ctx.batfishServer.closeServer(server));
      server.on('error', (error: unknown) => reporter.error(error));
      server.on('listening', () => {
        reporter.notify(serverInitMessage(batfishConfig, actualPort));
        ctx.emit('batfish/server/listening', actualPort);
      });
      server.listen(actualPort);
    } catch (error) {
      reporter.error(error);
    }
  }
};

export default serveStaticPlugin;
