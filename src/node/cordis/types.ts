'use strict';

import type BatfishConfigService from './services/config';
import type BatfishReporter from './services/reporter';
import type BatfishWorkspace from './services/workspace';
import type BatfishWebpack from './services/webpack';
import type BatfishStylesheets from './services/stylesheets';
import type BatfishAssets from './services/assets';
import type BatfishHtml from './services/html';
import type BatfishServer from './services/server';
import type BatfishWatcher from './services/watcher';
import type BatfishBabelrc from './services/babelrc';

declare module 'cordis' {
  interface Context {
    batfishConfig: BatfishConfigService;
    batfishReporter: BatfishReporter;
    batfishWorkspace: BatfishWorkspace;
    batfishWebpack: BatfishWebpack;
    batfishStylesheets: BatfishStylesheets;
    batfishAssets: BatfishAssets;
    batfishHtml: BatfishHtml;
    batfishServer: BatfishServer;
    batfishWatcher: BatfishWatcher;
    batfishBabelrc: BatfishBabelrc;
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
