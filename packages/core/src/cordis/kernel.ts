import { Context, type Component } from 'cordis';
import type {
  BatfishConfigInput,
  BatfishValidationOptions,
  SiteConfigPluginsInput
} from '@israyyo/batfish-types';
import {
  getSitePluginComponent,
  getSitePluginName,
  isPluginEntry,
  normalizeSitePlugins
} from '../config/site-plugins';
import BatfishConfigService from './services/config';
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
import ContentPlugin from './plugins/content';

const coreServices = [
  BatfishReporter,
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

const commonPlugins = [ContentPlugin];
const defaultBuiltinPlugins = [
  BatfishOutput,
  RenderPlugin,
  OptimizePlugin,
  EcoPlugin,
  PerformancePlugin,
  BatfishBuildOrchestrator
];

export interface BatfishRuntimeOptions {
  rawConfig?: BatfishConfigInput;
  projectDirectory?: string;
  validationOptions?: BatfishValidationOptions;
  command?: string;
  plugins?: SiteConfigPluginsInput;
  builtinPlugins?: Component[];
  commandPlugin?: { plugin: Component; config?: any };
}

export interface BatfishRuntime {
  ctx: Context;
  configService: BatfishConfigService;
  start(): Promise<void>;
}

async function loadComponentsByDependency(
  ctx: Context,
  components: any[],
  trackedBuiltins: Set<any>
): Promise<void> {
  let remaining = components.slice();
  while (remaining.length > 0) {
    const ready = remaining.filter((component) => {
      const inject = component?.inject;
      const dependencies = Array.isArray(inject)
        ? inject
        : inject
        ? Object.keys(inject)
        : [];
      return dependencies.every((name: string) => ctx.get(name) !== undefined);
    });
    if (ready.length === 0) {
      throw new Error('Unable to resolve Batfish core service dependencies');
    }
    await Promise.all(
      ready.map((component) =>
        trackedBuiltins.has(component)
          ? ctx.batfishPlugins.use(component)
          : ctx.use(component as any)
      )
    );
    remaining = remaining.filter((component) => !ready.includes(component));
  }
}

/**
 * Minimal Batfish kernel: creates the Cordis context, validates configuration,
 * mounts core services and built-in plugins, then hands control back through
 * `runtime.start()`. Command mapping and business orchestration live outside
 * this module.
 */
export function createRuntime(options: BatfishRuntimeOptions): BatfishRuntime {
  const ctx = new Context();
  const configService = new BatfishConfigService(ctx, {
    rawConfig: options.rawConfig,
    projectDirectory: options.projectDirectory,
    validationOptions: options.validationOptions,
    command: options.command as any
  });

  const start = async () => {
    const builtinPlugins = [
      ...commonPlugins,
      ...(options.builtinPlugins ?? defaultBuiltinPlugins)
    ];
    await loadComponentsByDependency(
      ctx,
      [...coreServices, ...builtinPlugins],
      new Set(builtinPlugins)
    );
    const plugins = [
      ...(configService.config.plugins || []),
      ...(options.plugins ? normalizeSitePlugins(options.plugins) : [])
    ];
    for (const entry of plugins) {
      const component = getSitePluginComponent(entry);
      const name = getSitePluginName(entry);
      const named = name
        ? (configService.config.plugins as any)?.[name]
        : undefined;
      const config = isPluginEntry(entry) ? entry.config : named?.config;
      let mounted: any = entry;
      if (name || config !== undefined) {
        mounted = { name: name || undefined, plugin: component, config };
      }
      await ctx.batfishPlugins.use(mounted);
    }
    if (options.commandPlugin) {
      await ctx.batfishPlugins.use(options.commandPlugin);
    }
  };

  return { ctx, configService, start };
}
