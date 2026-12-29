'use strict';

import type {
  BatfishConfigServiceContract,
  BatfishReporterContract,
  BatfishWorkspaceContract,
  BatfishWebpackContract,
  BatfishStylesheetsContract,
  BatfishAssetsContract,
  BatfishHtmlContract,
  BatfishServerContract,
  BatfishWatcherContract,
  BatfishBabelrcContract,
  BatfishConfig,
  BatfishProgress
} from '@israyyo/batfish-types';

declare module 'cordis' {
  interface Context {
    batfishConfig: BatfishConfigServiceContract;
    batfishReporter: BatfishReporterContract;
    batfishWorkspace: BatfishWorkspaceContract;
    batfishWebpack: BatfishWebpackContract;
    batfishStylesheets: BatfishStylesheetsContract;
    batfishAssets: BatfishAssetsContract;
    batfishHtml: BatfishHtmlContract;
    batfishServer: BatfishServerContract;
    batfishWatcher: BatfishWatcherContract;
    batfishBabelrc: BatfishBabelrcContract;
  }

  interface Events {
    'batfish/notification'(message: string): void;
    'batfish/progress'(update: BatfishProgress): void;
    'batfish/error'(error: unknown): void;
    'batfish/done'(): void;
    'batfish/build/before'(config: BatfishConfig): void;
    'batfish/build/after'(config: BatfishConfig): void;
    'batfish/start/ready'(port: number): void;
    'batfish/server/listening'(port: number): void;
    'batfish/write-babelrc'(filepath: string): void;
  }
}
