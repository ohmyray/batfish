import {
  compileStaticBundle,
  compileStylesheets
} from '../../../packages/core/src/cordis/helpers/build-compilation';

function createPerformance(order: string[] = []) {
  return {
    measureStage: vi.fn(async (name: string, task: () => any) => {
      order.push(`stage:${name}`);
      return task();
    })
  } as any;
}

describe('compileStaticBundle', () => {
  test('creates the static config and compiles it inside the compile-static stage', async () => {
    const order: string[] = [];
    const stats = { startTime: 1, endTime: 2 } as any;
    const compileConfig = { assetsDir: '/out/assets' } as any;
    const webpack = {
      createStaticConfig: vi.fn(async (config: any) => {
        order.push('create-static-config');
        expect(config).toBe(compileConfig);
        return { config };
      }),
      compile: vi.fn(async (config: any) => {
        order.push('compile');
        expect(config).toEqual({ config: compileConfig });
        return stats;
      })
    } as any;
    const performance = createPerformance(order);

    const result = await compileStaticBundle({
      compileConfig,
      webpack,
      performance
    });

    expect(result).toBe(stats);
    expect(order).toEqual([
      'stage:compile-static',
      'create-static-config',
      'compile'
    ]);
  });

  test('propagates static compilation errors', async () => {
    const webpack = {
      createStaticConfig: vi.fn(async () => ({})),
      compile: vi.fn(async () => {
        throw new Error('static compile failed');
      })
    } as any;

    await expect(
      compileStaticBundle({
        compileConfig: {} as any,
        webpack,
        performance: createPerformance()
      })
    ).rejects.toThrow('static compile failed');
  });
});

describe('compileStylesheets', () => {
  test('compiles stylesheets into the assets directory inside the css-compile stage', async () => {
    const order: string[] = [];
    const config = { assetsDirectory: '/out/assets' } as any;
    const stylesheets = {
      compile: vi.fn(async (receivedConfig: any, assetsDirectory: string) => {
        order.push('compile-css');
        expect(receivedConfig).toBe(config);
        expect(assetsDirectory).toBe('/out/assets');
        return '/out/assets/batfish-styles.css';
      })
    } as any;
    const performance = createPerformance(order);

    const result = await compileStylesheets({
      config,
      assetsDirectory: '/out/assets',
      stylesheets,
      performance
    });

    expect(result).toBe('/out/assets/batfish-styles.css');
    expect(order).toEqual(['stage:css-compile', 'compile-css']);
  });

  test('preserves undefined stylesheet results and compilation errors', async () => {
    const stylesheets = {
      compile: vi
        .fn()
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(new Error('css compile failed'))
    } as any;
    const input = {
      config: {} as any,
      assetsDirectory: '/out/assets',
      stylesheets,
      performance: createPerformance()
    };

    await expect(compileStylesheets(input)).resolves.toBeUndefined();
    await expect(compileStylesheets(input)).rejects.toThrow(
      'css compile failed'
    );
  });
});
