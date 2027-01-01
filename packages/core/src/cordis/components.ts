import BatfishConfigService from './services/config';
import BatfishFramework from './services/framework';
import BatfishPlugins from './services/plugins';
import BatfishReporter from './services/reporter';
import BatfishWorkspace from './services/workspace';
import BatfishRspackBridge from './services/rspack';
import BatfishWebpack from './services/webpack';
import BatfishStylesheets from './services/stylesheets';
import BatfishAssets from './services/assets';
import BatfishHtml from './services/html';
import BatfishServer from './services/server';
import BatfishWatcher from './services/watcher';
import BatfishBabelrc from './services/babelrc';
import BatfishPageRegistry from './services/page-registry';
import BatfishAssetRegistry from './services/asset-registry';
import BatfishEventBus from './services/event-bus';
import BatfishBuildCache from './services/build-cache';
import BatfishBuildOrchestrator from './plugins/build-orchestrator';
import BatfishOutput from './plugins/output';
import RenderPlugin from './plugins/render';
import OptimizePlugin from './plugins/optimize';
import EcoPlugin from './plugins/eco';
import PerformancePlugin from './plugins/performance';
import HMRBridge from './plugins/hmr-bridge';
import DevServerPlugin from './plugins/dev-server';
import ContentPlugin from './plugins/content';
import buildPlugin from './plugins/build';
import startPlugin from './plugins/start';
import serveStaticPlugin from './plugins/serve-static';
import writeBabelrcPlugin from './plugins/write-babelrc';

/**
 * Runtime core services mounted by the kernel before built-in plugins.
 * BatfishConfigService is constructed directly by the kernel so validation
 * happens before any other service is activated.
 */
export const coreServices = [
  BatfishReporter,
  BatfishFramework,
  BatfishPlugins,
  BatfishWorkspace,
  BatfishRspackBridge,
  BatfishWebpack,
  BatfishStylesheets,
  BatfishAssets,
  BatfishHtml,
  BatfishServer,
  BatfishWatcher,
  BatfishBabelrc,
  BatfishPageRegistry,
  BatfishAssetRegistry,
  BatfishEventBus,
  BatfishBuildCache
];

/** Plugins shared by every runtime profile. */
export const commonPlugins = [ContentPlugin];

/** Built-in production build pipeline plugins in dependency order. */
export const productionPlugins = [
  BatfishOutput,
  RenderPlugin,
  OptimizePlugin,
  EcoPlugin,
  PerformancePlugin,
  BatfishBuildOrchestrator
];

/** Built-in development profile plugins. */
export const developmentPlugins = [HMRBridge, DevServerPlugin];

/** Command entry plugins mapped by the entry layer. */
export const commandPlugins = {
  build: buildPlugin,
  start: startPlugin,
  'serve-static': serveStaticPlugin,
  'write-babelrc': writeBabelrcPlugin
};

export {
  BatfishConfigService,
  BatfishFramework,
  BatfishPlugins,
  BatfishReporter,
  BatfishWorkspace,
  BatfishRspackBridge,
  BatfishWebpack,
  BatfishStylesheets,
  BatfishAssets,
  BatfishHtml,
  BatfishServer,
  BatfishWatcher,
  BatfishBabelrc,
  BatfishPageRegistry,
  BatfishAssetRegistry,
  BatfishEventBus,
  BatfishBuildCache,
  BatfishBuildOrchestrator,
  BatfishOutput,
  RenderPlugin,
  OptimizePlugin,
  EcoPlugin,
  PerformancePlugin,
  HMRBridge,
  DevServerPlugin,
  ContentPlugin,
  buildPlugin,
  startPlugin,
  serveStaticPlugin,
  writeBabelrcPlugin
};
