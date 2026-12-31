import type { Component } from 'cordis';
import { BatfishCommand } from '@israyyo/batfish-types';
import type {
  BatfishConfigInput,
  BatfishValidationOptions
} from '@israyyo/batfish-types';
import buildPlugin from './plugins/build';
import BuildOrchestrator from './plugins/build-orchestrator';
import OutputPlugin from './plugins/output';
import RenderPlugin from './plugins/render';
import OptimizePlugin from './plugins/optimize';
import EcoPlugin from './plugins/eco';
import PerformancePlugin from './plugins/performance';
import HMRBridge from './plugins/hmr-bridge';
import DevServerPlugin from './plugins/dev-server';
import startPlugin from './plugins/start';
import serveStaticPlugin from './plugins/serve-static';
import writeBabelrcPlugin from './plugins/write-babelrc';

const commandPlugins: Record<BatfishCommand, Component> = {
  [BatfishCommand.Build]: buildPlugin,
  [BatfishCommand.Start]: startPlugin,
  [BatfishCommand.ServeStatic]: serveStaticPlugin,
  [BatfishCommand.WriteBabelrc]: writeBabelrcPlugin
};

const productionPlugins: Component[] = [
  OutputPlugin,
  RenderPlugin,
  OptimizePlugin,
  EcoPlugin,
  PerformancePlugin,
  BuildOrchestrator
];
const developmentPlugins: Component[] = [HMRBridge, DevServerPlugin];

const commandBuiltinPlugins: Partial<Record<BatfishCommand, Component[]>> = {
  [BatfishCommand.Build]: productionPlugins,
  [BatfishCommand.Start]: developmentPlugins,
  [BatfishCommand.ServeStatic]: [],
  [BatfishCommand.WriteBabelrc]: []
};

export interface ResolvedCommand {
  rawConfig: BatfishConfigInput;
  validationOptions?: BatfishValidationOptions;
  commandPlugin?: Component;
  builtinPlugins: Component[];
}

/**
 * Entry-layer command resolution: applies command defaults and chooses the
 * command plugin. The kernel receives the prepared values and has no
 * command-specific branches.
 */
export function resolveCommand(
  command: BatfishCommand | string | undefined,
  rawConfig: BatfishConfigInput | undefined,
  validationOptions: BatfishValidationOptions | undefined
): ResolvedCommand {
  let preparedRawConfig = rawConfig || {};
  let preparedValidationOptions = validationOptions;
  if (command === BatfishCommand.Build) {
    preparedRawConfig = Object.assign({ production: true }, preparedRawConfig);
  } else if (command === BatfishCommand.WriteBabelrc) {
    preparedRawConfig = Object.assign({ production: false }, preparedRawConfig);
    preparedValidationOptions = Object.assign(
      { prepareTemporaryDirectory: false },
      validationOptions
    );
  }
  return {
    rawConfig: preparedRawConfig,
    validationOptions: preparedValidationOptions,
    commandPlugin: command
      ? commandPlugins[command as BatfishCommand]
      : undefined,
    builtinPlugins: command
      ? commandBuiltinPlugins[command as BatfishCommand] || productionPlugins
      : productionPlugins
  };
}
