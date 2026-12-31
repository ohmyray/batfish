import type { Component } from 'cordis';
import { BatfishCommand } from '@israyyo/batfish-types';
import type {
  BatfishConfigInput,
  BatfishValidationOptions
} from '@israyyo/batfish-types';
import {
  commandPlugins,
  developmentPlugins,
  productionPlugins
} from './components';

const commandPluginMap: Record<BatfishCommand, Component> = {
  [BatfishCommand.Build]: commandPlugins.build,
  [BatfishCommand.Start]: commandPlugins.start,
  [BatfishCommand.ServeStatic]: commandPlugins['serve-static'],
  [BatfishCommand.WriteBabelrc]: commandPlugins['write-babelrc']
};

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
      ? commandPluginMap[command as BatfishCommand]
      : undefined,
    builtinPlugins: command
      ? commandBuiltinPlugins[command as BatfishCommand] || productionPlugins
      : productionPlugins
  };
}
