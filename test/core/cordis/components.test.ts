import { BatfishCommand } from '@israyyo/batfish-types';
import {
  BatfishBuildOrchestrator,
  BatfishOutput,
  ContentPlugin,
  DevServerPlugin,
  EcoPlugin,
  HMRBridge,
  OptimizePlugin,
  PerformancePlugin,
  RenderPlugin,
  commandPlugins,
  commonPlugins,
  coreServices,
  developmentPlugins,
  productionPlugins
} from '../../../packages/core/src/cordis/components';
import { resolveCommand } from '../../../packages/core/src/cordis/command-registry';

describe('Cordis built-in component manifest', () => {
  test('registers each core service and plugin once', () => {
    expect(new Set(coreServices).size).toBe(coreServices.length);
    expect(commonPlugins).toEqual([ContentPlugin]);
    expect(new Set(productionPlugins).size).toBe(productionPlugins.length);
    expect(new Set(developmentPlugins).size).toBe(developmentPlugins.length);
  });

  test('keeps production and development plugin profiles explicit', () => {
    expect(productionPlugins).toEqual([
      BatfishOutput,
      RenderPlugin,
      OptimizePlugin,
      EcoPlugin,
      PerformancePlugin,
      BatfishBuildOrchestrator
    ]);
    expect(developmentPlugins).toEqual([HMRBridge, DevServerPlugin]);
  });

  test('command resolution reuses the shared profiles and command plugins', () => {
    expect(
      resolveCommand(BatfishCommand.Build, {}, undefined).builtinPlugins
    ).toBe(productionPlugins);
    expect(
      resolveCommand(BatfishCommand.Start, {}, undefined).builtinPlugins
    ).toBe(developmentPlugins);
    expect(commandPlugins.build).toBeDefined();
    expect(commandPlugins.start).toBeDefined();
    expect(commandPlugins['serve-static']).toBeDefined();
    expect(commandPlugins['write-babelrc']).toBeDefined();
  });
});
