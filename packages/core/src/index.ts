'use strict';

import { rspack } from '@rspack/core';
import batfishStart from './commands/start';
import batfishBuild from './commands/build';
import batfishServeStatic from './commands/serve-static';
import batfishWriteBabelrc from './commands/write-babelrc';
import { createBatfishApp, createCommandEmitter } from './cordis';

export type {
  BatfishApp,
  BatfishAppOptions,
  BatfishCommand as BatfishCommandName,
  BatfishCommandEmitter,
  BatfishConfig,
  BatfishConfigInput,
  BatfishCordisContext,
  BatfishOptions,
  BatfishPluginEntry
} from '@israyyo/batfish-types';

export interface BatfishCoreApi {
  start: typeof batfishStart;
  build: typeof batfishBuild;
  serveStatic: typeof batfishServeStatic;
  writeBabelrc: typeof batfishWriteBabelrc;
  createApp: typeof createBatfishApp;
  createCommandEmitter: typeof createCommandEmitter;
  rspack: typeof rspack;
}

const batfish: BatfishCoreApi = {
  start: batfishStart,
  build: batfishBuild,
  serveStatic: batfishServeStatic,
  writeBabelrc: batfishWriteBabelrc,
  createApp: createBatfishApp,
  createCommandEmitter,
  rspack
};

export default batfish;
