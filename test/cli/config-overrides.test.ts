import {
  BatfishCommand,
  type BatfishCliFlags,
  type BatfishConfigInput
} from '@israyyo/batfish-types';
import { applyCliFlagOverrides } from '../../packages/cli/src/config-overrides';

function baseFlags(overrides: Partial<BatfishCliFlags> = {}): BatfishCliFlags {
  return {
    verbose: false,
    stats: false,
    debug: false,
    ...overrides
  };
}

describe('applyCliFlagOverrides', () => {
  test('preserves an explicit port 0 for OS-assigned ports', () => {
    const config: BatfishConfigInput = { port: 8080 };
    applyCliFlagOverrides(config, baseFlags({ port: 0 }), BatfishCommand.Start);
    expect(config.port).toBe(0);

    const unchanged: BatfishConfigInput = { port: 8080 };
    applyCliFlagOverrides(unchanged, baseFlags(), BatfishCommand.Start);
    expect(unchanged.port).toBe(8080);

    const invalid: BatfishConfigInput = { port: 8080 };
    applyCliFlagOverrides(
      invalid,
      baseFlags({ port: Number.NaN }),
      BatfishCommand.Start
    );
    expect(invalid.port).toBe(8080);
  });

  test('applies explicit strictPort true and false overrides', () => {
    const disabled: BatfishConfigInput = { strictPort: true };
    applyCliFlagOverrides(
      disabled,
      baseFlags({ strictPort: false }),
      BatfishCommand.Start
    );
    expect(disabled.strictPort).toBe(false);

    const enabled: BatfishConfigInput = { strictPort: false };
    applyCliFlagOverrides(
      enabled,
      baseFlags({ strictPort: true }),
      BatfishCommand.ServeStatic
    );
    expect(enabled.strictPort).toBe(true);

    const untouched: BatfishConfigInput = { strictPort: true };
    applyCliFlagOverrides(untouched, baseFlags(), BatfishCommand.Start);
    expect(untouched.strictPort).toBe(true);
  });

  test('applies start-only host, include, and browsers flags', () => {
    const config: BatfishConfigInput = {
      pages: { include: ['existing/**'] }
    };
    applyCliFlagOverrides(
      config,
      baseFlags({
        host: '',
        include: ['about/**', 'guide/**'],
        browsers: false
      }),
      BatfishCommand.Start
    );
    expect(config.host).toBe('0.0.0.0');
    expect(config.devBrowsers).toBe(false);
    expect(config.pages).toEqual({
      include: ['about/**', 'guide/**']
    });

    const buildConfig: BatfishConfigInput = { host: '127.0.0.1' };
    applyCliFlagOverrides(
      buildConfig,
      baseFlags({ host: '', include: 'about/**', browsers: 'defaults' }),
      BatfishCommand.Build
    );
    expect(buildConfig.host).toBe('127.0.0.1');
    expect(buildConfig.devBrowsers).toBeUndefined();
    expect(buildConfig.pages).toBeUndefined();
  });

  test('applies production, debug, stats, verbose, and clear overrides', () => {
    const config: BatfishConfigInput = {
      production: false,
      verbose: false,
      webpack: { plugins: ['existing'] }
    };
    applyCliFlagOverrides(
      config,
      baseFlags({
        debug: true,
        stats: true,
        verbose: true,
        clear: false
      }),
      BatfishCommand.Build
    );
    expect(config.production).toBe(false);
    expect(config.verbose).toBe(true);
    expect(config.emptyOutDir).toBe(false);
    expect(config.webpack).toEqual({
      plugins: ['existing'],
      stats: true
    });

    const productionConfig: BatfishConfigInput = {};
    applyCliFlagOverrides(
      productionConfig,
      baseFlags({ production: true }),
      BatfishCommand.Start
    );
    expect(productionConfig.production).toBe(true);

    const buildConfig: BatfishConfigInput = {};
    applyCliFlagOverrides(buildConfig, baseFlags(), BatfishCommand.Build);
    expect(buildConfig.production).toBe(true);
  });
});
